import type { PermissionChecker } from '@/shared/application/auth/permission-checker.interface.js';
import type {
  Permissions,
  Resource,
} from '@/shared/application/auth/permissions.js';
import type { Role } from '@/shared/application/auth/roles.js';

export class FakePermissionChecker implements PermissionChecker {
  private readonly grants = new Map<Role, Permissions>();

  grant(role: Role, permissions: Permissions): void {
    this.grants.set(role, permissions);
  }

  hasPermission(role: Role, permissions: Permissions): Promise<boolean> {
    const granted = this.grants.get(role) ?? {};
    const requested = Object.entries(permissions) as [Resource, string[]][];

    return Promise.resolve(
      requested.every(([resource, actions]) =>
        actions.every((action) =>
          (granted[resource] as string[] | undefined)?.includes(action),
        ),
      ),
    );
  }
}
