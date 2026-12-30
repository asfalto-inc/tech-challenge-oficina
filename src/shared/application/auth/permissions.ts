export const PERMISSIONS = {
  customer: ['create', 'read', 'update', 'delete'],
  vehicle: ['create', 'read', 'update', 'delete'],
  workOrder: ['create', 'read', 'diagnose', 'finish', 'deliver', 'cancel'],
  serviceEstimate: ['create', 'send', 'resend', 'approve', 'reject'],
  service: ['create', 'read', 'update', 'delete'],
  supply: ['create', 'read', 'update', 'delete'],
  stock: ['read', 'register-entry', 'adjust'],
  report: ['read'],
} as const;

export type Resource = keyof typeof PERMISSIONS;

export type Permissions = {
  [R in Resource]?: (typeof PERMISSIONS)[R][number][];
};
