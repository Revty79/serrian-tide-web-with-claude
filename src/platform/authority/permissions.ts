export type Permission = keyof typeof PERMISSIONS | keyof typeof OWNER_PERMISSIONS;

/** Rights that can be given to a staff role. Administrators hold all of them. */
export const PERMISSIONS = {
  "admin.enter": { group: "Administration", label: "Open Admin", detail: "Enter Admin. Every section still checks its own permission." },
  "history.read": { group: "Administration", label: "Read activity history", detail: "See who changed accounts, access, orders and settings." },
  "users.read": { group: "Accounts", label: "Look up accounts", detail: "See names, usernames, email addresses, roles and status." },
  "users.status": { group: "Accounts", label: "Suspend and restore accounts", detail: "Pause sign-in for a member or let them back in." },
  "users.recover": { group: "Accounts", label: "Help someone sign in again", detail: "Make a link that sets a new password. Whoever has the link gets into the account." },
  "users.roles": { group: "Accounts", label: "Set Player and G.O.D. levels", detail: "Make someone a Player or a G.O.D., or take their access away." },
  "memberships.manage": { group: "Accounts", label: "Manage memberships", detail: "Set someone’s level, give memberships until a date, and add extra hosting." },
  "store.products": { group: "Shop", label: "Manage official products", detail: "Create, price and publish official Serrian Tide products." },
  "store.review": { group: "Shop", label: "Review creator products", detail: "Approve, return or suspend products from creators." },
  "store.orders": { group: "Shop", label: "Look up orders", detail: "See orders, payments and what each customer owns." },
  "store.refund": { group: "Shop", label: "Decide refunds", detail: "Approve or decline refund requests." },
  "store.promotions": { group: "Shop", label: "Manage promotions", detail: "Create discounts and codes." },
  "community.moderate": { group: "Community", label: "Handle reports", detail: "Review reports and remove public messages." },
  "community.restrict": { group: "Community", label: "Pause posting", detail: "Stop a member from posting for a time." },
  "community.announce": { group: "Community", label: "Post announcements", detail: "Write in shared rooms where only staff can post." },
  "community.rooms": { group: "Community", label: "Manage rooms", detail: "Add, rename and archive the shared rooms in The Commons." },
} as const;

/** Never part of a staff role. Only the Website Owner holds these. */
export const OWNER_PERMISSIONS = {
  "staff.manage": { group: "Owner", label: "Manage staff", detail: "Create staff roles, assign them and choose administrators." },
  "store.rules": { group: "Owner", label: "Set Shop rules", detail: "Set commission, refund rules, plans and prices." },
  "transfer.run": { group: "Owner", label: "Transfer data", detail: "Bring data over from the original site and undo a transfer." },
} as const;

export const ASSIGNABLE = Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[];
export const isAssignable = (value: string): value is keyof typeof PERMISSIONS => Object.hasOwn(PERMISSIONS, value);

export function permissionsFor({ administrator, owner, ownerExists, staff }: {
  administrator: boolean; owner: boolean; ownerExists: boolean; staff: readonly string[];
}): Set<Permission> {
  const held = new Set<Permission>(staff.filter(isAssignable));
  if (administrator || owner) for (const name of ASSIGNABLE) held.add(name);
  // Before anyone is the Website Owner, administrators keep the control they had on the original site.
  if (owner || (administrator && !ownerExists)) for (const name of Object.keys(OWNER_PERMISSIONS)) held.add(name as Permission);
  return held;
}
