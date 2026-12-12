import experiments from './data/experiments.json';
import { rotaryPair, scalarGraph } from './playground-math.js';
import { playDiagram, scalarDiagram } from './playground-diagrams.js';

const station = document.querySelector('.playground-station');
const tablist = station.querySelector('[role="tablist"]');
const workspace = station.querySelector('.experiment-workspace');
const tabs = new Map();
let active;
let cleanup;

function rope(panel) {
  panel.insertAdjacentHTML('beforeend', `
    <div class="experiment-layout">
      <svg class="rope-visual" viewBox="0 0 320 174" role="img" aria-label="Query and key vectors on a unit circle">
        <path class="axes" d="M82 87h156M160 9v156"/>
        <circle class="axes" cx="160" cy="87" r="66"/>
        <path class="key-vector" d="M160 87h66"/>
        <text x="231" y="91">K</text>
        <line class="query-vector" x1="160" y1="87" x2="226" y2="87"/>
        <circle class="query-dot" cx="226" cy="87" r="4"/>
      </svg>
      <div class="experiment-controls">
        <label>Query position <output id="rope-position">5</output><input type="range" min="0" max="24" value="5" aria-label="Query position"></label>
        <label>Frequency pair <select class="field-control" aria-label="Frequency pair"><option value="0">0 &amp; 4</option><option value="1">1 &amp; 5</option><option value="2">2 &amp; 6</option><option value="3">3 &amp; 7</option></select></label>
        <p class="experiment-readout" aria-live="polite"></p>
      </div>
    </div>
    <p class="experiment-note">Educational illustration with unit vectors. The key stays at position 0.</p>`);
  const position = panel.querySelector('input');
  const pair = panel.querySelector('select');
  function render() {
    const { frequency, angle, x, y } = rotaryPair(Number(position.value), Number(pair.value));
    const line = panel.querySelector('.query-vector');
    const dot = panel.querySelector('.query-dot');
    line.setAttribute('x2', 160 + x * 66);
    line.setAttribute('y2', 87 - y * 66);
    dot.setAttribute('cx', 160 + x * 66);
    dot.setAttribute('cy', 87 - y * 66);
    panel.querySelector('#rope-position').value = position.value;
    panel.querySelector('.experiment-readout').textContent =
      `Frequency ${frequency} rad/token · Rotation ${angle.toFixed(2)} rad · Q ⋅ K ${x.toFixed(3)}`;
  }
  position.addEventListener('input', render);
  pair.addEventListener('change', render);
  render();
}

function autograd(panel) {
  panel.insertAdjacentHTML('beforeend', `
    <div class="experiment-layout">
      <div class="diagram-frame">${scalarDiagram()}</div>
      <form class="experiment-controls">
        <label>x <input class="field-control" type="number" min="-20" max="20" step="any" value="2" required></label>
        <label>y <input class="field-control" type="number" min="-20" max="20" step="any" value="3" required></label>
        <div class="experiment-actions"><button class="experiment-primary" value="forward">Forward</button><button value="backward">Backward</button></div>
      </form>
    </div>
    <p class="experiment-readout" role="status"></p>`);
  const form = panel.querySelector('form');
  const [x, y] = form.querySelectorAll('input');
  const status = panel.querySelector('[role="status"]');
  const diagram = panel.querySelector('.scalar-diagram');
  const format = new Intl.NumberFormat('en', { maximumFractionDigits: 4 });
  function render(backward) {
    const result = scalarGraph(x.valueAsNumber, y.valueAsNumber, backward);
    for (const [node, { value, gradient }] of Object.entries(result)) {
      const label = panel.querySelector(`[data-value="${node}"]`);
      label.textContent = format.format(value);
      if (label.textContent.length > 5) {
        label.setAttribute('textLength', '45');
        label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      } else {
        label.removeAttribute('textLength');
      }
      panel.querySelector(`[data-gradient="${node}"]`).textContent = backward ? `Gradient ${format.format(gradient)}` : '';
    }
    const values = `x = ${format.format(result.x.value)}, y = ${format.format(result.y.value)}, xy = ${format.format(result.product.value)}, L = ${format.format(result.loss.value)}.`;
    status.textContent = backward
      ? `Backward pass. ∂L/∂x = ${format.format(result.x.gradient)}, ∂L/∂y = ${format.format(result.y.gradient)}. ${values}`
      : `Forward pass. L = ${format.format(result.loss.value)}. x = ${format.format(result.x.value)}, y = ${format.format(result.y.value)}, xy = ${format.format(result.product.value)}.`;
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const backward = event.submitter?.value === 'backward';
    render(backward);
    playDiagram(diagram, backward ? 'backward' : 'forward');
  });
  form.addEventListener('input', () => {
    diagram.removeAttribute('data-direction');
    for (const value of panel.querySelectorAll('[data-value], [data-gradient]')) value.textContent = '—';
    status.textContent = 'Run the forward or backward pass with the new inputs.';
  });
  render(false);
}

const activities = {
  rope,
  autograd,
  fashion: (panel) => mountModel(panel, () => import('./fashion-demo.js'), 'Fashion-MNIST'),
  gpt: (panel) => mountModel(panel, () => import('./gpt-demo.js'), 'Mini GPT'),
};

function mountModel(panel, load, label) {
  const container = document.createElement('div');
  container.textContent = `Opening ${label}…`;
  panel.append(container);
  let dispose;
  let closed = false;
  load().then(({ mount }) => {
    if (!closed) dispose = mount(container);
  }).catch(() => {
    container.textContent = `${label} could not open. Switch tabs and try again.`;
  });
  return () => {
    closed = true;
    dispose?.();
  };
}

function select(id, focus = false) {
  const { entry, tab } = tabs.get(id);
  if (focus) tab.focus();
  if (active === id) return;
  cleanup?.();
  active = id;
  for (const item of tabs.values()) {
    const chosen = item.tab === tab;
    item.tab.setAttribute('aria-selected', String(chosen));
    item.tab.tabIndex = chosen ? 0 : -1;
  }
  const panel = document.createElement('section');
  panel.id = 'experiment-panel';
  panel.className = 'experiment-panel';
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  panel.tabIndex = 0;
  const heading = document.createElement('h3');
  heading.textContent = entry.title;
  const description = document.createElement('p');
  description.textContent = entry.description;
  panel.append(heading, description);
  cleanup = activities[id](panel);

  const links = document.createElement('p');
  links.className = 'experiment-links';
  const source = document.createElement('a');
  source.href = entry.source;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'Notebook ↗';
  links.append(source);
  if (id === 'gpt' || id === 'rope') {
    const related = document.createElement('button');
    related.type = 'button';
    related.textContent = id === 'gpt' ? 'Explore rotary embeddings →' : 'Explore Mini GPT →';
    related.addEventListener('click', () => select(id === 'gpt' ? 'rope' : 'gpt', true));
    links.append(related);
  }
  panel.append(links);
  workspace.replaceChildren(panel);
}

for (const [index, entry] of experiments.entries()) {
  const tab = document.createElement('button');
  tab.id = `experiment-${entry.id}`;
  tab.type = 'button';
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', 'experiment-panel');
  const title = document.createElement('strong');
  title.textContent = `${String(index + 1).padStart(2, '0')} · ${entry.title}`;
  const kind = document.createElement('small');
  kind.textContent = entry.kind;
  tab.append(title, kind);
  tab.addEventListener('click', () => select(entry.id));
  tabs.set(entry.id, { entry, tab });
  tablist.append(tab);
}

tablist.addEventListener('keydown', (event) => {
  const ids = [...tabs.keys()];
  const index = ids.indexOf(active);
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
  const next = step ? (index + step + ids.length) % ids.length
    : event.key === 'Home' ? 0
    : event.key === 'End' ? ids.length - 1 : undefined;
  if (next === undefined) return;
  event.preventDefault();
  select(ids[next], true);
});

const mobile = matchMedia('(max-width: 43rem)');
function setOrientation() {
  tablist.setAttribute('aria-orientation', mobile.matches ? 'horizontal' : 'vertical');
}
mobile.addEventListener('change', setOrientation);
setOrientation();
select('rope');
station.hidden = false;
