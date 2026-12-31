import { LFS_DISCOVERY_LIMITS, type createLfsFileScanner, type LfsObjectEntry } from './lfs-discovery.js';
import { operationError } from './network-phase.js';

const INDEX_FILE_MODES = new Set(['100644', '100755', '120000', '160000']);
const INDEX_ENTRY_PATTERN = /^([0-7]{6}) ([0-9a-f]{40}(?:[0-9a-f]{24})?) ([0-3])\t([^]+)$/;
const TREE_CHANGE_PATTERN = /^:[0-7]{6} ([0-7]{6}) [0-9a-f]+ ([0-9a-f]+) [A-Z][0-9]*$/;

export const createIndexFilesStream = (scanner: ReturnType<typeof createLfsFileScanner>, alreadyScanned?: Set<string>) => {
  let remainder: Buffer = Buffer.alloc(0);
  let batch: string[] = [];
  let objectEntries = new Map<string, LfsObjectEntry>();
  let batchBytes = 0;
  let previousStageZeroPath: string | null = null;
  const flush = async () => {
    if (!batch.length) return;
    const pending = batch;
    const pendingObjectEntries = objectEntries;
    batch = [];
    objectEntries = new Map();
    batchBytes = 0;
    await scanner.scanBatch(pending, pendingObjectEntries);
  };
  const add = async (record: Buffer) => {
    const text = record.toString('utf8');
    if (text.includes('\ufffd')) throw operationError('INVALID_REQUEST', 'Tracked-file listing is not valid UTF-8', 409);
    const match = text.match(INDEX_ENTRY_PATTERN);
    if (!match) throw operationError('INVALID_REQUEST', 'Tracked-file listing is invalid', 409);
    const [, mode = '', oid = '', stage, file = ''] = match;
    if (stage !== '0') return;
    if (!INDEX_FILE_MODES.has(mode) || previousStageZeroPath === file) {
      throw operationError('INVALID_REQUEST', 'Tracked-file listing is invalid', 409);
    }
    previousStageZeroPath = file;
    if (mode === '160000' || alreadyScanned?.has(file)) return;
    alreadyScanned?.add(file);
    const bytes = Buffer.byteLength(file) + 32;
    if (bytes > LFS_DISCOVERY_LIMITS.maxBatchBytes) {
      throw operationError('LFS_DISCOVERY_LIMIT_EXCEEDED', 'Tracked path exceeds its byte limit', 409);
    }
    if (batch.length >= LFS_DISCOVERY_LIMITS.fileBatchSize || batchBytes + bytes > LFS_DISCOVERY_LIMITS.maxBatchBytes) {
      await flush();
    }
    batch.push(file);
    batchBytes += bytes;
    objectEntries.set(file, { oid, type: 'blob' });
  };
  return Object.freeze({
    async write(chunk: Buffer) {
      const input = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      remainder = remainder.length ? Buffer.concat([remainder, input]) : input;
      for (let separator; (separator = remainder.indexOf(0)) >= 0;) {
        const record = remainder.subarray(0, separator);
        remainder = remainder.subarray(separator + 1);
        if (!record.length) throw operationError('INVALID_REQUEST', 'Tracked-file listing is invalid', 409);
        await add(record);
      }
      if (remainder.length > LFS_DISCOVERY_LIMITS.maxBatchBytes) {
        throw operationError('LFS_DISCOVERY_LIMIT_EXCEEDED', 'Tracked-file listing record exceeds its byte limit', 409);
      }
    },
    async complete() {
      if (remainder.length) throw operationError('INVALID_REQUEST', 'Tracked-file listing is incomplete', 409);
      await flush();
      return scanner.result();
    },
  });
};

export const createTreeChangesStream = (writeIndexEntry: (entry: Buffer) => Promise<void>) => {
  let remainder: Buffer = Buffer.alloc(0);
  let header: string | null = null;
  return Object.freeze({
    async write(chunk: Buffer) {
      remainder = Buffer.concat([remainder, chunk]);
      for (let separator; (separator = remainder.indexOf(0)) >= 0;) {
        const field = remainder.subarray(0, separator + 1);
        remainder = remainder.subarray(separator + 1);
        if (header === null) {
          header = field.toString('utf8', 0, separator);
          continue;
        }
        const match = header.match(TREE_CHANGE_PATTERN);
        if (!match) throw operationError('INVALID_REQUEST', 'Changed-file listing is invalid', 409);
        header = null;
        await writeIndexEntry(Buffer.concat([Buffer.from(`${match[1]} ${match[2]} 0\t`), field]));
      }
      if (remainder.length > LFS_DISCOVERY_LIMITS.maxBatchBytes) {
        throw operationError('LFS_DISCOVERY_LIMIT_EXCEEDED', 'Changed-file listing record exceeds its byte limit', 409);
      }
    },
    complete() {
      if (remainder.length || header !== null) throw operationError('INVALID_REQUEST', 'Changed-file listing is incomplete', 409);
    },
  });
};
