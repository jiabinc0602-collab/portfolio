const scalarNodes = [
  { id: 'x', label: 'x', x: 48, y: 45 },
  { id: 'y', label: 'y', x: 48, y: 132 },
  { id: 'product', label: 'x · y', x: 181, y: 88 },
  { id: 'loss', label: 'L', x: 315, y: 88 },
];

export function scalarDiagram() {
  return `<svg class="network-diagram scalar-diagram" viewBox="0 0 365 184" aria-hidden="true">
    <g class="network-links" style="--step:0;--reverse-step:1">
      <path pathLength="1" d="M70 45C112 45 115 79 153 83"/>
      <path pathLength="1" d="M70 132C112 132 115 97 153 93"/>
    </g>
    <g class="network-links" style="--step:1;--reverse-step:0">
      <path pathLength="1" d="M207 79C240 61 256 61 289 79"/>
      <path pathLength="1" d="M207 97C240 115 256 115 289 97"/>
    </g>
    ${scalarNodes.map(({ id, label, x, y }) => `<g class="scalar-node" transform="translate(${x} ${y})">
      <circle r="${id === 'x' || id === 'y' ? 23 : 29}"/>
      <text class="network-label" y="-4">${label}</text>
      <text class="scalar-value" y="14" data-value="${id}">—</text>
      <text class="network-caption" y="44" data-gradient="${id}"></text>
    </g>`).join('')}
  </svg>`;
}

const fashionLayers = [
  { x: 128, count: 5, label: '784 pixels', activation: 'Input' },
  { x: 211, count: 6, label: '128 units', activation: 'ReLU' },
  { x: 294, count: 5, label: '64 units', activation: 'ReLU' },
  { x: 377, count: 4, label: '10 classes', activation: 'Softmax' },
].map((layer) => ({
  ...layer,
  rows: Array.from({ length: layer.count }, (_, i) => 78 + (i - (layer.count - 1) / 2) * 23),
}));

export function fashionDiagram() {
  const links = fashionLayers.map(({ x, rows }, index) => {
    const previous = fashionLayers[index - 1];
    const paths = previous
      ? previous.rows.flatMap((from) => rows.map((to) => [previous.x, from, to]))
      : rows.map((to) => [81, 78, to]);
    return `<g class="network-links" style="--step:${index}">${paths.map(([startX, startY, endY]) =>
      `<path pathLength="1" d="M${startX} ${startY}L${x} ${endY}"/>`).join('')}</g>`;
  }).join('');
  return `<svg class="network-diagram fashion-diagram" viewBox="0 0 420 180" role="img"
      aria-label="Selected clothing image enters a fully connected network with two hidden layers and ten output classes">
    ${links}
    <rect class="fashion-sample-frame" x="12" y="44" width="69" height="69" rx="7"/>
    <image class="fashion-sample" x="16" y="48" width="61" height="61"/>
    <text class="network-label" x="46" y="151">28 × 28</text>
    <text class="network-caption" x="46" y="168">Test image</text>
    ${fashionLayers.map(({ x, rows, label, activation }, index) => `<g class="fashion-nodes" style="--step:${index}">
      ${rows.map((y) => `<circle cx="${x}" cy="${y}" r="6"/>`).join('')}
      <text class="network-label" x="${x}" y="151">${label}</text>
      <text class="network-caption" x="${x}" y="168">${activation}</text>
    </g>`).join('')}
  </svg>`;
}

export function playDiagram(diagram, direction = 'forward') {
  diagram.removeAttribute('data-direction');
  // Flush the reset so a repeated click starts a fresh visual pass.
  diagram.getBoundingClientRect();
  diagram.dataset.direction = direction;
  return Promise.allSettled(diagram.getAnimations({ subtree: true }).map((animation) => animation.finished));
}
