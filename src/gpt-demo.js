import { encodePrompt } from './gpt-model.js';

const root = new URL('./models/mini-gpt/', document.baseURI);
let metadata;

export function mount(container) {
  container.innerHTML = `
    <p class="experiment-note gpt-note">The notebook used an 8-character context and sampled one character at a time.</p>
    <form class="experiment-controls gpt-form">
      <label>Starting text <textarea class="field-control" rows="2" maxlength="128" placeholder="To be"></textarea></label>
      <div class="gpt-options">
        <label>New characters <input class="field-control" type="number" min="1" max="160" value="80" required></label>
        <label>Temperature <input class="field-control" type="number" min="0" max="2" step=".1" value="1" aria-describedby="gpt-temperature-help" required></label>
      </div>
      <p class="experiment-note" id="gpt-temperature-help">Temperature controls how much the text varies. At 0, the model always picks the most likely next character. Higher values give less likely characters more of a chance. The default is 1.</p>
      <div class="experiment-actions"><button class="experiment-primary" disabled>Generate</button><button type="button" disabled>Stop</button><button type="button">Clear</button></div>
      <pre class="gpt-output" aria-label="Text continuation"></pre>
      <p class="experiment-readout" role="status">Checking model availability…</p>
    </form>`;
  const abort = new AbortController();
  const form = container.querySelector('form');
  const prompt = form.querySelector('textarea');
  const [length, temperature] = form.querySelectorAll('input');
  const [start, stop, clear] = form.querySelectorAll('button');
  const output = form.querySelector('pre');
  const status = form.querySelector('[role="status"]');
  let worker;
  let running = false;

  function setRunning(value) {
    running = value;
    start.disabled = value || !metadata;
    stop.disabled = !value;
  }

  function discardWorker() {
    worker?.terminate();
    worker = undefined;
  }

  function fail() {
    discardWorker();
    setRunning(false);
    status.textContent = 'Mini GPT could not run. Try again or open the notebook.';
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (running || !metadata) return;
    const startingText = prompt.value || metadata.defaultPrompt;
    let ids;
    try {
      ids = encodePrompt(startingText, metadata.vocabulary);
    } catch (error) {
      status.textContent = error.message;
      return;
    }
    output.textContent = startingText;
    status.textContent = worker ? 'Generating…' : 'Loading Mini GPT…';
    setRunning(true);
    try {
      worker ??= new Worker(new URL('./model-worker.js', import.meta.url), { type: 'module' });
      worker.onerror = (error) => {
        error.preventDefault();
        fail();
      };
      worker.onmessageerror = fail;
      worker.onmessage = ({ data }) => {
        if (data.gpt === 'ready') status.textContent = 'Generating…';
        if (data.gpt === 'token') output.textContent += metadata.vocabulary[data.token];
        if (data.gpt === 'done') {
          setRunning(false);
          status.textContent = 'Generation finished.';
        }
        if (data.error) fail();
      };
      worker.postMessage({ gpt: true, ids, modelUrl: new URL('model.onnx', root).href,
        context: metadata.context, length: length.valueAsNumber, temperature: temperature.valueAsNumber });
    } catch {
      fail();
    }
  });

  stop.addEventListener('click', () => {
    discardWorker();
    setRunning(false);
    status.textContent = 'Generation stopped.';
  });

  clear.addEventListener('click', () => {
    if (running) discardWorker();
    setRunning(false);
    prompt.value = '';
    output.textContent = '';
    if (metadata) status.textContent = '';
    prompt.focus();
  });

  async function loadMetadata() {
    try {
      if (!metadata) {
        const response = await fetch(new URL('manifest.json', root), { signal: abort.signal });
        if (!response.ok) throw new Error('Mini GPT manifest unavailable');
        const data = await response.json();
        if (data.version !== 1 || data.context !== 8 || data.vocabulary?.length !== 65 ||
          typeof data.defaultPrompt !== 'string' || !data.defaultPrompt) throw new Error('Invalid Mini GPT manifest');
        metadata = data;
      }
      if (abort.signal.aborted) return;
      prompt.placeholder = metadata.defaultPrompt;
      const note = container.querySelector('.gpt-note');
      const provenance = metadata.steps
        ? `These weights come from a new ${metadata.steps.toLocaleString('en')}-step training run.`
        : 'These weights come from a supplied checkpoint.';
      note.textContent = `${metadata.parameters.toLocaleString('en')} parameters · ${metadata.context}-character context. ${provenance}`;
      start.disabled = false;
      status.textContent = '';
    } catch {
      status.textContent = 'Generation is unavailable. The notebook includes the architecture and an example of the original run.';
    }
  }

  loadMetadata();
  return () => {
    abort.abort();
    discardWorker();
  };
}
