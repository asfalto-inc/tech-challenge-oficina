import { AuthService } from '@thallesp/nestjs-better-auth';
import { beforeEach, describe, expect, it } from 'vitest';
import { BetterAuthPermissionCheckerAdapter } from '@/modules/authenticate/frameworks-drivers/better-auth/adapters/better-auth-permission-checker.adapter.js';
import type { Permissions } from '@/shared/application/auth/permissions.js';
import { ROLES, type Role } from '@/shared/application/auth/roles.js';
import { makeBetterAuth } from '../../../../../../utils/modules/authenticate/make-better-auth.js';

type PermissionRule = {
  rule: string;
  permissions: Permissions;
  allowed: Role[];
};

let sut: BetterAuthPermissionCheckerAdapter;

beforeEach(() => {
  sut = new BetterAuthPermissionCheckerAdapter(
    new AuthService({ auth: makeBetterAuth() }),
  );
});

describe('BetterAuthPermissionCheckerAdapter', () => {
  it.each<PermissionRule>([
    {
      rule: 'RF01 manage customers',
      permissions: { customer: ['create', 'read', 'update', 'delete'] },
      allowed: ['attendant'],
    },
    {
      rule: 'RF02 manage vehicles',
      permissions: { vehicle: ['create', 'read', 'update', 'delete'] },
      allowed: ['attendant'],
    },
    {
      rule: 'RF03 open a work order',
      permissions: { workOrder: ['create'] },
      allowed: ['attendant'],
    },
    {
      rule: 'RF04 diagnose',
      permissions: { workOrder: ['diagnose'] },
      allowed: ['mechanic'],
    },
    {
      rule: 'RF05 and RF07 build and send the estimate',
      permissions: { serviceEstimate: ['create', 'send'] },
      allowed: ['mechanic'],
    },
    {
      rule: 'RF08 approve or reject the estimate',
      permissions: { serviceEstimate: ['approve', 'reject'] },
      allowed: ['customer'],
    },
    {
      rule: 'RF11 finish',
      permissions: { workOrder: ['finish'] },
      allowed: ['mechanic'],
    },
    {
      rule: 'RF12 deliver',
      permissions: { workOrder: ['deliver'] },
      allowed: ['attendant'],
    },
    {
      rule: 'RF14 and RF17 read work orders',
      permissions: { workOrder: ['read'] },
      allowed: ['customer', 'attendant', 'mechanic', 'manager'],
    },
    {
      rule: 'RF15 manage supplies',
      permissions: { supply: ['create', 'update', 'delete'] },
      allowed: ['manager'],
    },
    {
      rule: 'RF05 read supplies',
      permissions: { supply: ['read'] },
      allowed: ['mechanic', 'manager'],
    },
    {
      rule: 'RF18 read reports',
      permissions: { report: ['read'] },
      allowed: ['manager'],
    },
    {
      rule: 'RF22 and RF23 read stock',
      permissions: { stock: ['read'] },
      allowed: ['manager'],
    },
    {
      rule: 'RF22 and RF23 move stock',
      permissions: { stock: ['register-entry', 'adjust'] },
      allowed: ['manager'],
    },
    {
      rule: 'RF24 manage services',
      permissions: { service: ['create', 'update', 'delete'] },
      allowed: ['manager'],
    },
    {
      rule: 'RF03 and RF05 read services',
      permissions: { service: ['read'] },
      allowed: ['attendant', 'mechanic', 'manager'],
    },
    {
      rule: 'RF25 cancel',
      permissions: { workOrder: ['cancel'] },
      allowed: ['attendant'],
    },
    {
      rule: 'RF26 resend the estimate',
      permissions: { serviceEstimate: ['resend'] },
      allowed: ['attendant'],
    },
  ])('should let only $allowed $rule', async ({ permissions, allowed }) => {
    const allowedRoles: Role[] = [];

    for (const role of Object.values(ROLES)) {
      if (await sut.hasPermission(role, permissions)) {
        allowedRoles.push(role);
      }
    }

    expect(allowedRoles).toEqual(allowed);
  });

  it('should require every requested action, not just one of them', async () => {
    const allowed = await sut.hasPermission(ROLES.mechanic, {
      workOrder: ['read', 'cancel'],
    });

    expect(allowed).toBe(false);
  });
});
