import { z } from 'zod';
import type { ChatCompletionTool } from 'openai/resources/chat/completions';

export const YANDEX_SEARCH_UNAVAILABLE =
  'Поиск организаций в Яндекс Картах сейчас недоступен. Попробуйте позже.';

export const YandexSearchArgs = z.object({
  text: z.string().trim().min(2).max(100),
  area: z.string().trim().min(2).max(100).optional(),
  nearby: z.boolean().optional(),
  limit: z.number().int().min(1).max(10).default(5),
  extraRequirements: z.boolean().optional(),
});

export const YANDEX_SEARCH_TOOL = {
  type: 'function',
  function: {
    name: 'search_yandex_organizations',
    description:
      'Ищет актуальные организации на Яндекс Картах. Результаты сразу показываются пользователю.',
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description:
            'Тип или название организации, например «кофейня» или «Simple Coffee». Можно добавить кухню или другие пожелания текстом.',
        },
        area: {
          type: 'string',
          description:
            'Город или ориентир вместе с городом, если он известен. Например «Екатеринбург, Плотинка». Для поиска по текущей геопозиции поле оставь пустым.',
        },
        nearby: {
          type: 'boolean',
          description:
            'Включи для поиска рядом с конкретным ориентиром или адресом.',
        },
        limit: { type: 'integer', minimum: 1, maximum: 10 },
        extraRequirements: {
          type: 'boolean',
          description:
            'Включи, если пользователь задал условия вроде минимального рейтинга, бюджета, доступности, режима работы или удобств.',
        },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
} satisfies ChatCompletionTool;
