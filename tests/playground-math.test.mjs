import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rotaryPair, scalarGraph } from '../src/playground-math.js';

test('autograd accumulates both edges of the squared product', () => {
  for (const [x, y, loss, dx, dy] of [[2, 3, 36, 36, 24], [0, 3, 0, 0, 0], [-2, 3, 36, -36, 24]]) {
    const result = scalarGraph(x, y, true);
    assert.equal(result.loss.value, loss);
    assert.equal(result.x.gradient, dx);
    assert.equal(result.y.gradient, dy);
  }
  assert.equal(scalarGraph(100, 2).x.value, 20);
  assert.equal(scalarGraph(NaN, Infinity).loss.value, 0);
});

test('rotary visualization uses the notebook half-pair frequency schedule', () => {
  assert.deepEqual([0, 1, 2, 3].map((pair) => rotaryPair(2, pair).frequency), [1, .1, .01, .001]);
  assert.ok(Math.abs(rotaryPair(Math.PI / 2, 0).y - 1) < 1e-12);
  assert.equal(rotaryPair(0, 3).x, 1);
});
