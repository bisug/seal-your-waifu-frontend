import {
  accessKey,
  bootstrapUser,
  canView,
  getCurrentUser,
  refreshUser,
  subscribeUser,
} from "../../shared/auth/session.js";
import { getErrorMessage } from "../../shared/api/client.js";
import { invalidate } from "../../shared/api/cache.js";
import { html, raw, render } from "../../shared/lib/dom.js";
import {
  VALID_TABS,
  getInitialRoute,
  isRouteValid,
  navigate,
  onRouteChange,
  watchHistory,
} from "../../shared/router/router.js";
import {
  applyTheme,
  followSystemTheme,
  getTheme,
  hasStoredScheme,
  toggleTheme,
  watchSystemTheme,
} from "../../shared/theme/theme.js";
import {
  onThemeChanged,
  tgApplyNativeTheme,
  tgDisableVerticalSwipes,
  tgExpand,
  tgGetNativeTheme,
  tgHaptic,
  tgOpenTelegramLink,
  tgReady,
  tgSetBackButton,
  tgSelection,
} from "../../shared/telegram/mini-app.js";
import { showAlert, showToast } from "../../shared/ui/feedback.js";
import { mountTelegramLogin } from "../../features/auth/ui/telegram-login.js";
import {
  renderAuthRequired,
  renderForbidden,
  renderNotFound,
  renderServerError,
} from "../../features/system/errors.js";
import { renderProfile } from "../../features/home/page.js";
import { mountShop } from "../../features/market/page.js";
import { mountGallery } from "../../features/gallery/page.js";
import { mountPokedex } from "../../features/pokedex/page.js";
import { mountMyPokemon } from "../../features/my-pokemon/page.js";
import { mountQuests } from "../../features/quests/page.js";
import { mountReferrals } from "../../features/referrals/page.js";
import { mountAchievements } from "../../features/achievements/page.js";
import { mountLeaderboard } from "../../features/leaderboard/page.js";
import { mountHatchery } from "../../features/hatchery/page.js";
import { mountUpload } from "../../features/upload/page.js";
import { mountStaff } from "../../features/staff/page.js";
import { mountTrading } from "../../features/trading/page.js";
import { mountPass } from "../../features/pass/page.js";

const NAV_LABELS = {
  profile: "Home",
  incubation: "Incubation",
  mypokemon: "My Pokemon",
  pokedex: "Pokédex",
  shop: "Market",
  gallery: "Gallery",
  referrals: "Referrals",
  quests: "Tasks",
  pass: "Pass",
  leaderboard: "Leaderboard",
  achievements: "Achievements",
  upload: "Upload",
  staff: "Staff",
  trading: "Trading",
};

const DRAWER_GROUPS = [
  {
    label: "Main",
    items: [
      ["profile", "Home", "Stats and quick links", "i-home"],
      ["incubation", "Incubation", "Incubate, hatch and fuse eggs", "i-egg"],
      ["quests", "Tasks", "Daily and weekly missions", "i-list"],
      ["pass", "Season Pass", "Tier rewards and progress", "i-award"],
    ],
  },
  {
    label: "Collection",
    items: [
      ["gallery", "Gallery", "Browse every character", "i-grid"],
      ["shop", "Market", "Buy characters with Coins", "i-store"],
      ["mypokemon", "My Pokemon", "Your caught partners", "i-box"],
      ["pokedex", "Pokédex", "Pokemon lookup", "i-book"],
      ["trading", "Trading", "Swap characters with players", "i-swap"],
    ],
  },
  {
    label: "Community",
    items: [
      ["leaderboard", "Leaderboard", "Top collectors", "i-trophy"],
      ["achievements", "Achievements", "Milestone badges", "i-star"],
      ["referrals", "Referrals", "Invite friends", "i-users"],
    ],
  },
  {
    label: "Manage",
    items: [
      ["upload", "Upload", "Add new characters", "i-upload"],
      ["staff", "Staff", "Contributors and uploads", "i-shield"],
    ],
  },
];

let pageRoot;
let appScroller;
let drawer;
let drawerClose;
let drawerLinks;
const scrollPositions = new Map();

let route = getInitialRoute();
let status = "loading";
let error = null;
let hasRendered = false;
let activePage = null;
let booted = false;

const showDetails = (title, message) => {
  void showAlert(message, { title, confirmLabel: "Close" });
};

function canSeeSection(tab) {
  const user = getCurrentUser();
  return !user || canView(tab, user);
}

function drawerItem([tab, label, hint, icon]) {
  if (!canSeeSection(tab)) return "";
  return html`
    <li>
      <button
        type="button"
        class="drawer-link"
        data-tab="${tab}"
        ${route.tab === tab ? 'aria-current="page"' : ""}
      >
        <span class="drawer-link-icon" aria-hidden="true"
          ><svg><use href="#${icon}"></use></svg
        ></span>
        <span class="drawer-link-text">
          <span class="drawer-link-label">${label}</span>
          <span class="drawer-link-hint">${hint}</span>
        </span>
      </button>
    </li>
  `;
}

function renderDrawerLinks() {
  if (!drawerLinks) return;
  const groups = DRAWER_GROUPS.map((group) => ({
    label: group.label,
    items: group.items.filter(([tab]) => canSeeSection(tab)),
  })).filter((group) => group.items.length);
  const markup = groups
    .map(
      (group) => html`
        <section class="drawer-group" aria-label="${group.label}">
          <h2 class="drawer-group-label">${group.label}</h2>
          <ul class="drawer-group-links">
            ${raw(group.items.map(drawerItem).join(""))}
          </ul>
        </section>
      `,
    )
    .join("");
  render(drawerLinks, html`${raw(markup)}`);
}

function setNavState() {
  for (const button of document.querySelectorAll("[data-tab]")) {
    const active = button.dataset.tab === route.tab;
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  const primaryTabs = new Set(
    [...document.querySelectorAll("#bottom-nav [data-tab]")].map(
      (button) => button.dataset.tab,
    ),
  );
  const onPrimary = primaryTabs.has(route.tab);
  const menuTab = document.querySelector(
    '#bottom-nav [data-action="open-menu"]',
  );
  menuTab?.classList.toggle("nav-item--current", !onPrimary);
  menuTab?.setAttribute(
    "aria-label",
    onPrimary
      ? "Open all sections"
      : `Open all sections. Current: ${NAV_LABELS[route.tab] ?? route.tab}`,
  );
}

function renderLoading() {
  render(
    pageRoot,
    html`
      <section class="loading-page" aria-busy="true">
        <progress
          class="loading-spinner"
          aria-label="Loading your collection"
        ></progress>
        <p class="loading-note" role="status">Loading your collection…</p>
      </section>
    `,
  );
}

function renderCurrent() {
  activePage?.unmount?.();
  activePage = null;

  if (status === "loading") renderLoading();
  else if (status === "error") render(pageRoot, renderServerError());
  else if (!getCurrentUser()) {
    render(pageRoot, renderAuthRequired());
    mountTelegramLogin(pageRoot);
  } else if (!isRouteValid(route)) render(pageRoot, renderNotFound());
  else if (!canView(route.tab)) render(pageRoot, renderForbidden());
  else if (route.tab === "profile") renderProfile(pageRoot, getCurrentUser());
  else {
    const context = {
      user: getCurrentUser(),
      refreshUser,
      navigate: handleNavigate,
      showDetails,
    };
    if (route.tab === "incubation")
      activePage = mountHatchery(pageRoot, context);
    else if (route.tab === "shop") activePage = mountShop(pageRoot, context);
    else if (route.tab === "gallery")
      activePage = mountGallery(pageRoot, context);
    else if (route.tab === "pokedex")
      activePage = mountPokedex(pageRoot, context);
    else if (route.tab === "mypokemon")
      activePage = mountMyPokemon(pageRoot, context);
    else if (route.tab === "quests")
      activePage = mountQuests(pageRoot, context);
    else if (route.tab === "referrals")
      activePage = mountReferrals(pageRoot, context);
    else if (route.tab === "achievements")
      activePage = mountAchievements(pageRoot, context);
    else if (route.tab === "leaderboard")
      activePage = mountLeaderboard(pageRoot, context);
    else if (route.tab === "upload")
      activePage = mountUpload(pageRoot, context);
    else if (route.tab === "staff") activePage = mountStaff(pageRoot, context);
    else if (route.tab === "trading")
      activePage = mountTrading(pageRoot, context);
    else if (route.tab === "pass") activePage = mountPass(pageRoot, context);
    else render(pageRoot, renderNotFound());
  }

  setNavState();
  renderDrawerLinks();
  tgSetBackButton(route.tab !== "profile", () => handleNavigate("profile"));

  const saved = scrollPositions.get(route.tab);
  if (saved !== undefined) appScroller.scrollTop = saved;
}

function update() {
  const doUpdate = () => {
    renderCurrent();
  };

  const prefersReducedMotion = globalThis.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (
    hasRendered &&
    !prefersReducedMotion &&
    typeof document.startViewTransition === "function"
  ) {
    const transition = document.startViewTransition(doUpdate);
    transition.ready.catch(() => {});
    transition.finished.then(
      () => {
        const heading = pageRoot.querySelector("h1");
        heading?.setAttribute("tabindex", "-1");
        heading?.focus?.({ preventScroll: true });
      },
      () => {},
    );
  } else {
    doUpdate();
    const heading = pageRoot.querySelector("h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus?.({ preventScroll: true });
  }
  hasRendered = true;
}

function handleNavigate(tab) {
  tgSelection();
  scrollPositions.set(route.tab, appScroller.scrollTop);
  if (!VALID_TABS.includes(tab)) {
    route = { tab, alias: tab };
    update();
    return;
  }
  navigate(tab);
}

async function retryAuth() {
  showToast("Retrying…");
  try {
    await bootstrapUser();
    status = "ready";
    error = null;
  } catch (cause) {
    error = getErrorMessage(cause);
    showToast(error, "error");
  }
  update();
}

function setMenuExpanded(expanded) {
  for (const button of document.querySelectorAll('[data-action="open-menu"]')) {
    button.setAttribute("aria-expanded", String(expanded));
  }
}

function openDrawer() {
  if (!drawer || drawer.open) return;
  drawer.showModal();
  setMenuExpanded(true);
}

function setupDrawer() {
  if (!drawer) return;
  drawerClose?.addEventListener("click", () => {
    if (drawer.open) drawer.close();
  });
  drawer.addEventListener("click", (event) => {
    if (event.target === drawer && drawer.open) drawer.close();
  });
  drawer.addEventListener("close", () => setMenuExpanded(false));
  drawer.addEventListener("cancel", () => setMenuExpanded(false));
}

function setupGlobalEvents() {
  onRouteChange((next) => {
    scrollPositions.set(route.tab, appScroller.scrollTop);
    route = next;
    update();
  });
  watchHistory();

  let lastAccessKey = accessKey(getCurrentUser());
  subscribeUser((user) => {
    const next = accessKey(user);
    if (next === lastAccessKey) return;
    lastAccessKey = next;
    if (status === "ready") update();
  });

  globalThis.window?.addEventListener("query-invalidate", (event) => {
    invalidate(event.detail ?? []);
  });

  document.addEventListener("click", (event) => {
    const action = event.target.closest?.("[data-action]");
    if (action) {
      tgSelection();
      const name = action.dataset.action;
      if (name === "home") handleNavigate("profile");
      else if (name === "open-menu") openDrawer();
      else if (name === "back") globalThis.history?.back?.();
      else if (name === "retry") void retryAuth();
      else if (name === "open-bot") {
        const handled = tgOpenTelegramLink("https://t.me/SealYourWaifuBot");
        if (handled) event.preventDefault();
      }
      return;
    }
    const nav = event.target.closest?.("[data-nav]");
    if (nav) {
      handleNavigate(nav.dataset.nav);
      return;
    }
    const tab = event.target.closest?.("[data-tab]");
    if (tab) {
      handleNavigate(tab.dataset.tab);
      if (drawer?.open) drawer.close();
    }
  });

  globalThis.addEventListener?.("unhandledrejection", (event) => {
    console.error("Unhandled rejection", event.reason);
    showToast(getErrorMessage(event.reason), "error");
  });
}

function setupTheme() {
  const button = document.getElementById("theme-toggle");
  const meta = document.querySelector('meta[name="theme-color"]');
  const sync = (theme) => {
    const dark = theme === "dark";
    button?.setAttribute(
      "aria-label",
      dark ? "Switch to light theme" : "Switch to dark theme",
    );
    button?.setAttribute("aria-pressed", String(dark));
    meta?.setAttribute("content", dark ? "#1b1714" : "#f7f3ec");
  };

  sync(getTheme());
  button?.addEventListener("click", () => {
    const next = toggleTheme();
    sync(next);
    tgApplyNativeTheme(next);
    tgHaptic("selection");
  });
  onThemeChanged(() => {
    if (hasStoredScheme()) return;
    const theme = tgGetNativeTheme() ?? getTheme();
    applyTheme(theme, { persist: false });
    tgApplyNativeTheme(theme);
    sync(theme);
  });
  watchSystemTheme(() => {
    const theme = followSystemTheme();
    tgApplyNativeTheme(theme);
    sync(theme);
  });
}

async function start() {
  const initialTheme = followSystemTheme();
  tgApplyNativeTheme(initialTheme);
  setupTheme();
  tgReady();
  tgExpand();
  tgDisableVerticalSwipes();

  setupDrawer();
  setupGlobalEvents();
  update();

  try {
    await bootstrapUser();
    status = "ready";
    error = null;
  } catch (cause) {
    status = "error";
    error = getErrorMessage(cause);
    showToast(error, "error");
    tgHaptic("notification", "error");
  }
  update();
}

export async function bootLegacyApp() {
  if (booted) return;
  booted = true;
  pageRoot = document.getElementById("page-root");
  appScroller = document.getElementById("main-content");
  drawer = document.getElementById("nav-drawer");
  drawerClose = document.getElementById("drawer-close");
  drawerLinks = document.getElementById("drawer-links");
  if (!pageRoot || !appScroller) return;
  await start();
}
