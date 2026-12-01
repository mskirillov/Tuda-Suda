import { isWorkplaceQuery, workplaceRequirements } from '@tuda-suda/contracts';

describe('workplace search', () => {
  const church = 'Храм на Крови. Достопримечательность города.';
  const cafe = 'Кофейня «Рябина». Есть место для работы с ноутбуком.';

  it.each([
    'место для вайбкодинга',
    'место для ноутбука',
    'где поработать с ноутбуком?',
    'place for vibe coding',
  ])('checks the description for %s', (query) => {
    expect(isWorkplaceQuery(query)).toBe(true);
    expect(matches(query, cafe)).toBe(true);
    expect(matches(query, church)).toBe(false);
    expect(matches(query, 'Кофейня. Кофе и десерты.')).toBe(false);
  });

  it('uses the amenities explicitly requested by the user', () => {
    const query = 'место для ноутбука с розетками и Wi-Fi';
    expect(matches(query, cafe)).toBe(false);
    expect(matches(query, `${cafe} Розетки у столов. Wi-Fi.`)).toBe(true);
    expect(matches(query, 'Коворкинг. Розеток нет. Wi-Fi.')).toBe(false);
    expect(matches(query, 'Коворкинг. Розетки у столов. Wi-Fi нет.')).toBe(
      false,
    );
    expect(
      matches(query, 'Коворкинг. Розетки у столов, Wi-Fi. С ноутбуком нельзя.'),
    ).toBe(false);
  });

  it('keeps sightseeing and general amenity queries in semantic search', () => {
    expect(isWorkplaceQuery('храм в Екатеринбурге')).toBe(false);
    expect(isWorkplaceQuery('отель с Wi-Fi')).toBe(false);
  });

  it('requires quiet when the user asks for a quiet place to work', () => {
    const query = 'где поработать в тишине с розетками?';
    const workArea = 'Коворкинг. Розетки у столов.';
    expect(matches(query, workArea)).toBe(false);
    expect(matches(query, `${workArea} Тихий зал.`)).toBe(true);
    expect(matches(query, `${workArea} В зале не шумно.`)).toBe(true);
    expect(matches(query, `${workArea} Тихая музыка, но в зале шумно.`)).toBe(
      false,
    );
  });
});

function matches(query: string, text: string): boolean {
  const { required, forbidden } = workplaceRequirements(query);
  return (
    required.every((pattern) => pattern.test(text)) &&
    forbidden.every((pattern) => !pattern.test(text))
  );
}
