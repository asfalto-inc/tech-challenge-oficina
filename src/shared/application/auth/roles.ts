export const ROLES = {
  customer: 'customer',
  attendant: 'attendant',
  mechanic: 'mechanic',
  manager: 'manager',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];
