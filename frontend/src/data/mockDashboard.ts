// Моковые данные для главной страницы (дашборда)

export type Tone = 'green' | 'blue' | 'orange' | 'red' | 'gray' | 'purple';

export interface ActionItem {
  id: string;
  initials: string;
  tone: Tone;
  title: string;
  subtitle: string;
  actions: { label: string; primary?: boolean; icon?: 'pin' }[];
}

export interface Offer {
  id: string;
  initials: string;
  title: string;
  category: string;
  seller: string;
  price: string;
  shortPrice: string;
  discount: number;
  lat: number;
  lng: number;
}

export interface MyLot {
  id: string;
  number: string;
  material: string;
  volume: string;
  status: { label: string; tone: Tone };
  responses: number | null;
  views: number | null;
  storageUntil: string | null;
  daysLeft?: number;
}

export interface Organisation {
  id: string;
  initials: string;
  name: string;
  industry: string;
  city: string;
  activeLots: number;
  // Фото организации; пока его нет, показывается цветная заглушка
  image?: string;
  cover: string;
}

export interface Deal {
  id: string;
  initials: string;
  title: string;
  subtitle: string;
  status: { label: string; tone: Tone };
}

export interface Delivery {
  id: string;
  time: string;
  direction: 'in' | 'out';
  lot: string;
  details: string;
  status: { label: string; tone: Tone };
}

export const USER_CENTER = { lat: 55.751244, lng: 37.618423 };

export const ACTION_ITEMS: ActionItem[] = [
  {
    id: 'a1',
    initials: 'РА',
    tone: 'blue',
    title: 'Запрос на бронь от АО «Росатом»',
    subtitle: 'Сухая смесь М400 · 8 т · лот №671',
    actions: [{ label: 'Отклонить' }, { label: 'Принять', primary: true }],
  },
  {
    id: 'a2',
    initials: 'СЛ',
    tone: 'orange',
    title: 'Сообщение от ООО «СберЛогистика»',
    subtitle: '«Можем забрать завтра до 12:00?»',
    actions: [{ label: 'Ответить' }],
  },
  {
    id: 'a3',
    initials: '14:20',
    tone: 'green',
    title: 'Забор сегодня в 14:20',
    subtitle: 'Арматура А500С · 12 т · ул. Промышленная, 4',
    actions: [{ label: 'Маршрут', primary: true, icon: 'pin' }],
  },
];

export const OFFERS: Offer[] = [
  {
    id: 'o1',
    initials: 'АР',
    title: 'Арматура А500С Ø12 · 4 т',
    category: 'Арматура',
    seller: 'ООО «СтройМонтаж»',
    price: '38 000 ₽/т',
    shortPrice: '38 000 ₽',
    discount: 28,
    lat: 55.7650,
    lng: 37.6420,
  },
  {
    id: 'o2',
    initials: 'СМ',
    title: 'Ceresit CM 11 · 60 мешков',
    category: 'Сухие смеси',
    seller: 'АО «Росатом»',
    price: '290 ₽/шт',
    shortPrice: '290 ₽',
    discount: 22,
    lat: 55.7390,
    lng: 37.6050,
  },
  {
    id: 'o3',
    initials: 'КР',
    title: 'Краска фасадная Tikkurila · 15 банок',
    category: 'Краска',
    seller: 'ООО «Фасад-Про»',
    price: '1 900 ₽/шт',
    shortPrice: '1 900 ₽',
    discount: 30,
    lat: 55.7330,
    lng: 37.5880,
  },
  {
    id: 'o4',
    initials: 'ПЛ',
    title: 'Керамогранит 60×60 · 120 м²',
    category: 'Плитка',
    seller: 'ИП Соколов',
    price: '650 ₽/м²',
    shortPrice: '650 ₽',
    discount: 35,
    lat: 55.7840,
    lng: 37.6600,
  },
  {
    id: 'o5',
    initials: 'АР',
    title: 'Арматура А240 Ø8 · 1,5 т',
    category: 'Арматура',
    seller: 'СК «Вектор»',
    price: '41 000 ₽/т',
    shortPrice: '41 000 ₽',
    discount: 18,
    lat: 55.7200,
    lng: 37.6650,
  },
];

export const OFFER_CATEGORIES = ['Арматура', 'Сухие смеси', 'Плитка', 'Краска'];

export const MY_LOTS: MyLot[] = [
  {
    id: 'l1',
    number: '№665',
    material: 'Арматура А500С',
    volume: '12 т',
    status: { label: 'Забронирован', tone: 'blue' },
    responses: 3,
    views: 48,
    storageUntil: 'до 18 октября',
  },
  {
    id: 'l2',
    number: '№671',
    material: 'Сухая смесь М400',
    volume: '8 т',
    status: { label: 'Опубликован', tone: 'green' },
    responses: 1,
    views: 22,
    storageUntil: 'до 25 октября',
  },
  {
    id: 'l3',
    number: '№680',
    material: 'Керамическая плитка',
    volume: '40 м²',
    status: { label: 'Ожидает забора', tone: 'orange' },
    responses: null,
    views: 15,
    storageUntil: 'до 12 октября',
    daysLeft: 2,
  },
  {
    id: 'l4',
    number: '№684',
    material: 'Краска фасадная',
    volume: '20 банок',
    status: { label: 'Черновик', tone: 'gray' },
    responses: null,
    views: null,
    storageUntil: null,
  },
];

export const ORGANISATIONS: Organisation[] = [
  { id: 'org1', initials: 'АТ', name: 'ООО «Агро-Тех»', industry: 'Сельское хозяйство', city: 'Ростов-на-Дону', activeLots: 4, cover: 'from-lime-200 to-emerald-400' },
  { id: 'org2', initials: 'РА', name: 'АО «Росатом»', industry: 'Энергетика и атомная промышленность', city: 'Москва', activeLots: 7, cover: 'from-sky-200 to-blue-400' },
  { id: 'org3', initials: 'СЛ', name: 'ООО «СберЛогистика»', industry: 'Логистика и транспорт', city: 'Санкт-Петербург', activeLots: 2, cover: 'from-amber-200 to-orange-400' },
];

export const LOTS_DYNAMICS: Record<7 | 30 | 90, { labels: string[]; incoming: number[]; outgoing: number[] }> = {
  7: {
    labels: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    incoming: [18, 20, 19, 22, 23, 24, 25],
    outgoing: [20, 19, 18, 17, 16, 16, 15],
  },
  30: {
    labels: ['1 нед', '2 нед', '3 нед', '4 нед'],
    incoming: [14, 17, 21, 25],
    outgoing: [19, 18, 17, 15],
  },
  90: {
    labels: ['Июль', 'Август', 'Сентябрь'],
    incoming: [9, 16, 25],
    outgoing: [12, 18, 15],
  },
};

export const MATERIALS_SHARE = [
  { name: 'Арматура', count: 49, color: '#06B6D4' },
  { name: 'Сухие смеси', count: 35, color: '#F59E0B' },
  { name: 'Плитка', count: 27, color: '#16A34A' },
  { name: 'Краска', count: 17, color: '#8B5CF6' },
];

export const DEALS: Deal[] = [
  {
    id: 'd1',
    initials: 'АТ',
    title: 'Лот №165 · ООО «Агро-Тех»',
    subtitle: 'Арматура А500С · 12 т · забор 09:30',
    status: { label: 'Покупка', tone: 'green' },
  },
  {
    id: 'd2',
    initials: 'РА',
    title: 'АО «Росатом» → ООО «Агро-Тех»',
    subtitle: 'Сухая смесь М400 · 8 т · бронь подтверждена',
    status: { label: 'Бронь', tone: 'blue' },
  },
  {
    id: 'd3',
    initials: 'СЛ',
    title: 'ООО «СберЛогистика» → АО «Росатом»',
    subtitle: 'Керамическая плитка · 4 м² · доставка согласована',
    status: { label: 'Доставка', tone: 'orange' },
  },
];

export const DELIVERIES: Delivery[] = [
  {
    id: 'v1',
    time: '09:30',
    direction: 'in',
    lot: 'Лот №665 · Арматура А500С',
    details: 'от ООО «Агро-Тех» · 12 т',
    status: { label: 'В пути', tone: 'blue' },
  },
  {
    id: 'v2',
    time: '11:20',
    direction: 'in',
    lot: 'Лот №671 · Сухая смесь М400',
    details: 'от АО «Росатом» · 8 т',
    status: { label: 'Ожидается', tone: 'gray' },
  },
  {
    id: 'v3',
    time: '14:20',
    direction: 'out',
    lot: 'Лот №680 · Керамическая плитка',
    details: 'для ООО «СберЛогистика» · 40 м²',
    status: { label: 'Отгрузка', tone: 'orange' },
  },
];
