import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { boardToTensor, positions } from '../src/chess.js';

const passant = 'rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3';

test('encodes the V2 rank orientations and game metadata', () => {
  const values = boardToTensor(passant);
  const at = (channel, row, file) => values[channel * 64 + row * 8 + file];

  assert.equal(values.length, 20 * 64);
  assert.equal(at(0, 3, 4), 1); // White pawn on e5, row counted from rank 8.
  assert.equal(at(6, 3, 3), 1); // Black pawn on d5.
  assert.equal(at(17, 5, 3), 1); // The trained encoder counts this plane from rank 1.
  assert.equal(at(17, 2, 3), 0);
  assert.equal(at(12, 7, 7), 1);
  assert.equal(at(16, 7, 7), 1);
  assert.equal(at(18, 0, 0), 0);
  assert.equal(at(19, 0, 0), Math.fround(3 / 200));
});

test('matches desktop V2 inference using the bundled model and WASM provider', async () => {
  const ort = await import('onnxruntime-web/wasm');
  ort.env.wasm.numThreads = 1;
  const model = await readFile(new URL('../public/models/chess-evaluator.onnx', import.meta.url));
  const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });

  try {
    const references = [0.5127561688, 0.7325421572, 0.2646253109];
    const fixtures = positions.map(({ label, fen }, i) => [label, fen, references[i]]);
    fixtures.push(['En passant', passant, 0.5163619518]);

    for (const [label, fen, expected] of fixtures) {
      const x = new ort.Tensor('float32', boardToTensor(fen), [1, 20, 8, 8]);
      const { sigmoid } = await session.run({ x });
      const score = sigmoid.data[0];
      assert.ok(Math.abs(score - expected) < 0.0001, `${label}: ${score} differs from ${expected}`);
    }
  } finally {
    await session.release();
  }
});
