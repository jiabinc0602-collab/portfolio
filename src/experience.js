const jobs = [...document.querySelectorAll('[data-company]')];
const display = document.querySelector('#company-display');
const face = document.querySelector('#company-face');
const caption = document.querySelector('#company-caption');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tiles = new Map();
let selected;
let visibleTile;
let fade;

async function loadTile(job, name) {
  const tile = document.createElement('div');
  tile.className = 'company-tile';
  tile.dataset.company = job.dataset.company;
  tile.setAttribute('aria-hidden', 'true');

  if (job.dataset.logo) {
    const image = new Image();
    image.className = 'company-mark';
    image.alt = '';
    image.src = job.dataset.logo;
    try {
      await image.decode();
      tile.append(image);
      return tile;
    } catch {
      tiles.delete(job);
    }
  }

  tile.textContent = name;
  return tile;
}

function showTile(tile) {
  if (tile === visibleTile) return;
  const previous = visibleTile;
  visibleTile = tile;
  fade?.cancel();
  fade = undefined;
  if (!previous || reducedMotion.matches) {
    face.replaceChildren(tile);
    return;
  }

  // Fading the opaque incoming tile also fades the outgoing tile underneath.
  face.replaceChildren(previous, tile);
  const transition = tile.animate({ opacity: [0, 1] }, {
    duration: 180,
    easing: 'steps(5, end)',
  });
  fade = transition;
  transition.finished.then(() => {
    if (fade === transition) {
      previous.remove();
      fade = undefined;
    }
  }, () => {
    // A newer selection or a change in the motion preference canceled this fade.
  });
}

async function show(job) {
  if (selected === job) return;
  selected = job;
  const name = job.querySelector('.company-select').textContent;

  for (const entry of jobs) {
    entry.toggleAttribute('data-active', entry === job);
    entry.querySelector('.company-select').setAttribute('aria-pressed', String(entry === job));
  }

  if (!tiles.has(job)) tiles.set(job, loadTile(job, name));
  const tile = await tiles.get(job);
  if (selected !== job) return;
  caption.textContent = name;
  showTile(tile);
}

for (const job of jobs) {
  const button = job.querySelector('.company-select');
  job.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') show(job);
  });
  job.addEventListener('focusin', () => show(job));
  job.addEventListener('click', () => show(job));
  button.setAttribute('aria-controls', display.id);
}
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches && fade) {
    fade.cancel();
    fade = undefined;
    face.replaceChildren(visibleTile);
  }
});
show(jobs[0]);
display.hidden = false;
