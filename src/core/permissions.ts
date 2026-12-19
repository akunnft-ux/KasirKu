export type Role = 'owner' | 'manager' | 'cashier';

export type Permission =
  | 'sale.create'
  | 'sale.void'
  | 'product.manage'
  | 'category.manage'
  | 'stock.adjust'
  | 'settings.manage'
  | 'backup.manage'
  | 'user.manage';

const MATRIX: Record<Role, readonly Permission[]> = {
  owner: [
    'sale.create',
    'sale.void',
    'product.manage',
    'category.manage',
    'stock.adjust',
    'settings.manage',
    'backup.manage',
    'user.manage',
  ],
  manager: [
    'sale.create',
    'sale.void',
    'product.manage',
    'category.manage',
    'stock.adjust',
    'settings.manage',
    'backup.manage',
  ],
  cashier: ['sale.create'],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function assertCan(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw new Error(`Akses ditolak: ${role} tidak punya izin ${permission}`);
  }
}

export function permissionsFor(role: Role): readonly Permission[] {
  return MATRIX[role];
}
