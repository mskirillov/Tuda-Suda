import { placeConstraints, placeTheme } from '@tuda-suda/contracts';

describe('common place searches', () => {
  it.each([
    ['место для культурного отдыха', ['museum', 'theatre', 'monument']],
    ['культурный досуг', ['museum', 'theatre', 'monument']],
    ['посмотреть спектакль', ['theatre']],
    ['музей или театр', ['museum', 'theatre']],
    ['куда сходить на выставку', ['museum']],
    ['где погулять у воды', ['park', 'monument', 'other']],
    ['выпить кофе рядом с музеем', ['cafe', 'restaurant']],
    ['где перекусить', ['cafe', 'restaurant', 'bar']],
  ] as const)('%s', (query, expected) => {
    expect(placeTheme(query)?.categories).toEqual(expected);
  });

  it('keeps mixed and negated requests in semantic search', () => {
    expect(placeTheme('хочу погулять и пообедать')).toBeUndefined();
    expect(placeTheme('куда сходить кроме музея')).toBeUndefined();
  });

  it('extracts confirmed family access and a budget with currency', () => {
    expect(
      placeConstraints('где пообедать с ребёнком до 1 800 рублей?'),
    ).toEqual({
      kidsFriendly: true,
      maxBudget: 1800,
    });
    expect(placeConstraints('выставка до 18 часов').maxBudget).toBeUndefined();
  });
});
