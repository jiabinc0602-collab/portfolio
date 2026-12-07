import assert from 'node:assert/strict';
import test from 'node:test';
import { parseContributions } from '../scripts/update-github-activity.mjs';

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
