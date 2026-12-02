import type { TripDetails, TripPlace } from '@tuda-suda/contracts';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';

const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
});

export async function downloadTripPdf(
  trip: TripDetails,
  days: ReadonlyArray<readonly [string, TripPlace[]]>,
) {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
  ]);
  pdfMake.addVirtualFileSystem(fonts);

  const formatDate = (date: string) => date.split('-').reverse().join('.');
  const period = [trip.startDate, trip.endDate]
    .filter((date): date is string => date !== null)
    .map(formatDate)
    .join(' — ');
  const details = [trip.city, period].filter(Boolean).join(' · ');
  const content: Content[] = [{ text: trip.title, style: 'title' }];
  if (details) content.push({ text: details, style: 'details' });

  for (const [day, visits] of days) {
    content.push({ text: day, style: 'day', headlineLevel: 1 });
    for (const { place, plannedAt, note } of visits) {
      const time = plannedAt === null ? '' : timeFormat.format(new Date(plannedAt));
      content.push({
        stack: [
          { text: [time, place.name].filter(Boolean).join('  '), bold: true },
          ...(place.address ? [{ text: place.address, style: 'details' }] : []),
          ...(note ? [{ text: note }] : []),
        ],
        margin: [0, 0, 0, 8],
      });
    }
  }

  const document: TDocumentDefinitions = {
    info: { title: trip.title },
    pageSize: 'A4',
    defaultStyle: { fontSize: 11 },
    content,
    styles: {
      title: { bold: true, fontSize: 23, color: '#0e3d2c', margin: [0, 0, 0, 8] },
      details: { color: '#5d6b63' },
      day: { bold: true, fontSize: 14, margin: [0, 12, 0, 6] },
    },
  };
  await pdfMake.createPdf(document).download(`tuda-suda-${trip.id}.pdf`);
}
