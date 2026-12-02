import type { TripDetails } from '@tuda-suda/contracts';

const VISIT_DURATION_MS = 90 * 60 * 1000;
const MAX_LINE_BYTES = 75;

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

function formatDate(date: Date): string {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function foldLine(line: string): string {
  let folded = '';
  let lineBytes = 0;
  for (const character of line) {
    const characterBytes = Buffer.byteLength(character);
    if (lineBytes + characterBytes > MAX_LINE_BYTES) {
      folded += '\r\n ';
      lineBytes = 1;
    }
    folded += character;
    lineBytes += characterBytes;
  }
  return folded;
}

export function buildIcs(trip: TripDetails): string {
  const createdAt = formatDate(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tuda-Suda//Trip Calendar//RU',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(trip.title)}`,
  ];

  for (const { plannedAt, note, place } of trip.places) {
    if (plannedAt === null) continue;
    const start = new Date(plannedAt);
    const end = new Date(start.getTime() + VISIT_DURATION_MS);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeText(`${trip.id}-${place.id}@tuda-suda`)}`,
      `DTSTAMP:${createdAt}`,
      `DTSTART:${formatDate(start)}`,
      `DTEND:${formatDate(end)}`,
      `SUMMARY:${escapeText(place.name)}`,
      `LOCATION:${escapeText(place.address)}`,
      `GEO:${place.lat};${place.lon}`,
      ...(note ? [`DESCRIPTION:${escapeText(note)}`] : []),
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
