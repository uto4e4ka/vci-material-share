import { RegisterPayload } from './register-types';
import { uniqueEmail, uniquePhone, uniqueCompanyName } from '../utils/faker';

export function validRegisterPayload(
  overrides: Partial<RegisterPayload> = {},
): RegisterPayload {
  return {
    email: uniqueEmail(),
    password: 'Test1234!',
    full_name: 'Тестовый Пользователь',
    phone: uniquePhone(),
    company_name: uniqueCompanyName(),
    role: 'BOTH',
    ...overrides,
  };
}
