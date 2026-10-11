export type RegisterPayload = {
  email: string;
  password: string;
  full_name: string;
  phone: string;
  company_name?: string;
  role: 'BOTH' | 'CUSTOMER' | 'SUPPLIER' | 'ADMIN';
};

export type UserResponse = {
  id: string;
  keycloakId: string;
  role: string;
  phone: string;
  email: string;
  fullName: string;
  companyName: string;
  createdAt: string;
  updatedAt: string;
};

export type ErrorResponse = {
  code: string;
  message: string;
};
