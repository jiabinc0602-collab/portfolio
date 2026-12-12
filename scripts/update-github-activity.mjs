import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { fetchContributions, getContributionWindow } from '../lib/github-activity.js';

export { parseContributions } from '../lib/github-activity.js';

const output = new URL('../src/data/github-activity.json', import.meta.url);

async function update() {
  const savedResponse = process.argv[2];
  const days = savedResponse
    ? getContributionWindow(await readFile(savedResponse, 'utf8'))
    : await fetchContributions();

  const temporary = new URL(`github-activity.${process.pid}.tmp`, output);
  await writeFile(temporary, `[\n${days.map(day => `  ${JSON.stringify(day)}`).join(',\n')}\n]\n`);
  await rename(temporary, output);
  const total = days.reduce((sum, [, , count]) => sum + count, 0);
  console.log(`Saved ${total.toLocaleString('en-US')} GitHub contributions through ${days.at(-1)[0]}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await update();
