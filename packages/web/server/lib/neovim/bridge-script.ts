export const NEOVIM_BRIDGE_SCRIPT = String.raw`
vim.g.openchamber = true
local uv = vim.uv
local pipe = uv.new_pipe(false)
local group = vim.api.nvim_create_augroup('openchamber', { clear = true })
local conflicts, seen, loaded = {}, {}, {}
local entered = { count = 0, path = nil }
local ready, handling, queued = false, false, false
local reported = ''

local function send(message)
  if not pipe:is_closing() then pipe:write(vim.json.encode(message) .. '\n') end
end

local function file_of(buf)
  if not vim.api.nvim_buf_is_valid(buf) or vim.bo[buf].buftype ~= '' then return nil end
  local name = vim.api.nvim_buf_get_name(buf)
  if name == '' or name:match('^%a[%w+.-]+://') then return nil end
  return name
end

local function find(message)
  local real = uv.fs_realpath(message.path) or message.real or message.path
  for _, buf in ipairs(vim.api.nvim_list_bufs()) do
    local name = vim.api.nvim_buf_is_loaded(buf) and file_of(buf)
    if name and (name == message.path or (uv.fs_realpath(name) or name) == real) then return buf end
  end
end

local function stamp_of(stat)
  return stat and table.concat({ stat.mtime.sec, stat.mtime.nsec, stat.size }, ':') or 'missing'
end

local function modified_buffers()
  return table.concat(vim.tbl_filter(function(buf)
    return vim.api.nvim_buf_is_loaded(buf) and vim.bo[buf].modified and file_of(buf) ~= nil
  end, vim.api.nvim_list_bufs()), ',')
end

local compared = nil
local function end_compare()
  if compared and vim.api.nvim_buf_is_valid(compared) then
    vim.cmd('diffoff!')
    vim.api.nvim_buf_delete(compared, { force = true })
  end
  compared = nil
end

local function report()
  if queued then return end
  queued = true
  vim.schedule(function()
    queued = false
    local buffers = {}
    for _, buf in ipairs(vim.api.nvim_list_bufs()) do
      local name = vim.api.nvim_buf_is_loaded(buf) and file_of(buf)
      if name then
        if conflicts[buf] and not vim.bo[buf].modified then
          conflicts[buf] = nil
          vim.api.nvim_buf_call(buf, function() pcall(vim.cmd, 'silent edit!') end)
        end
        if vim.bo[buf].modified then
          buffers[#buffers + 1] = { path = name, conflict = conflicts[buf] == true }
        end
      end
    end
    reported = modified_buffers()
    send({
      t = 'state',
      unsaved = #buffers > 0 and buffers or vim.empty_dict(),
      entered = entered.count,
      path = entered.path,
    })
  end)
end

local function enter(buf)
  if not ready or handling then return end
  if vim.api.nvim_win_get_config(0).relative ~= '' then return end
  local name = file_of(buf)
  if not name or not vim.bo[buf].buflisted or name == entered.path or not uv.fs_stat(name) then return end
  entered = { count = entered.count + 1, path = name }
end

local function check(buf)
  vim.api.nvim_buf_call(buf, function() vim.cmd('silent! checktime ' .. buf) end)
end

local function use_file_window()
  local function holds_file(win)
    return vim.api.nvim_win_get_config(win).relative == '' and vim.bo[vim.api.nvim_win_get_buf(win)].buftype == ''
  end
  if holds_file(0) then return end
  for _, win in ipairs(vim.api.nvim_tabpage_list_wins(0)) do
    if holds_file(win) then return vim.api.nvim_set_current_win(win) end
  end
  vim.cmd('botright vsplit')
end

local function error_of(command)
  local ok, failure = pcall(vim.cmd, command)
  return not ok and tostring(failure) or nil
end

local function show_buffer(buf)
  return error_of({ cmd = 'buffer', args = { tostring(buf) }, mods = { hide = true } })
end

local function read_file(message)
  local failure = error_of({ cmd = 'edit', args = { message.path }, magic = { file = false, bar = false }, mods = { hide = true } })
  local buf = vim.api.nvim_get_current_buf()
  if failure and find(message) == buf and not loaded[buf] and uv.fs_stat(message.path) then
    pcall(vim.api.nvim_buf_delete, buf, { force = true })
    error(failure, 0)
  end
  return failure
end

local commands = {}

function commands.open(message)
  local buf = find(message)
  if buf ~= vim.api.nvim_get_current_buf() then
    vim.cmd.stopinsert()
    use_file_window()
    local failure
    if buf then failure = show_buffer(buf) else failure = read_file(message) end
    if find(message) ~= vim.api.nvim_get_current_buf() then error(failure or 'Neovim did not open the file', 0) end
    if failure then vim.notify(failure, vim.log.levels.ERROR) end
  end
  entered.path = file_of(0)
  if message.line then
    vim.cmd("normal! m'")
    vim.fn.cursor(message.line, message.column or 1)
    vim.cmd('normal! zvzz')
  end
end

function commands.save(message)
  local buf = find(message)
  if not buf or not vim.bo[buf].modified then return end
  if not message.overwrite then
    check(buf)
    if conflicts[buf] then error('conflict', 0) end
  end
  if vim.bo[buf].readonly then error('readonly', 0) end
  vim.api.nvim_buf_call(buf, function() vim.cmd('silent write!') end)
  if vim.bo[buf].modified then error('Neovim did not write the file', 0) end
  end_compare()
end

function commands.reload(message)
  local buf = find(message)
  if not buf then return end
  conflicts[buf] = nil
  vim.api.nvim_buf_call(buf, function() vim.cmd('silent edit!') end)
  end_compare()
end

function commands.compare(message)
  local buf = find(message)
  if not buf then return end
  local lines = vim.fn.readfile(message.path)
  end_compare()
  commands.open({ path = message.path, real = message.real })
  vim.cmd('diffthis')
  vim.cmd('leftabove vnew')
  local disk = vim.api.nvim_get_current_buf()
  compared = disk
  vim.bo[disk].buftype = 'nofile'
  vim.bo[disk].bufhidden = 'wipe'
  vim.bo[disk].swapfile = false
  vim.api.nvim_buf_set_lines(disk, 0, -1, false, lines)
  vim.bo[disk].filetype = vim.bo[buf].filetype
  vim.bo[disk].modifiable = false
  vim.cmd('diffthis')
  vim.cmd('wincmd p')
end

function commands.close(message)
  local buf = find(message)
  if not buf then return end
  if vim.bo[buf].modified and not message.discard then error('unsaved', 0) end
  vim.api.nvim_buf_delete(buf, { force = message.discard == true })
  entered.path = nil
end

local function refresh_short_names()
  local scope = vim.fn.haslocaldir() == 1 and 'lcd' or vim.fn.haslocaldir(-1) == 1 and 'tcd' or 'cd'
  vim.cmd('silent noautocmd ' .. scope .. ' .')
end

local function rename_in_place(buf, to)
  local lines = vim.api.nvim_buf_get_lines(buf, 0, -1, false)
  local modified = vim.bo[buf].modified
  local stamp = stamp_of(uv.fs_stat(to))
  local changed = loaded[buf] ~= nil and loaded[buf] ~= stamp
  vim.cmd('noautocmd call nvim_buf_set_name(' .. buf .. ', ' .. vim.fn.string(to) .. ')')
  local read, failure = pcall(vim.api.nvim_buf_call, buf, function() vim.cmd('silent noautocmd edit!') end)
  if modified or not read then vim.api.nvim_buf_set_lines(buf, 0, -1, false, lines) end
  if not read then error(failure, 0) end
  vim.api.nvim_buf_call(buf, function() pcall(vim.cmd, 'silent doautocmd <nomodeline> FileType') end)
  loaded[buf] = stamp
  if modified then conflicts[buf] = conflicts[buf] or changed or nil end
  entered.path = file_of(0)
end

local function move_buffer(buf, to)
  if find({ path = to }) == buf then
    if file_of(buf) == uv.fs_realpath(to) then return refresh_short_names() end
    return rename_in_place(buf, to)
  end
  local before = vim.api.nvim_get_current_buf()
  local lines = vim.bo[buf].modified and vim.api.nvim_buf_get_lines(buf, 0, -1, false) or nil
  local changed = loaded[buf] ~= nil and loaded[buf] ~= stamp_of(uv.fs_stat(to))
  if lines or buf == before then
    local cursor = buf == before and vim.api.nvim_win_get_cursor(0) or nil
    commands.open({ path = to })
    if lines then
      vim.api.nvim_buf_set_lines(0, 0, -1, false, lines)
      conflicts[vim.api.nvim_get_current_buf()] = conflicts[buf] or changed or nil
    end
    if cursor then pcall(vim.api.nvim_win_set_cursor, 0, cursor) end
    if buf ~= before then show_buffer(before) end
  end
  vim.api.nvim_buf_delete(buf, { force = true })
  conflicts[buf] = nil
  entered.path = file_of(0)
end

function commands.move(message)
  for _, buf in ipairs(vim.api.nvim_list_bufs()) do
    local name = vim.api.nvim_buf_is_loaded(buf) and file_of(buf)
    for _, from in ipairs(name and { message.path, message.real } or {}) do
      if name == from or vim.startswith(name, from .. '/') then
        move_buffer(buf, message.to .. name:sub(#from + 1))
        break
      end
    end
  end
end

function commands.redraw()
  vim.cmd('mode')
end

local function is_late(message)
  local seconds, microseconds = uv.gettimeofday()
  return message.deadline and seconds * 1000 + microseconds / 1000 > message.deadline
end

local function handle(message)
  handling = true
  local ok, failure = false, 'busy'
  if not is_late(message) then ok, failure = pcall(commands[message.t], message) end
  handling = false
  if message.id then
    send({ t = 'reply', id = message.id, error = not ok and tostring(failure) or nil })
  end
  report()
end

local inbox = {}
local function drain()
  if handling or #inbox == 0 then return end
  if vim.fn.getcmdwintype() ~= '' then
    vim.cmd.stopinsert()
    vim.cmd('quit')
    vim.defer_fn(drain, 10)
    return
  end
  while #inbox > 0 do handle(table.remove(inbox, 1)) end
end

local function receive(message)
  if message.t == 'redraw' then return commands.redraw() end
  inbox[#inbox + 1] = message
  drain()
end

pipe:connect(__SOCKET__, function(failure)
  if failure then return end
  local rest = ''
  pipe:read_start(function(_, data)
    if not data then return end
    rest = rest .. data
    while true do
      local at = rest:find('\n', 1, true)
      if not at then break end
      local message = vim.json.decode(rest:sub(1, at - 1))
      rest = rest:sub(at + 1)
      vim.schedule(function() receive(message) end)
    end
  end)
end)

vim.api.nvim_create_autocmd('VimEnter', {
  group = group,
  callback = function()
    vim.schedule(function()
      entered.path = file_of(0)
      ready = true
      send({ t = 'ready' })
      report()
    end)
  end,
})

vim.api.nvim_create_autocmd({ 'BufReadPost', 'BufWritePost', 'FileChangedShellPost' }, {
  group = group,
  callback = function(event)
    local name = file_of(event.buf)
    if name and not vim.bo[event.buf].modified then loaded[event.buf] = stamp_of(uv.fs_stat(name)) end
  end,
})

vim.api.nvim_create_autocmd('BufUnload', {
  group = group,
  callback = function(event) loaded[event.buf] = nil end,
})

vim.api.nvim_create_autocmd('BufWritePost', {
  group = group,
  callback = function(event)
    if not vim.bo[event.buf].modified then conflicts[event.buf] = nil end
    if event.buf == vim.api.nvim_get_current_buf() then enter(event.buf) end
    report()
  end,
})

vim.api.nvim_create_autocmd('BufEnter', {
  group = group,
  callback = function(event)
    enter(event.buf)
    report()
  end,
})

vim.api.nvim_create_autocmd({ 'BufModifiedSet', 'BufReadPost', 'BufDelete' }, { group = group, callback = report })

vim.api.nvim_create_autocmd('FileChangedShell', {
  group = group,
  callback = function(event)
    local reason = vim.v.fcs_reason
    vim.v.fcs_choice = reason == 'changed' and 'reload' or ''
    if reason == 'conflict' then
      conflicts[event.buf] = true
      report()
    end
  end,
})

local timer = uv.new_timer()
timer:start(1000, 1000, vim.schedule_wrap(function()
  if vim.fn.getcmdwintype() ~= '' or vim.api.nvim_get_mode().mode:sub(1, 1) == 'c' then return end
  if modified_buffers() ~= reported then report() end
  for _, buf in ipairs(vim.api.nvim_list_bufs()) do
    local name = vim.api.nvim_buf_is_loaded(buf) and file_of(buf)
    if name then
      uv.fs_stat(name, vim.schedule_wrap(function(_, stat)
        local stamp = stamp_of(stat)
        if seen[buf] == stamp then return end
        seen[buf] = stamp
        if vim.api.nvim_buf_is_loaded(buf) then check(buf) end
      end))
    end
  end
end))
`;
