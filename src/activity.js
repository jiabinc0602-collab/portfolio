import days from './data/github-activity.json';

const calendar = document.querySelector('#calendar');
const months = document.querySelector('#calendar-months');
const grid = document.querySelector('#calendar-days');
const readout = document.querySelector('#calendar-readout');
const scroll = document.querySelector('#calendar-scroll');
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const firstDay = new Date(days[0][0]).getUTCDay();
const total = days.reduce((sum, [, , count]) => sum + count, 0);

calendar.style.setProperty('--weeks', Math.ceil((firstDay + days.length) / 7));
document.querySelector('#calendar-total').textContent = `${total.toLocaleString('en-US')} contributions in the past year`;
document.querySelector('#calendar-date').textContent = `Through ${dayFormat.format(new Date(days.at(-1)[0]))}`;

let activeIndex = days.length - 1;
const buttons = days.map(([date, level, count], i) => {
  const day = new Date(date);
  const week = Math.floor((i + firstDay) / 7) + 1;
  if (i === 0 || (day.getUTCDate() === 1 && week > 2)) {
    const month = document.createElement('span');
    month.textContent = monthFormat.format(day);
    month.style.gridColumn = week;
    months.append(month);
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

grid.append(...buttons);
calendar.hidden = false;
select(activeIndex);
scroll.scrollLeft = scroll.scrollWidth;
