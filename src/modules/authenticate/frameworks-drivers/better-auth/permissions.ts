import {
  createAccessControl,
  type Role as AccessRole,
} from 'better-auth/plugins/access';
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access';
import { PERMISSIONS } from '@/shared/application/auth/permissions.js';
import type { Role } from '@/shared/application/auth/roles.js';

export const ac = createAccessControl({
  user: defaultStatements.user,
  session: defaultStatements.session,
  customer: PERMISSIONS.customer,
  vehicle: PERMISSIONS.vehicle,
  workOrder: PERMISSIONS.workOrder,
  serviceEstimate: PERMISSIONS.serviceEstimate,
  service: PERMISSIONS.service,
  supply: PERMISSIONS.supply,
  stock: PERMISSIONS.stock,
  report: PERMISSIONS.report,
});

export const roles = {
  customer: ac.newRole({
    workOrder: ['read'],
    serviceEstimate: ['approve', 'reject'],
  }),
  attendant: ac.newRole({
    customer: ['create', 'read', 'update', 'delete'],
    vehicle: ['create', 'read', 'update', 'delete'],
    workOrder: ['create', 'read', 'deliver', 'cancel'],
    serviceEstimate: ['resend'],
    service: ['read'],
  }),
  mechanic: ac.newRole({
    workOrder: ['read', 'diagnose', 'finish'],
    serviceEstimate: ['create', 'send'],
    service: ['read'],
    supply: ['read'],
  }),
  manager: ac.newRole({
    user: adminAc.statements.user,
    session: adminAc.statements.session,
    workOrder: ['read'],
    service: ['create', 'read', 'update', 'delete'],
    supply: ['create', 'read', 'update', 'delete'],
    stock: ['read', 'register-entry', 'adjust'],
    report: ['read'],
  }),
} satisfies Record<Role, AccessRole>;
