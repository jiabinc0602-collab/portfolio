import assert from 'node:assert/strict';
import test from 'node:test';
import { measureInference } from '../src/chess-benchmark.js';

test('measures model setup separately and excludes warmups from inference percentiles', async () => {
  let time = 0;
  let calls = 0;
  const seen = [];
  const result = await measureInference({
    positions: ['opening', 'middle'],
    prepare: async () => { time += 123; return 'session'; },
    evaluate: async (session, position) => {
      assert.equal(session, 'session');
      seen.push(position);
      time += calls++ < 2 ? 100 : calls - 2;
    },
    now: () => time,
    warmups: 2,
    samples: 4,
  });

  assert.deepEqual(result, { setupMs: 123, medianMs: 2.5, p90Ms: 4 });
  assert.deepEqual(seen, ['opening', 'middle', 'opening', 'middle', 'opening', 'middle']);
});

test('rejects a failed run without producing partial timings', async () => {
  const error = new Error('Model unavailable');
  await assert.rejects(measureInference({
    positions: ['opening'],
    prepare: async () => { throw error; },
    evaluate: () => assert.fail('Inference must wait for model setup'),
  }), error);
});
