import type { LatLon, Place } from '@tuda-suda/contracts';
import { create } from 'zustand';

export const DEFAULT_CENTER: LatLon = { lat: 56.8389, lon: 60.6057 };

interface MapState {
  center: LatLon;
  zoom: number;
  places: Place[];
  selectedId: string | null;
  userLocation: LatLon | null;
  setPlaces: (places: Place[]) => void;
  select: (id: string | null) => void;
  setCenter: (center: LatLon, zoom?: number) => void;
  setUserLocation: (location: LatLon) => void;
}

export const createMapStore = () =>
  create<MapState>()((set) => ({
    center: DEFAULT_CENTER,
    zoom: 12,
    places: [],
    selectedId: null,
    userLocation: null,
    setPlaces: (places) => {
      const [firstPlace] = places;
      set(
        firstPlace
          ? {
              places,
              selectedId: null,
              center: { lat: firstPlace.lat, lon: firstPlace.lon },
              zoom: 13,
            }
          : { places, selectedId: null },
      );
    },
    select: (id) => set({ selectedId: id }),
    setCenter: (center, zoom) =>
      set((state) => ({ center, zoom: zoom ?? state.zoom })),
    setUserLocation: (location) => set({ userLocation: location }),
  }));

export const useMapStore = createMapStore();
