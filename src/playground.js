import experiments from './data/experiments.json';

const template = document.querySelector('#experiment-template');
const list = document.querySelector('#experiment-list');
const optionalFields = ['status', 'period', 'result', 'goal', 'notes'];

for (const experiment of experiments) {
  const entry = template.content.cloneNode(true);
  entry.querySelector('[data-title]').textContent = experiment.title;
  entry.querySelector('[data-description]').textContent = experiment.description;
  entry.querySelector('[data-domain]').textContent = [experiment.domain, experiment.collection].filter(Boolean).join(' / ');
  entry.querySelector('[data-tools]').textContent = experiment.tools.join(', ');

  for (const field of optionalFields) {
    if (!experiment[field]) continue;
    const element = entry.querySelector(`[data-${field}]`);
    element.textContent = experiment[field];
    element.hidden = false;
  }

  if (experiment.aiUse) {
    const disclosure = entry.querySelector('[data-ai-use]');
    disclosure.textContent = `AI use: ${experiment.aiUse}`;
    disclosure.hidden = false;
  }
  entry.querySelector('details').hidden = !(experiment.goal || experiment.notes || experiment.aiUse);

  const repo = entry.querySelector('[data-repo]');
  repo.href = experiment.repo;
  repo.setAttribute('aria-label', `View source for ${experiment.title}`);
  if (experiment.demo) {
    const demo = entry.querySelector('[data-demo]');
    demo.href = experiment.demo;
    demo.hidden = false;
  }
  list.append(entry);
}

if (experiments.length) {
  document.querySelector('#playground').hidden = false;
  document.querySelector('#playground-link').hidden = false;
}
