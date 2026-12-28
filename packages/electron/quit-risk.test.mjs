import assert from 'node:assert/strict';
import test from 'node:test';

import { createQuitRisk } from './quit-risk.mjs';

const riskWith = async (status) => {
  const risk = createQuitRisk({ getServerHandle: () => ({ getQuitRiskStatus: async () => status }), getServerUrl: () => '' });
  await risk.refresh();
  return risk;
};

test('the quit warning says the server stops and names the work that stops with it', async () => {
  const risk = await riskWith({ scheduledTasks: { enabledScheduledTasksCount: 2, runningScheduledTasksCount: 1 }, tunnel: { active: true } });
  assert.equal(risk.requiresConfirmation(), true);
  assert.equal(risk.message(), 'Quitting stops the OpenChamber server, so an active tunnel, 1 running scheduled task, 2 enabled scheduled tasks will stop until you open OpenChamber again.');
  assert.doesNotMatch(risk.message(), /sidecar/i);
});

test('unsaved Neovim text asks before quitting, also with no window open to report it', async () => {
  const alone = await riskWith({ scheduledTasks: {}, tunnel: { active: false }, unsavedNeovimText: true });
  assert.equal(alone.requiresConfirmation(), true);
  assert.match(alone.message(), /unsaved text in Neovim/);
  const withTunnel = await riskWith({ scheduledTasks: {}, tunnel: { active: true }, unsavedNeovimText: true });
  assert.match(withTunnel.message(), /unsaved text in Neovim/);
  assert.match(withTunnel.message(), /an active tunnel/);
});

test('nothing to lose asks nothing', async () => {
  const risk = await riskWith({ scheduledTasks: {}, tunnel: { active: false } });
  assert.equal(risk.requiresConfirmation(), false);
  assert.doesNotMatch(risk.message(), /sidecar/i);
});
