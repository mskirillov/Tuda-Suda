import type { Theme } from '@/lib/theme';

interface MapLocation {
  center: [number, number];
  zoom: number;
}

export interface YandexMapInstance {
  addChild(child: object): void;
  removeChild(child: object): void;
  setLocation(location: MapLocation): void;
  update(props: { theme: Theme }): void;
  destroy(): void;
}

export interface YandexMapsApi {
  ready: Promise<unknown>;
  YMap: new (
    container: HTMLElement,
    props: { location: MapLocation; theme: Theme },
  ) => YandexMapInstance;
  YMapDefaultSchemeLayer: new () => object;
  YMapDefaultFeaturesLayer: new () => object;
  YMapMarker: new (
    props: { coordinates: [number, number] },
    element: HTMLElement,
  ) => object;
}

declare global {
  interface Window {
    ymaps3?: YandexMapsApi;
  }
}

let loading: Promise<YandexMapsApi> | undefined;

export function loadYmaps(apiKey: string): Promise<YandexMapsApi> {
  if (loading) return loading;

  const url = new URL('https://api-maps.yandex.ru/v3/');
  url.searchParams.set('apikey', apiKey);
  url.searchParams.set('lang', 'ru_RU');

  const script = document.createElement('script');
  script.src = url.toString();
  script.async = true;

  let timeout: number;
  loading = new Promise<YandexMapsApi>((resolve, reject) => {
    timeout = window.setTimeout(
      () => reject(new Error('Яндекс Карты не ответили вовремя')),
      15_000,
    );
    script.onerror = () => reject(new Error('Не удалось загрузить Яндекс Карты'));
    script.onload = () => {
      const api = window.ymaps3;
      if (!api) {
        reject(new Error('API Яндекс Карт недоступен'));
        return;
      }
      void api.ready.then(() => resolve(api), reject);
    };
    document.head.append(script);
  })
    .catch((error: unknown) => {
      script.remove();
      loading = undefined;
      throw error;
    })
    .finally(() => {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
    });

  return loading;
}
