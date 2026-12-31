// @ts-nocheck
export const VALID_TABS = [
  "profile",
  "incubation",
  "mypokemon",
  "pokedex",
  "shop",
  "gallery",
  "referrals",
  "quests",
  "pass",
  "leaderboard",
  "achievements",
  "upload",
  "staff",
  "trading",
];

export const TAB_ALIASES = {
  pokemon: "mypokemon",
  my_pokemon: "mypokemon",
  pokedex: "pokedex",
  dex: "pokedex",
  profile: "profile",
  home: "profile",
  me: "profile",
  harem: "profile",
  collection: "profile",
  inventory: "profile",
  eggs: "incubation",
  egg: "incubation",
  hatch: "incubation",
  hatching: "incubation",
  hatchery: "incubation",
  incubation: "incubation",
  incubator: "incubation",
  shop: "shop",
  market: "shop",
  cshop: "shop",
  store: "shop",
  daily_shop: "shop",
  dailyshop: "shop",
  gallery: "gallery",
  catalog: "gallery",
  characters: "gallery",
  upload: "upload",
  uploads: "upload",
  admin: "upload",
  sudo: "staff",
  sudos: "staff",
  staff: "staff",
  contributors: "staff",
  contributions: "staff",
  referrals: "referrals",
  referral: "referrals",
  invite: "referrals",
  quests: "quests",
  quest: "quests",
  tasks: "quests",
  task: "quests",
  missions: "quests",
  pass: "pass",
  battlepass: "pass",
  battle_pass: "pass",
  bp: "pass",
  leaderboard: "leaderboard",
  leaderboards: "leaderboard",
  top: "leaderboard",
  ranks: "leaderboard",
  achievements: "achievements",
  achievement: "achievements",
  badges: "achievements",
  trading: "trading",
  trade: "trading",
  trades: "trading",
  swap: "trading",
};

export function normalizeRouteToken(value) {
  if (!value) return null;
  let token = String(value).trim();
  try {
    token = decodeURIComponent(token);
  } catch {
    /* ignore */
  }
  token = token
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^#/, "")
    .replace(/^[?/]+/, "")
    .split(/[?&#=]/)[0]
    .replace(/^\/+|\/+$/g, "");
  const lastSegment = token.split("/").filter(Boolean).pop() || token;
  return lastSegment.replace(/[-\s]+/g, "_").replace(/[^a-z0-9_]/g, "") || null;
}

export function resolveRouteToken(value) {
  const alias = normalizeRouteToken(value);
  if (!alias) return null;
  return { tab: TAB_ALIASES[alias] || alias, alias };
}

export function getCandidates() {
  const params = new URLSearchParams(globalThis.window?.location?.search ?? "");
  const hash = (globalThis.window?.location?.hash ?? "").replace(/^#/, "");
  const queryStart = hash.indexOf("?");
  const pathPart = queryStart === -1 ? hash : hash.slice(0, queryStart);
  const hashQuery = queryStart === -1 ? hash : hash.slice(queryStart + 1);
  const hashParams = new URLSearchParams(
    hashQuery.includes("=") ? hashQuery : "",
  );
  const routeHash = pathPart.includes("=") ? null : pathPart || null;

  return [
    hashParams.get("tgWebAppStartParam"),
    params.get("tgWebAppStartParam"),
    params.get("startapp"),
    routeHash,
    params.get("tab"),
    params.get("route"),
    globalThis.window?.Telegram?.WebApp?.initDataUnsafe?.start_param,
  ];
}

export function getInitialRoute() {
  for (const candidate of getCandidates()) {
    const route = resolveRouteToken(candidate);
    if (route && isRouteValid(route)) return route;
  }
  return { tab: "profile", alias: "profile" };
}

const listeners = new Set();

export function onRouteChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  const route = getInitialRoute();
  for (const listener of listeners) listener(route);
}

export function watchHistory() {
  const onChange = () => emit();
  globalThis.window?.addEventListener?.("hashchange", onChange);
  globalThis.window?.addEventListener?.("popstate", onChange);
  return () => {
    globalThis.window?.removeEventListener?.("hashchange", onChange);
    globalThis.window?.removeEventListener?.("popstate", onChange);
  };
}

export function navigate(tab) {
  if (!VALID_TABS.includes(tab)) return;
  if (globalThis.window?.location?.hash !== `#${tab}`) {
    globalThis.history?.pushState?.(null, "", `#${tab}`);
  }
  emit();
}

export function isRouteValid(route) {
  return VALID_TABS.includes(route.tab);
}
