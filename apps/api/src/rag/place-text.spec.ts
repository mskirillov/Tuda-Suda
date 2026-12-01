import { placeText } from './place-text';

describe(placeText.name, () => {
  const place = {
    name: 'Траттория',
    category: 'restaurant',
    city: 'Екатеринбург',
    address: 'ул. Пушкина, 9',
    cuisine: ['italian'],
    avgCheck: 1600,
    description: 'Пицца и детское меню.',
    accessible: true,
    kidsFriendly: true,
  };

  it('includes the description and known catalog facts in Russian', () => {
    const text = placeText(place);
    expect(text).toContain(place.description);
    expect(text).toContain('Кухня: итальянская');
    expect(text).toContain('Средний чек: 1600 ₽');
    expect(text).toContain('Отмечена доступная среда');
    expect(text).toContain('Подходит для посещения с детьми');
  });

  it('does not turn blank or false values into positive claims', () => {
    const text = placeText({
      ...place,
      cuisine: [],
      avgCheck: null,
      description: null,
      accessible: null,
      kidsFriendly: false,
    });
    expect(text).toBe('Траттория. Ресторан. Екатеринбург. ул. Пушкина, 9');
  });
});
