import assert from 'node:assert/strict';
import test from 'node:test';
import { parseContributions } from '../scripts/update-github-activity.mjs';
import { getContributionWindow, isContributionWindow } from '../lib/github-activity.js';
import { GET } from '../api/github-activity.js';

test('pairs each date with its own contribution count and sorts chronologically', () => {
  const html = `
    <td data-date="2026-12-06" id="sun" data-level="4"></td>
    <td id="sat" data-level="0" data-date="2026-12-05"></td>
    <tool-tip for="sun">1,024 contributions on December 6th.</tool-tip>
    <tool-tip for="sat">No contributions on December 5th.</tool-tip>`;

  assert.deepEqual(parseContributions(html), [
    ['2026-12-05', 0, 0],
    ['2026-12-06', 4, 1024],
  ]);
});

test('rejects incomplete rows so a failed refresh cannot be presented as zero activity', () => {
  assert.throws(() => parseContributions('<td data-date="2026-12-06" id="sun" data-level="0"></td>'), /Incomplete/);
});

const oneDay = 86_400_000;
function fakeCalendar(through, length = 365) {
  const end = Date.parse(through);
  return Array.from({ length }, (_, i) => {
    const date = new Date(end - (length - 1 - i) * oneDay).toISOString().slice(0, 10);
    return `<td data-date="${date}" id="day-${i}" data-level="1"></td><tool-tip for="day-${i}">1 contribution</tool-tip>`;
  }).join('');
}

test('validates the rolling year and excludes GitHub’s future cells using New York’s date', () => {
  const html = fakeCalendar('2026-12-12', 366);
  const now = new Date('2026-12-12T01:30:00Z');
  const days = getContributionWindow(html, now);
  assert.equal(days.length, 365);
  assert.deepEqual(days.at(-1), ['2026-12-11', 1, 1]);
  assert.equal(isContributionWindow(days.slice(1)), false);
  assert.throws(() => getContributionWindow(fakeCalendar('2026-12-06'), now), /before yesterday/);
});

test('caches validated public GitHub results and leaves failures uncached', async (t) => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  let respond = () => new Response(fakeCalendar(today));
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://github.com/users/jiabinc0602-collab/contributions');
    return respond();
  });

  const good = await GET();
  assert.equal(good.status, 200);
  assert.match(good.headers.get('Vercel-CDN-Cache-Control'), /s-maxage=900/);
  assert.deepEqual((await good.json()).days.at(-1), [today, 1, 1]);

  respond = () => new Response('Service unavailable', { status: 503 });
  const failure = await GET();
  assert.equal(failure.status, 503);
  assert.equal(failure.headers.get('Cache-Control'), 'no-store');
});
