const runButton = document.querySelector('#evaluate');
const scoreDisplay = document.querySelector('#score');
const marker = document.querySelector('#score-marker');
const status = document.querySelector('#evaluation-status');
const modelUrl = new URL(`${import.meta.env.BASE_URL}models/chess-evaluator.onnx`, document.baseURI).href;

let worker;
let request = 0;
let queue = Promise.resolve();

function announce(message, visible = true) {
  status.classList.toggle('visually-hidden', !visible);
  status.textContent = message;
}

function clearScore() {
  scoreDisplay.textContent = '—';
  marker.hidden = true;
}

function evaluate(fen) {
  return new Promise((resolve, reject) => {
    worker ??= new Worker(new URL('./model-worker.js', import.meta.url), { type: 'module' });

    function fail() {
      // ONNX Runtime keeps a failed WASM initialization for the life of its instance.
      worker.terminate();
      worker = undefined;
      reject(new Error('Chess evaluation failed'));
    }

    worker.onerror = (event) => {
      event.preventDefault();
      fail();
    };
    worker.onmessage = ({ data }) => {
      if (data.error) fail();
      else resolve(data.score);
    };
    worker.postMessage({ fen, modelUrl });
  });
}

export function runEvaluation(fen, label) {
  const currentRequest = ++request;

  clearScore();
  runButton.setAttribute('aria-disabled', 'true');
  runButton.textContent = 'Evaluating…';
  announce(worker ? 'Evaluating position…' : 'Loading the chess model…');

  // Serialize WASM work and skip queued positions that have already been replaced.
  queue = queue.then(async () => {
    if (currentRequest !== request) return;

    try {
      const score = await evaluate(fen);
      if (currentRequest !== request) return;

      const display = score.toFixed(2);
      scoreDisplay.textContent = display;
      marker.style.left = `${score * 100}%`;
      marker.hidden = false;
      runButton.textContent = 'Run again';
      announce(`${label}. Model score ${display}.`, false);
      return score;
    } catch {
      if (currentRequest !== request) return;

      runButton.textContent = 'Retry evaluation';
      announce('The evaluation couldn’t run. Try again or read how the model works.');
    } finally {
      if (currentRequest === request) {
        runButton.removeAttribute('aria-disabled');
      }
    }
  });
  return queue;
}
