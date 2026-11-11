export interface Material {
  id: string;
  title: string;
  category: string;
  quantity: string;
  dealType: 'free' | 'sale';
  price?: number;
  lat: number;
  lng: number;
  location: string;
}

export const MOCK_MATERIALS: Material[] = [
  {
    id: '1',
    title: 'Кирпич красный б/у (остатки)',
    category: 'Кирпич и блоки',
    quantity: 'около 200 шт',
    dealType: 'free',
    lat: 55.7558,
    lng: 37.6173,
    location: 'Москва, м. Охотный ряд',
  },
  {
    id: '2',
    title: 'Сухая смесь Плитонит С (целые мешки)',
    category: 'Сухие смеси',
    quantity: '5 мешков по 25кг',
    dealType: 'sale',
    price: 1500,
    lat: 55.7312,
    lng: 37.6432,
    location: 'Москва, м. Таганская',
  },
  {
    id: '3',
    title: 'Арматура 12мм (обрезки 1.5 - 2м)',
    category: 'Металлопрокат',
    quantity: '~ 30 метров',
    dealType: 'free',
    lat: 55.7891,
    lng: 37.5921,
    location: 'Москва, м. Менделеевская',
  },
  {
    id: '4',
    title: 'Газобетонные блоки YTONG',
    category: 'Кирпич и блоки',
    quantity: '1 паллета (600x200x300)',
    dealType: 'sale',
    price: 4500,
    lat: 55.6842,
    lng: 37.5512,
    location: 'Москва, м. Академическая',
  },
];