// Моковые данные для страницы «Мои площадки», пока нет API списка площадок

export interface Site {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  active: boolean;
  positionsCount: number;
}

export const MOCK_SITES: Site[] = [
  {
    id: 'site-1',
    name: 'Склад на Ленина',
    address: 'ул. Ленина, 12',
    lat: 55.7602,
    lng: 37.6085,
    active: true,
    positionsCount: 8,
  },
  {
    id: 'site-2',
    name: 'База «Южная»',
    address: 'Южное шоссе, 4',
    lat: 55.7381,
    lng: 37.6702,
    active: true,
    positionsCount: 15,
  },
  {
    id: 'site-3',
    name: 'Объект на Мира',
    address: 'пр. Мира, 31',
    lat: 55.7309,
    lng: 37.5868,
    active: true,
    positionsCount: 3,
  },
  {
    id: 'site-4',
    name: 'Гараж на Садовой',
    address: 'ул. Садовая, 7',
    lat: 55.7746,
    lng: 37.6779,
    active: false,
    positionsCount: 2,
  },
];
