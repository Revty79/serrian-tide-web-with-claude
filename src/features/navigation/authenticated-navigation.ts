import { getCampaignControlHref } from "@/features/campaigns/campaign-workflow";

export type SerrianAppRole = "admin" | "god" | "player";
export type AuthenticatedContext = "admin" | "heavens" | "realms" | "worlds" | "convergence" | "shop" | "commons";

export type AuthenticatedNavigationItem = {
  label: string;
  href: string;
};

export type NavigationBreadcrumb = AuthenticatedNavigationItem & {
  current: boolean;
};

const CROSSROADS_ITEM: AuthenticatedNavigationItem = {
  label: "The Commons",
  href: "/commons",
};

const CONTEXT_ITEMS: Record<AuthenticatedContext, AuthenticatedNavigationItem[]> = {
  convergence: [
    { label: "Convergence", href: "/convergence" },
    CROSSROADS_ITEM,
    { label: "Player", href: "/convergence/play" },
    { label: "G.O.D.", href: "/convergence/god" },
    { label: "Campaign Communication", href: "/convergence/communication" },
  ],
  commons: [
    CROSSROADS_ITEM,
    { label: "Notices", href: "/commons/notices" },
    { label: "Friends & Privacy", href: "/commons/people" },
    { label: "Campaign Communication", href: "/convergence/communication" },
  ],
  shop: [
    { label: "Shop", href: "/shop" },
    CROSSROADS_ITEM,
    { label: "My Library", href: "/shop/library" },
    { label: "Orders", href: "/shop/orders" },
    { label: "Sell", href: "/shop/sell" },
    { label: "Cart", href: "/shop/cart" },
  ],
  admin: [
    { label: "Admin Dashboard", href: "/admin" },
    CROSSROADS_ITEM,
    { label: "Users & Roles", href: "/admin/users" },
  ],
  heavens: [
    { label: "Heavens Dashboard", href: "/heavens" },
    CROSSROADS_ITEM,
    { label: "Campaign Settings", href: "/heavens/campaigns" },
    { label: "Races", href: "/heavens/races" },
    { label: "Skills", href: "/heavens/skills" },
    { label: "Derived Abilities", href: "/heavens/derived-abilities" },
    { label: "Creatures", href: "/heavens/creatures" },
    { label: "Equipment", href: "/heavens/equipment" },
    { label: "Inventory", href: "/heavens/inventory" },
  ],
  worlds: [
    { label: "Worlds", href: "/worlds" },
    CROSSROADS_ITEM,
    { label: "NPCs", href: "/worlds/npcs" },
  ],
  realms: [
    { label: "Realms Dashboard", href: "/realms" },
    CROSSROADS_ITEM,
  ],
};

const ADMIN_SECTIONS: Record<string, string> = {
  users: "Users & Roles", staff: "Staff Roles", memberships: "Memberships", store: "Shop", community: "Community", transfer: "Migration Center",
  history: "Activity History", content: "Content Overview", artwork: "Artwork & Tilesets", appearance: "Appearance", system: "System",
};

const ROLE_DESTINATIONS: Array<{
  role: SerrianAppRole;
  label: string;
  href: string;
}> = [
  { role: "admin", label: "Admin", href: "/admin" },
  { role: "god", label: "Heavens", href: "/heavens" },
  { role: "player", label: "Realms", href: "/realms" },
];

function getRealmsCharacterId(pathname?: string): number | null {
  if (!pathname) return null;
  const match = pathname.match(/^\/realms\/characters\/(\d+)(?:\/|$)/);
  if (!match) return null;
  const characterId = Number(match[1]);
  return Number.isInteger(characterId) && characterId > 0 ? characterId : null;
}

export function getContextHomeHref(context: AuthenticatedContext) {
  return CONTEXT_ITEMS[context][0]!.href;
}

export function getContextNavigationItems(
  context: AuthenticatedContext,
  pathname?: string,
  roles: readonly SerrianAppRole[] = [],
) {
  const baseItems = CONTEXT_ITEMS[context];
  // Staff can open Admin without being administrators; each section checks its own permission.
  if (context === "admin" && roles.length && !roles.includes("admin")) return baseItems.filter(item => item.href !== "/admin/users");
  if (context === "worlds" && !roles.includes("admin") && !roles.includes("god")) {
    return baseItems.filter(item => item.href !== "/worlds/npcs");
  }
  const characterId = context === "realms" ? getRealmsCharacterId(pathname) : null;
  if (!characterId) return baseItems;

  const characterHref = `/realms/characters/${characterId}`;
  return [
    ...baseItems,
    { label: "Character Sheet", href: characterHref },
    { label: "Advancement", href: `${characterHref}/advance` },
    { label: "Spellbook", href: `${characterHref}/spellbook` },
    { label: "Magic Calculator", href: `${characterHref}/magic` },
  ];
}

export function getRoleDestinations(roles: readonly SerrianAppRole[]) {
  const roleSet = new Set(roles);
  return [
    ...ROLE_DESTINATIONS.filter(({ role }) => roleSet.has(role)),
    ...(roleSet.has("god") || roleSet.has("admin") ? [{ label: "Worlds", href: "/worlds" }] : []),
    { label: "Convergence", href: "/convergence" },
    { label: "Shop", href: "/shop" },
  ];
}

export function getAlternateRoleDestinations(
  roles: readonly SerrianAppRole[],
  context: AuthenticatedContext,
) {
  const currentHref = getContextHomeHref(context);
  return getRoleDestinations(roles).filter(({ href }) => href !== currentHref);
}

export function isNavigationItemActive(
  pathname: string,
  item: AuthenticatedNavigationItem,
  characterSource?: string | null,
) {
  if (pathname === item.href) return true;
  if (/^\/realms\/characters\/\d+$/.test(item.href)) return false;
  if (
    item.href === "/worlds/npcs" &&
    pathname.startsWith("/heavens/characters/") &&
    characterSource === "npcs"
  ) {
    return true;
  }
  if (
    item.href === "/heavens" &&
    pathname.startsWith("/heavens/characters/") &&
    characterSource !== "npcs"
  ) {
    return true;
  }
  if (item.href === "/heavens" || item.href === "/realms" || item.href === "/admin" || item.href === "/worlds" || item.href === "/convergence" || item.href === "/shop" || item.href === "/commons") {
    return false;
  }
  return pathname.startsWith(`${item.href}/`);
}

export function getNavigationBreadcrumbs(
  pathname: string,
  context: AuthenticatedContext,
  characterSource?: string | null,
  campaignId?: number | null,
  playerUserId?: string | null,
): NavigationBreadcrumb[] {
  const npcCharacter = pathname.startsWith("/heavens/characters/") && characterSource === "npcs";
  const contextRoot = CONTEXT_ITEMS[npcCharacter ? "worlds" : context][0]!;
  const breadcrumbs: AuthenticatedNavigationItem[] = [contextRoot];

  if (npcCharacter || pathname === "/worlds/npcs" || pathname.startsWith("/worlds/npcs/")) {
    breadcrumbs.push({ label: "NPCs", href: getGodCharacterReturnHref({ source: "npcs", campaignId }) });
    if (npcCharacter || pathname !== "/worlds/npcs") {
      breadcrumbs.push({ label: npcCharacter ? "Character" : "Creature Individual", href: pathname });
    }
  } else if (context === "heavens") {
    if (pathname.startsWith("/heavens/campaigns")) {
      breadcrumbs.push({ label: "Campaign Settings", href: "/heavens/campaigns" });
      if (pathname === "/heavens/campaigns/new") {
        breadcrumbs.push({ label: "Create Campaign", href: pathname });
      }
    } else if (pathname.startsWith("/heavens/characters/")) {
      breadcrumbs.push({
        label: "Campaign Control",
        href: getCampaignControlHref({ campaignId, playerUserId }),
      });
      breadcrumbs.push({ label: "Character", href: pathname });
    } else {
      const active = CONTEXT_ITEMS.heavens.find((item) =>
        isNavigationItemActive(pathname, item, characterSource),
      );
      if (active && active.href !== contextRoot.href) breadcrumbs.push(active);
    }
  } else if (context === "realms" && pathname.startsWith("/realms/characters/")) {
    const parts = pathname.split("/").filter(Boolean);
    const characterHref = `/${parts.slice(0, 3).join("/")}`;
    breadcrumbs.push({ label: "Character", href: characterHref });
    const tool = parts[3];
    if (tool && tool !== "encounter") {
      const labels: Record<string, string> = {
        advance: "Advancement",
        magic: "Magic Calculator",
        random: "Random Character",
        spellbook: "Spellbook",
      };
      breadcrumbs.push({ label: labels[tool] ?? "Character Tool", href: pathname });
    }
  } else if (context === "convergence" && pathname.startsWith("/convergence/")) {
    const mode = pathname.split("/")[2];
    if (mode === "play" || mode === "god") breadcrumbs.push({ label: mode === "play" ? "Player" : "G.O.D.", href: `/convergence/${mode}` });
    if (mode === "communication") breadcrumbs.push({ label: "Campaign Communication", href: "/convergence/communication" });
    if (pathname.endsWith("/prepare") || pathname.endsWith("/run-active")) breadcrumbs.push({ label: pathname.endsWith("/prepare") ? "Prepare" : "Run Active", href: pathname });
  } else if (context === "admin") {
    const section = pathname.split("/")[2];
    if (section && Object.hasOwn(ADMIN_SECTIONS, section)) breadcrumbs.push({ label: ADMIN_SECTIONS[section]!, href: `/admin/${section}` });
    if (section === "users" && pathname.split("/")[3]) breadcrumbs.push({ label: "Account", href: pathname });
  } else if (context === "commons") {
    if (pathname === "/commons/people") breadcrumbs.push({ label: "Friends & Privacy", href: pathname });
    if (pathname === "/commons/notices") breadcrumbs.push({ label: "Notices", href: pathname });
  } else if (context === "shop") {
    const active = CONTEXT_ITEMS.shop.find(item => item.href !== "/shop" && item.href !== "/commons" && (pathname === item.href || pathname.startsWith(`${item.href}/`)));
    if (active) breadcrumbs.push(active);
    if (active ? pathname !== active.href : pathname !== "/shop") breadcrumbs.push({ label: active?.label === "Orders" ? "Order" : "Product", href: pathname });
  }

  return breadcrumbs.map((breadcrumb, index) => ({
    ...breadcrumb,
    current: index === breadcrumbs.length - 1,
  }));
}

export function getGodCharacterReturnHref(input: {
  source: "heavens" | "npcs";
  campaignId?: number | null;
  playerUserId?: string | null;
}) {
  const params = new URLSearchParams();
  if (input.campaignId && Number.isInteger(input.campaignId) && input.campaignId > 0) {
    params.set("campaign", String(input.campaignId));
  }
  if (input.playerUserId) params.set("player", input.playerUserId);

  if (input.source === "heavens") {
    return getCampaignControlHref({
      campaignId: input.campaignId,
      playerUserId: input.playerUserId,
    });
  }
  const base = "/worlds/npcs";
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export function getCharacterToolReturnHref(characterId: number) {
  return Number.isInteger(characterId) && characterId > 0
    ? `/realms/characters/${characterId}`
    : "/realms";
}
