import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import * as ort from 'onnxruntime-web/wasm';
import { classifyFashion, decodeFashionWeights } from '../src/fashion-model.js';
import { encodePrompt, lastLogits, sampleToken } from '../src/gpt-model.js';

const read = (path) => readFile(new URL(path, import.meta.url));
const close = (actual, expected, absolute, relative = 0) => {
  assert.equal(actual.length, expected.length);
  for (const [index, value] of actual.entries()) {
    assert.ok(Math.abs(value - expected[index]) <= absolute + relative * Math.abs(expected[index]),
      `index ${index}: ${value} differs from ${expected[index]}`);
  }
};

test('Fashion-MNIST browser forward pass matches NumPy across ten held-out samples', async () => {
  const metadata = JSON.parse(await read('../public/models/fashion/manifest.json'));
  const bytes = await read('../public/models/fashion/weights.f32');
  const layers = decodeFashionWeights(Uint8Array.from(bytes).buffer, metadata.dimensions);
  for (const fixture of metadata.samples) {
    const result = classifyFashion(fixture.pixels, layers);
    close(result.logits, fixture.logits, 3e-5, 1e-5);
    close(result.probabilities, fixture.probabilities, 3e-6);
    assert.equal(result.prediction, fixture.prediction);
  }
});

test('Mini GPT ONNX Web logits and greedy continuation match PyTorch', async () => {
  const manifest = JSON.parse(await read('../public/models/mini-gpt/manifest.json'));
  const fixtures = JSON.parse(await read('./fixtures/mini-gpt.json'));
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(Uint8Array.from(await read('../public/models/mini-gpt/model.onnx')));
  try {
    for (const { ids, logits: expected } of fixtures.cases) {
      const input = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
      const { logits } = await session.run({ ids: input });
      close(logits.data, expected.flat(), 1e-4, 1e-4);
    }
    const history = encodePrompt(fixtures.greedy.prompt, manifest.vocabulary);
    for (const expected of fixtures.greedy.tokens) {
      const logits = await lastLogits(ort, session, history.slice(-manifest.context));
      const token = sampleToken(logits, 0);
      assert.equal(token, expected);
      history.push(token);
    }
    assert.throws(() => encodePrompt('It’s', manifest.vocabulary), /Unsupported character/);
    assert.equal(sampleToken([0, 2, 1], 1, () => .01), 0);
    assert.equal(sampleToken([0, 2, 1], 1, () => .5), 1);
  } finally {
    await session.release();
  }
});
