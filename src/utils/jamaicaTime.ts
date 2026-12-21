const ZONE = 'America/Jamaica';

function partsInJamaica(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
}

export function jamaicaToday() {
  const parts = partsInJamaica(new Date());
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function jamaicaDateAfter(days: number) {
  const current = jamaicaToday().split('-').map(Number);
  const date = new Date(Date.UTC(current[0], current[1] - 1, current[2] + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function formatJamaicaDay(dateText: string) {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Intl.DateTimeFormat('en-JM', { timeZone: ZONE, weekday: 'short', month: 'short', day: 'numeric' })
    .format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function toJamaicaIso(dateText: string, timeText: string) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeText);
  if (!dateMatch || !timeMatch) throw new Error('Enter a date as YYYY-MM-DD and a time as HH:MM.');
  const [, yearText, monthText, dayText] = dateMatch;
  const [, hourText, minuteText] = timeMatch;
  const year = Number(yearText); const month = Number(monthText); const day = Number(dayText);
  const hour = Number(hourText); const minute = Number(minuteText);
  const wallClockUtc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(wallClockUtc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59) {
    throw new Error('Enter a valid date and time.');
  }
  const localParts = partsInJamaica(check);
  const representedUtc = Date.UTC(Number(localParts.year), Number(localParts.month) - 1, Number(localParts.day), Number(localParts.hour), Number(localParts.minute));
  return new Date(wallClockUtc - (representedUtc - wallClockUtc)).toISOString();
}

export function formatJamaicaDateTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Date and time unavailable';
  return new Intl.DateTimeFormat('en-JM', { timeZone: ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(date);
}
