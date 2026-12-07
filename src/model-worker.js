import * as ort from 'onnxruntime-web/wasm';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import { boardToTensor, positions } from './chess.js';
import { measureInference } from './chess-benchmark.js';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = {
  wasm: new URL(wasm, self.location.href),
  mjs: new URL(mjs, self.location.href),
};

async function loadSession(modelUrl) {
  const response = await fetch(modelUrl);
  if (!response.ok) throw new Error(`Model download failed (${response.status})`);

  return ort.InferenceSession.create(await response.arrayBuffer(), {
    executionProviders: ['wasm'],
  });
}

async function evaluatePosition(session, fen) {
  const x = new ort.Tensor('float32', boardToTensor(fen), [1, 20, 8, 8]);
  const { sigmoid } = await session.run({ x });
  const score = sigmoid.data[0];
  if (!Number.isFinite(score) || score < 0 || score > 1) throw new Error('Invalid model score');
  return score;
}

let session;
self.addEventListener('message', async ({ data: { benchmark, fen, modelUrl } }) => {
  try {
    if (benchmark) {
      const timings = await measureInference({
        positions: positions.map(({ fen: position }) => position),
        prepare: () => loadSession(modelUrl),
        evaluate: evaluatePosition,
      });
      self.postMessage({ timings });
      return;
    }

    session ??= await loadSession(modelUrl);
    self.postMessage({ score: await evaluatePosition(session, fen) });
  } catch {
    self.postMessage({ error: true });
  }
});
