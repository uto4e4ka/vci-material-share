export type MenuRole = 'guest' | 'user' | 'admin';

export type NavItemId =
  | 'home'
  | 'map'
  | 'warehouse'
  | 'sites'
  | 'sales'
  | 'purchases'
  | 'admin';

export interface NavItem {
  id: NavItemId;
  to: string;
  label: string;
  roles: MenuRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', to: '/', label: 'Главная', roles: ['guest', 'user', 'admin'] },
  { id: 'map', to: '/map', label: 'Карта', roles: ['guest', 'user', 'admin'] },
  // Склад и площадки только у пользователя: админ смотрит чужие данные через «Администрирование».
  { id: 'warehouse', to: '/warehouse', label: 'Склад', roles: ['user'] },
  { id: 'sites', to: '/sites', label: 'Мои площадки', roles: ['user'] },
  { id: 'sales', to: '/sales', label: 'Продажи', roles: ['user', 'admin'] },
  { id: 'purchases', to: '/purchases', label: 'Покупки', roles: ['user', 'admin'] },
  { id: 'admin', to: '/admin', label: 'Администрирование', roles: ['admin'] },
];

// Аналитика §1.1: пользователь — is_admin = false, администратор — is_admin = true.
// Поле role оставлено для прежнего ответа, где администратор приходил строкой.
export function menuRoleFromAuth(user?: { role?: string | null; is_admin?: boolean } | null): MenuRole {
  if (!user) return 'guest';
  if (user.is_admin === true || user.role === 'admin') return 'admin';
  if (user.is_admin === false || user.role) return 'user';
  return 'guest';
}

export function getNavItemsForRole(role: MenuRole): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function getActiveNavId(pathname: string): NavItemId | null {
  if (pathname.startsWith('/warehouse')) return 'warehouse';
  if (pathname.startsWith('/sites')) return 'sites';
  if (pathname.startsWith('/sales')) return 'sales';
  if (pathname.startsWith('/purchases')) return 'purchases';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/map')) return 'map';
  if (pathname.startsWith('/deals/')) return 'purchases';
  if (pathname === '/') return 'home';
  return null;
}

export function getPageTitle(pathname: string): string {
  if (pathname.startsWith('/deals/')) return 'Сделка';
  if (pathname === '/purchases/new') return 'Создание покупки';
  const id = getActiveNavId(pathname);
  const titles: Record<NavItemId, string> = {
    home: 'Главная',
    map: 'Карта',
    warehouse: 'Склад',
    sites: 'Мои площадки',
    sales: 'Продажи',
    purchases: 'Покупки',
    admin: 'Администрирование',
  };
  if (id) return titles[id];
  if (pathname.startsWith('/profile')) return 'Профиль';
  if (pathname.startsWith('/organizations')) return 'Организации';
  if (pathname.startsWith('/planning')) return 'Планирование';
  if (pathname.startsWith('/directory')) return 'Справочник';
  if (pathname.startsWith('/my-lots')) return 'Мои лоты';
  if (pathname.startsWith('/bookings')) return 'Бронирования';
  if (pathname.startsWith('/404')) return 'Страница не найдена';
  return 'MaterialShare';
}
