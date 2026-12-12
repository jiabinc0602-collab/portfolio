import snapshot from './data/github-activity.json';
import { isContributionWindow } from '../lib/github-activity.js';

const calendar = document.querySelector('#calendar');
const months = document.querySelector('#calendar-months');
const grid = document.querySelector('#calendar-days');
const totalLabel = document.querySelector('#calendar-total');
const dateLabel = document.querySelector('#calendar-date');
const readout = document.querySelector('#calendar-readout');
const scroll = document.querySelector('#calendar-scroll');
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
let days = [];
let buttons = [];
let activeIndex = -1;
let firstDay;

function render(nextDays, bundledSnapshot) {
  const hadFocus = grid.contains(document.activeElement);
  const wasAtEnd = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 1;
  const previousScroll = scroll.scrollLeft;
  const selectedDate = hadFocus || activeIndex < days.length - 1 ? days[activeIndex]?.[0] : undefined;
  days = nextDays;
  firstDay = new Date(days[0][0]).getUTCDay();
  const selected = days.findIndex(([date]) => date === selectedDate);
  activeIndex = selected === -1 ? days.length - 1 : selected;

  calendar.style.setProperty('--weeks', Math.ceil((firstDay + days.length) / 7));
  const total = days.reduce((sum, [, , count]) => sum + count, 0);
  totalLabel.textContent = `${total.toLocaleString('en-US')} contributions in the past year`;
  dateLabel.textContent = `${bundledSnapshot ? 'Snapshot through' : 'From GitHub · Through'} ${dayFormat.format(new Date(days.at(-1)[0]))}`;

  const monthLabels = document.createDocumentFragment();
  buttons = days.map(([date, level, count], i) => {
    const day = new Date(date);
    const week = Math.floor((i + firstDay) / 7) + 1;
    if (i === 0 || (day.getUTCDate() === 1 && week > 2)) {
      const month = document.createElement('span');
      month.textContent = monthFormat.format(day);
      month.style.gridColumn = week;
      monthLabels.append(month);
    }

    const button = document.createElement('button');
    const label = `${dayFormat.format(day)}: ${count} ${count === 1 ? 'contribution' : 'contributions'}`;
    button.type = 'button';
    button.className = 'calendar-day';
    button.dataset.level = level;
    button.setAttribute('aria-label', label);
    button.style.gridArea = `${day.getUTCDay() + 1} / ${week}`;
    button.tabIndex = i === activeIndex ? 0 : -1;
    button.addEventListener('pointerenter', () => { readout.textContent = label; });
    button.addEventListener('focus', () => select(i));
    button.addEventListener('click', () => select(i));
    return button;
  });
  months.replaceChildren(monthLabels);
  grid.replaceChildren(...buttons);
  calendar.hidden = false;
  select(activeIndex);
  if (hadFocus) buttons[activeIndex].focus({ preventScroll: true });
  scroll.scrollLeft = wasAtEnd ? scroll.scrollWidth : previousScroll;
}

function select(i) {
  buttons[activeIndex].tabIndex = -1;
  activeIndex = i;
  buttons[i].tabIndex = 0;
  readout.textContent = buttons[i].getAttribute('aria-label');
}

grid.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (step === undefined) return;
  event.preventDefault();

  const next = activeIndex + step;
  if (next < 0 || next >= buttons.length) return;
  const nextWeek = Math.floor((next + firstDay) / 7);
  const currentWeek = Math.floor((activeIndex + firstDay) / 7);
  if (Math.abs(step) === 1 && nextWeek !== currentWeek) return;
  buttons[next].focus();
});

render(snapshot, true);

async function refresh() {
  try {
    const url = new URL('./api/github-activity', document.baseURI);
    const response = await fetch(url, { signal: AbortSignal.timeout(9_000) });
    if (!response.ok) return;
    const { days: latest } = await response.json();
    if (isContributionWindow(latest) && latest.at(-1)[0] >= snapshot.at(-1)[0]) {
      render(latest, false);
    }
  } catch {
    // The labeled snapshot is already on screen, including on static-only previews.
  }
}

refresh();
