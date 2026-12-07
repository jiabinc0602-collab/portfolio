import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const profile = 'https://github.com/users/jiabinc0602-collab/contributions';
const output = new URL('../src/data/github-activity.json', import.meta.url);

export function parseContributions(html) {
  const counts = new Map();
  for (const [, id, count] of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions?\b[^<]*<\/tool-tip>/g)) {
    counts.set(id, count === 'No' ? 0 : Number(count.replaceAll(',', '')));
  }

  const days = Array.from(html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g), ([cell]) => {
    const attributes = new Map(Array.from(cell.matchAll(/([\w-]+)="([^"]*)"/g), ([, name, value]) => [name, value]));
    const date = attributes.get('data-date');
    const level = attributes.get('data-level');
    const count = counts.get(attributes.get('id'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-4]$/.test(level) || !Number.isSafeInteger(count)) {
      throw new Error(`Incomplete GitHub contribution data for ${date}.`);
    }
    return [date, Number(level), count];
  });

  return days.sort(([left], [right]) => left.localeCompare(right));
}

async function update() {
  let html;
  const savedResponse = process.argv[2];
  if (savedResponse) {
    html = await readFile(savedResponse, 'utf8');
  } else {
    const response = await fetch(profile, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}.`);
    html = await response.text();
  }

  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const days = parseContributions(html).filter(([date]) => date <= today).slice(-365);
  const oneDay = 86_400_000;
  const contiguous = days.every(([date], i) => i === 0 || Date.parse(date) - Date.parse(days[i - 1][0]) === oneDay);
  if (!contiguous || days.length !== 365) {
    throw new Error(`Expected a year of daily contributions, received ${days.length} rows. The snapshot was kept.`);
  }

  const temporary = new URL(`github-activity.${process.pid}.tmp`, output);
  await writeFile(temporary, `[\n${days.map(day => `  ${JSON.stringify(day)}`).join(',\n')}\n]\n`);
  await rename(temporary, output);
  const total = days.reduce((sum, [, , count]) => sum + count, 0);
  console.log(`Saved ${total.toLocaleString('en-US')} GitHub contributions through ${days.at(-1)[0]}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await update();
