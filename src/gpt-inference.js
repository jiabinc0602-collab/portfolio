import { lastLogits, sampleToken } from './gpt-model.js';

let session;

export async function generate(ort, { modelUrl, ids, context, length, temperature }, post) {
  if (!session) {
    const response = await fetch(modelUrl);
    if (!response.ok) throw new Error(`Mini GPT download failed (${response.status})`);
    session = await ort.InferenceSession.create(await response.arrayBuffer(), { executionProviders: ['wasm'] });
  }
  post({ gpt: 'ready' });
  for (let i = 0; i < length; i++) {
    const logits = await lastLogits(ort, session, ids.slice(-context));
    const token = sampleToken(logits, temperature);
    ids.push(token);
    post({ gpt: 'token', token });
  }
  post({ gpt: 'done' });
}
