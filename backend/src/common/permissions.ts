export const PERMISSIONS = [
  'dashboard.read', 'products.read', 'products.write', 'categories.write', 'orders.read', 'orders.update',
  'customers.read', 'customers.write', 'blog.write', 'coupons.write', 'tickets.read', 'tickets.reply',
  'reviews.moderate', 'banners.write', 'content.write', 'settings.write', 'shipping.write',
  'sms-templates.write', 'admins.write', 'reports.read', 'inventory.read', 'inventory.write',
  'pos.dashboard.read', 'pos.parties.read', 'pos.parties.write', 'pos.sales.read', 'pos.sales.write',
  'pos.purchases.read', 'pos.purchases.write', 'pos.cheques.read', 'pos.cheques.write',
  'pos.payments.read', 'pos.payments.write', 'pos.leads.read', 'pos.leads.write',
  'pos.reports.read', 'pos.settings.read', 'pos.settings.write', 'ledger.read',
] as const;
export type PermissionKey = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<string, PermissionKey[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  AUTHOR: ['dashboard.read', 'blog.write', 'content.write', 'banners.write', 'products.read'],
  SUPPORT: ['dashboard.read', 'orders.read', 'customers.read', 'tickets.read', 'tickets.reply', 'products.read'],
  POS_MANAGER: [
    'pos.dashboard.read', 'pos.parties.read', 'pos.parties.write', 'pos.sales.read', 'pos.sales.write',
    'pos.purchases.read', 'pos.purchases.write', 'pos.cheques.read', 'pos.cheques.write',
    'pos.payments.read', 'pos.payments.write', 'pos.leads.read', 'pos.leads.write',
    'pos.reports.read', 'pos.settings.read', 'pos.settings.write',
    'inventory.read', 'inventory.write', 'ledger.read', 'products.read',
  ],
  CUSTOMER: [],
};
