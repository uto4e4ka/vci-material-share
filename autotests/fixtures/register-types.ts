export type RegisterPayload = {
  full_name: string;
  phone: string;
};

export type OrganizationDto = {
  id: string;
  name: string;
  inn: string | null;
  address: string | null;
  phone: string | null;
  created_at: string;
};

export type UserDto = {
  id: string;
  is_admin: boolean;
  keycloak_id: string;
  phone: string;
  email: string;
  full_name: string;
  company_name: OrganizationDto[];
  created_at: string;
};

export type ValidationErrorResponse = {
  error: 'VALIDATION_ERROR';
  fields: Record<string, string>;
};

export type ConflictErrorResponse = {
  error: 'VALIDATION_ERROR';
  message: string;
};