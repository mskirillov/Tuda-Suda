import { isWorkplaceQuery, placeTheme, type ChatRequest, type ChatResponse } from '@tuda-suda/contracts';
import { MOCK_PLACES, searchMockPlaces } from './places';

let nextConversationId = 0;

function getDemoPlaces(query: string) {
  if (isWorkplaceQuery(query) || placeTheme(query)) {
    if (query.includes('грузин')) {
      return searchMockPlaces(query, MOCK_PLACES.filter((place) => place.cuisine.includes('georgian')));
    }
    return searchMockPlaces(query, MOCK_PLACES);
  }
  if (query.includes('бар')) {
    return MOCK_PLACES.filter((place) => place.category === 'bar');
  }
  if (query.includes('грузин')) {
    return MOCK_PLACES.filter((place) => place.cuisine.includes('georgian'));
  }
  if (
    query.includes('ребён') ||
    query.includes('ребен') ||
    query.includes('деть')
  ) {
    return MOCK_PLACES.filter((place) => place.kidsFriendly);
  }
  if (/^(?:что посмотреть|куда сходить|что посетить)(?: рядом(?: со мной)?)?[?!.]*$/u.test(query.trim())) {
    return MOCK_PLACES.slice(0, 3);
  }
  return searchMockPlaces(query, MOCK_PLACES);
}

export function mockChat(request: ChatRequest): ChatResponse {
  const places = getDemoPlaces(request.message.toLowerCase());

  return {
    conversationId: request.conversationId ?? `demo-${++nextConversationId}`,
    reply: places.length
      ? `Деморежим. Вот что можно посмотреть: ${places.map((place) => place.name).join(', ')}.`
      : 'В деморежиме подходящих мест нет.',
    places,
  };
}
