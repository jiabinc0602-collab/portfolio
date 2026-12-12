import { classifyFashion, decodeFashionWeights } from './fashion-model.js';
import { fashionDiagram, playDiagram } from './playground-diagrams.js';

const root = new URL('./models/fashion/', document.baseURI);
let metadata;
let layers;

async function get(name, signal) {
  const response = await fetch(new URL(name, root), { signal });
  if (!response.ok) throw new Error(`Fashion-MNIST download failed (${response.status})`);
  return response;
}

export function mount(container) {
  container.innerHTML = `
    <div class="experiment-layout">
      <div class="diagram-frame">${fashionDiagram()}</div>
      <div class="experiment-controls">
        <label>Test image <select class="field-control" disabled aria-label="Test image"></select></label>
        <button class="experiment-primary" type="button" disabled>Classify image</button>
      </div>
    </div>
    <p class="experiment-readout" role="status">Loading sample labels…</p>
    <dl class="fashion-scores" aria-label="Class scores" hidden></dl>
    <p class="experiment-note fashion-note">The diagram shows a sample of nodes and the order of the forward pass. The notebook recorded 87.45% test accuracy.</p>
    <p class="experiment-note">Dataset: <a href="https://github.com/zalandoresearch/fashion-mnist" target="_blank" rel="noopener noreferrer">Fashion-MNIST by Zalando Research ↗</a></p>`;
  const abort = new AbortController();
  const select = container.querySelector('select');
  const button = container.querySelector('button');
  const status = container.querySelector('[role="status"]');
  const note = container.querySelector('.fashion-note');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 28;
  const scores = container.querySelector('dl');
  const flow = container.querySelector('.fashion-diagram');

  function selectSample() {
    const { label, pixels } = metadata.samples[Number(select.value)];
    const context = canvas.getContext('2d');
    if (context) {
      const image = context.createImageData(28, 28);
      for (const [index, pixel] of pixels.entries()) image.data.set([pixel, pixel, pixel, 255], index * 4);
      context.putImageData(image, 0, 0);
      flow.querySelector('image').setAttribute('href', canvas.toDataURL());
    }
    flow.setAttribute('aria-label', `${metadata.classes[label]} test image entering a fully connected network with two hidden layers and ten output classes`);
    flow.removeAttribute('data-direction');
    status.textContent = '';
    scores.hidden = true;
  }

  select.addEventListener('change', selectSample);
  button.addEventListener('click', async () => {
    button.disabled = true;
    select.disabled = true;
    scores.hidden = true;
    status.textContent = layers ? 'Classifying…' : 'Loading NumPy weights…';
    try {
      layers ??= decodeFashionWeights(await (await get('weights.f32', abort.signal)).arrayBuffer(), metadata.dimensions);
      if (abort.signal.aborted) return;
      const sample = metadata.samples[Number(select.value)];
      const { probabilities, prediction } = classifyFashion(sample.pixels, layers);
      status.textContent = 'Running the forward pass…';
      await playDiagram(flow);
      if (abort.signal.aborted) return;
      status.textContent = `Prediction: ${metadata.classes[prediction]}. Dataset label: ${metadata.classes[sample.label]}.`;
      scores.replaceChildren(...probabilities.map((probability, index) => {
        const item = document.createElement('div');
        const label = document.createElement('dt');
        const value = document.createElement('dd');
        label.textContent = metadata.classes[index];
        value.textContent = `${(probability * 100).toFixed(1)}%`;
        item.append(label, value);
        return item;
      }));
      scores.hidden = false;
    } catch {
      status.textContent = 'The classifier could not load. Try classifying again.';
    } finally {
      button.disabled = false;
      select.disabled = false;
    }
  });

  async function loadSamples() {
    try {
      metadata ??= await (await get('manifest.json', abort.signal)).json();
      if (abort.signal.aborted) return;
      for (const [index, { label }] of metadata.samples.entries()) {
        select.add(new Option(metadata.classes[label], String(index)));
      }
      status.textContent = '';
      note.textContent += ` This browser model comes from a new run with ${(metadata.testAccuracy * 100).toFixed(2)}% on the held-out test set.`;
      selectSample();
      select.disabled = false;
      button.disabled = false;
    } catch {
      status.textContent = 'Browser inference is unavailable. The original result is in the notebook.';
    }
  }

  loadSamples();
  return () => abort.abort();
}
