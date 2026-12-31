// What a session, or something it waits on, is doing. Filled marks need the user,
// outline marks mean leave it alone, and the dot grid means an agent is working.
import { BOX, DOTS, dotOpacity, PITCH, RADIUS, STILL } from './working-dots.mjs';

const fill = (d) => `<path fill="currentColor" fill-rule="evenodd" d="${d}"/>`;
const line = (d, width = 2.3) => `<path fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const ring = (width, extra = '') => `<circle fill="none" stroke="currentColor" stroke-width="${width}"${extra} cx="12" cy="12" r="9"/>`;
const frame = (radius, width) => `<rect fill="none" stroke="currentColor" stroke-width="${width}" x="3" y="4" width="18" height="16" rx="${radius}"/>`;

const DISC = 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20Z';
const SCALE = 24 / BOX;
const unit = (value) => Number((value * SCALE).toFixed(3));

const stillGrid = DOTS.map((dot) => {
  const opacity = dotOpacity(STILL.motion, dot, STILL.at).toFixed(3);
  return `<circle fill="currentColor" opacity="${opacity}" cx="${unit(dot.x * PITCH + RADIUS)}" cy="${unit(dot.y * PITCH + RADIUS)}" r="${unit(RADIUS)}"/>`;
}).join('');

export const statusMarkGlyphs = new Map([
  ['status-working', stillGrid],
  ['status-agent', frame(5.5, 2.3) + line('M9 10.5v3M15 10.5v3', 2.4)],
  ['status-command', frame(4, 2.2) + line('M7.8 9l3.2 3-3.2 3M13.5 15h2.7', 2)],
  ['status-workflow', line('M4 6h8M8 12h8M12 18h8', 3)],
  ['status-extension', line('M4 8h4.2a2.8 2.8 0 1 1 5.6 0H18v4.2a2.8 2.8 0 1 1 0 5.6V21H4Z')],
  ['status-image', frame(4, 2.2) + line('M5 17.5l5-5.5 4 4 2-2 3.5 3.5', 2.2)],
  ['status-video', frame(4, 2.2) + line('M10.3 9l4.7 3-4.7 3Z', 2)],
  ['status-question', fill('M12 3.25C6.5 3.25 2 7 2 11.75c0 2.7 1.4 5 3.6 6.5L5 22.5l4.6-2.5c.8.1 1.6.2 2.4.2 5.5 0 10-3.7 10-8.45S17.5 3.25 12 3.25ZM11 15H13V17H11V15ZM13 13.3551V14H11V12.5C11 11.9477 11.4477 11.5 12 11.5C12.8284 11.5 13.5 10.8284 13.5 10C13.5 9.17157 12.8284 8.5 12 8.5C11.2723 8.5 10.6656 9.01823 10.5288 9.70577L8.56731 9.31346C8.88637 7.70919 10.302 6.5 12 6.5C13.933 6.5 15.5 8.067 15.5 10C15.5 11.5855 14.4457 12.9248 13 13.3551Z')],
  ['status-permission', fill('M3.783 2.826 12 1 20.217 2.826C20.675 2.928 21 3.333 21 3.802V13.789C21 15.795 19.997 17.668 18.328 18.781L12 23 5.672 18.781C4.003 17.668 3 15.795 3 13.789V3.802C3 3.333 3.326 2.928 3.783 2.826ZM12 7.5a2.2 2.2 0 0 0-1.1 4.1V15.5h2.2V11.6A2.2 2.2 0 0 0 12 7.5Z')],
  ['status-failed', fill(`${DISC}M8.5 7 12 10.5 15.5 7 17 8.5 13.5 12 17 15.5 15.5 17 12 13.5 8.5 17 7 15.5 10.5 12 7 8.5Z`)],
  ['status-unread', fill(`${DISC}M17.457 9.457 16.043 8.043 11 13.086 8.207 10.293 6.793 11.707 11 15.914Z`)],
  ['status-queued', ring(2.3, ' stroke-linecap="butt" stroke-dasharray="4.5 4.925"')],
  ['status-stopped', `${ring(2)}<rect fill="currentColor" x="8.5" y="8.5" width="7" height="7" rx="1.2"/>`],
  ['status-job', line('M12 3a9 9 0 1 0 9 9', 2.5)],
]);
