const panel = document.querySelector('#score-history');
const chart = document.querySelector('#history-chart');
const plot = document.querySelector('#history-plot');
const table = document.querySelector('#history-table');
const tableWrap = document.querySelector('#history-table-wrap');
const rows = table.querySelector('tbody');
const empty = document.querySelector('#history-empty');

export function setupScoreHistory(history) {
  function draw() {
    if (!panel.open || chart.hidden || !plot.clientWidth) return;
    const context = plot.getContext('2d');
    if (!context) return;

    const { clientWidth: width, clientHeight: height } = plot;
    const density = window.devicePixelRatio || 1;
    const colors = getComputedStyle(plot);
    const inset = 4;
    const range = height - inset * 2;
    const midpoint = height / 2;

    plot.width = Math.round(width * density);
    plot.height = Math.round(height * density);
    context.scale(density, density);
    context.strokeStyle = colors.getPropertyValue('--control-line').trim();
    context.setLineDash([3, 4]);
    context.beginPath();
    context.moveTo(0, midpoint);
    context.lineTo(width, midpoint);
    context.stroke();

    const intervals = Math.max(1, history.positions.length - 1);
    const points = history.positions.map(({ score }, index) => score === undefined ? null : {
      x: inset + index * (width - inset * 2) / intervals,
      y: inset + (1 - score) * range,
    });

    context.setLineDash([]);
    context.lineWidth = 1.75;
    context.strokeStyle = colors.getPropertyValue('--link').trim();
    context.beginPath();
    for (const [index, point] of points.entries()) {
      if (!point) continue;
      if (points[index - 1]) context.lineTo(point.x, point.y);
      else context.moveTo(point.x, point.y);
    }
    context.stroke();

    context.fillStyle = colors.getPropertyValue('--accent').trim();
    for (const point of points) {
      if (!point) continue;
      context.beginPath();
      context.arc(point.x, point.y, 2.75, 0, 2 * Math.PI);
      context.fill();
    }
  }

  function render() {
    if (!panel.open) return;

    const atEnd = tableWrap.scrollHeight - tableWrap.clientHeight - tableWrap.scrollTop <= 2;
    const hasScores = history.positions.some(({ score }) => score !== undefined);
    const started = hasScores || history.positions.length > 1;
    empty.hidden = started;
    tableWrap.hidden = !started;
    chart.hidden = !hasScores;

    rows.replaceChildren(...history.positions.map(({ label, score }, index) => {
      const row = document.createElement('tr');
      const number = document.createElement('th');
      number.scope = 'row';
      number.textContent = String(index);
      const move = document.createElement('td');
      move.textContent = label;
      const value = document.createElement('td');
      value.textContent = score === undefined ? 'Not scored' : score.toFixed(2);
      row.append(number, move, value);
      return row;
    }));
    if (atEnd) tableWrap.scrollTop = tableWrap.scrollHeight;
    draw();
  }

  panel.hidden = false;
  panel.addEventListener('toggle', render);
  new ResizeObserver(draw).observe(plot);
  new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return render;
}
