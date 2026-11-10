export type UserRole = 'BUYER' | 'SELLER' | 'BOTH' | 'ADMIN';

export type RegisterPayload = {
  email: string;
  password: string;
  full_name: string;
  phone: string;
  company_name?: string;
  role?: UserRole;
};

export type UserDto = {
  id: string;
  keycloak_id: string;
  role: string;
  phone: string;
  email: string;
  full_name: string;
  company_name: string | null;
  created_at: string;
};

export type RegisterResponse = {
  access_token: string;
  refresh_token: string;
  user: UserDto;
};

export type ValidationErrorResponse = {
  error: 'VALIDATION_ERROR';
  fields: Record<string, string>;
};

export type ConflictErrorResponse = {
  error: 'VALIDATION_ERROR';
  message: string;
};

export type InvalidEnumErrorResponse = {
  error: 'INVALID_ENUM_VALUE';
  message: string;
};