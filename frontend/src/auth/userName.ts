// Форматирование имени пользователя для шапки и приветствия

const words = (fullName: string | null | undefined) => (fullName ?? '').trim().split(/\s+/).filter(Boolean);

// «Роман Петров» → «Роман П.»
export const shortName = (fullName: string | null | undefined) => {
  const [first, last] = words(fullName);
  if (!first) return 'Профиль';
  return last ? `${first} ${last[0]}.` : first;
};

// «Роман Петров» → «РП»
export const initials = (fullName: string | null | undefined) =>
  words(fullName)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('') || '?';

export const firstName = (fullName: string | null | undefined) => words(fullName)[0] ?? '';
