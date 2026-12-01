import { isWorkplaceQuery, type ChatRequest, type ChatResponse } from '@tuda-suda/contracts';
import { MOCK_PLACES, searchMockPlaces } from './places';

let nextConversationId = 0;

function getDemoPlaces(query: string) {
  if (isWorkplaceQuery(query)) {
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
  return MOCK_PLACES.slice(0, 3);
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
