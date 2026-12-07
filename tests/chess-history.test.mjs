import assert from 'node:assert/strict';
import test from 'node:test';
import { createScoreHistory } from '../src/chess-history.js';

test('keeps unscored moves as gaps and updates the same position on a rerun', () => {
  const history = createScoreHistory('Starting position');
  history.play('e4');
  const skipped = history.current;
  history.play('e5');

  assert.equal(history.record(skipped, 0.58), false);
  assert.equal(history.record(history.current, 0.51), true);
  history.record(history.current, 0.52);
  assert.deepEqual(history.positions.map(({ label, score }) => [label, score]), [
    ['Starting position', undefined], ['e4', undefined], ['e5', 0.52],
  ]);
});

test('drops undone scores and protects the replacement branch and reset from late results', () => {
  const history = createScoreHistory('Starting position');
  history.record(history.current, 0.5);
  history.play('e4');
  const undone = history.current;
  history.record(undone, 0.55);
  history.undo();
  history.play('d4');
  const abandoned = history.current;

  assert.equal(history.record(undone, 0.9), false);
  assert.deepEqual(history.positions.map(({ label, score }) => [label, score]), [
    ['Starting position', 0.5], ['d4', undefined],
  ]);
  history.reset('White wins a queen');
  assert.equal(history.record(abandoned, 0.6), false);
  assert.deepEqual(history.positions.map(({ label, score }) => [label, score]), [
    ['White wins a queen', undefined],
  ]);
});
