const profile = 'https://github.com/users/jiabinc0602-collab/contributions';
const oneDay = 86_400_000;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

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
    if (!datePattern.test(date) || !/^[0-4]$/.test(level) || !Number.isSafeInteger(count)) {
      throw new Error(`Incomplete GitHub contribution data for ${date}.`);
    }
    return [date, Number(level), count];
  });

  return days.sort(([left], [right]) => left.localeCompare(right));
}

export function isContributionWindow(days) {
  return Array.isArray(days) && days.length === 365 && days.every((day, index) => {
    if (!Array.isArray(day) || day.length !== 3) return false;
    const [date, level, count] = day;
    if (typeof date !== 'string' || !datePattern.test(date)) return false;
    const time = Date.parse(date);
    return Number.isFinite(time) &&
      new Date(time).toISOString().slice(0, 10) === date &&
      Number.isInteger(level) && level >= 0 && level <= 4 &&
      Number.isSafeInteger(count) && count >= 0 &&
      (index === 0 || time - Date.parse(days[index - 1][0]) === oneDay);
  });
}

export function getContributionWindow(html, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
  const days = parseContributions(html).filter(([date]) => date <= today).slice(-365);
  if (!isContributionWindow(days)) {
    throw new Error(`Expected a year of daily contributions, received ${days.length} rows. The snapshot was kept.`);
  }
  if (Date.parse(today) - Date.parse(days.at(-1)[0]) > oneDay) {
    throw new Error('GitHub returned a calendar that ended before yesterday.');
  }
  return days;
}

export async function fetchContributions() {
  const response = await fetch(profile, {
    headers: { Accept: 'text/html' },
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}.`);
  return getContributionWindow(await response.text());
}
