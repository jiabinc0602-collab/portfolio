import { sampleCount, warmupCount } from './chess-benchmark.js';

const run = document.querySelector('#run-benchmark');
const results = document.querySelector('#benchmark-results');
const status = document.querySelector('#benchmark-status');
const steps = document.querySelector('#benchmark-steps');
const modelUrl = new URL('../models/chess-evaluator.onnx', document.baseURI).href;

steps.textContent = `Each run uses a fresh worker, ${warmupCount} warmup evaluations, and ${sampleCount} timed evaluations across the demo positions. Browser caching can affect setup time.`;

function runBenchmark() {
  const worker = new Worker(new URL('./model-worker.js', import.meta.url), { type: 'module' });

  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.error) reject(new Error('Benchmark failed'));
      else resolve(data.timings);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      reject(new Error('Benchmark worker failed'));
    };
    worker.postMessage({ benchmark: true, modelUrl });
  }).finally(() => worker.terminate());
}

function formatMs(ms) {
  return ms < 0.1 ? '<0.1 ms' : `${ms.toFixed(1)} ms`;
}

run.hidden = false;
run.addEventListener('click', async () => {
  if (run.getAttribute('aria-disabled') === 'true') return;
  run.setAttribute('aria-disabled', 'true');
  results.hidden = true;
  status.classList.remove('visually-hidden');
  status.textContent = 'Loading the model and measuring inference…';

  try {
    const timings = await runBenchmark();
    for (const value of results.querySelectorAll('[data-timing]')) {
      value.textContent = formatMs(timings[value.dataset.timing]);
    }
    results.hidden = false;
    status.classList.add('visually-hidden');
    status.textContent = `Complete. Model setup ${formatMs(timings.setupMs)}. Median per move ${formatMs(timings.medianMs)}. 90th percentile ${formatMs(timings.p90Ms)}.`;
    run.textContent = 'Run again';
  } catch {
    status.textContent = 'The benchmark couldn’t run. Check your connection and try again.';
    run.textContent = 'Retry benchmark';
  } finally {
    run.removeAttribute('aria-disabled');
  }
});
