export interface Material {
  id: number;
  title: string;
  category: string;
  dealType: 'free' | 'sale';
  price?: number;
  quantity: string;
  location: string;
  description?: string; // ← Проверьте, есть ли эта строчка
  lat: number;
  lng: number;
}

export const MOCK_MATERIALS: Material[] = [
  {
    id: 1,
    title: 'Красный кирпич полнотелый',
    category: 'Кирпич и блоки',
    dealType: 'free',
    quantity: '250 шт.',
    location: 'Москва, ул. Тверская, 12',
    description: 'Остался после демонтажа перегородки. Кирпич чистый, аккуратно сложен на поддон. Самовывоз.',
    lat: 55.7600,
    lng: 37.6100,
  },
  {
    id: 2,
    title: 'Сухая смесь М150 (Остатки)',
    category: 'Сухие смеси',
    dealType: 'sale',
    price: 150,
    quantity: '10 мешков',
    location: 'Москва, Арбат, 25',
    description: 'Остались целые нераспечатанные мешки после выравнивания пола. Срок годности в норме.',
    lat: 55.7500,
    lng: 37.5900,
  },
  {
    id: 3,
    title: 'Арматура 12 мм (обрезки)',
    category: 'Металлопрокат',
    dealType: 'free',
    quantity: 'около 40 м',
    location: 'Москва, ул. Беговая, 3',
    description: 'Обрезки прутков от 1.5 до 2.5 метров. Отлично подойдет для фундамента под забор.',
    lat: 55.7750,
    lng: 37.5500,
  },
];