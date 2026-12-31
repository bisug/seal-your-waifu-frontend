import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  accessKey,
  bootstrapUser,
  canView,
  getCurrentUser,
  refreshUser,
  subscribeUser,
} from "../shared/auth/session.ts";
import { getErrorMessage } from "../shared/api/client.ts";
import { invalidate } from "../shared/api/cache.ts";
import {
  VALID_TABS,
  getInitialRoute,
  isRouteValid,
  navigate,
  onRouteChange,
  watchHistory,
} from "../shared/router/router.ts";
import {
  applyTheme,
  followSystemTheme,
  getTheme,
  hasStoredScheme,
  toggleTheme,
  watchSystemTheme,
} from "../shared/theme/theme.ts";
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
} from "../shared/telegram/mini-app.ts";
import { showAlert, showToast } from "../shared/ui/feedback.ts";
import { BouncyAccordion } from "../shared/ui/bouncy-accordion.tsx";
import {
  AuthRequired,
  Forbidden,
  NotFound,
  ServerError,
} from "../features/system/errors.tsx";
import { ProfilePage } from "../features/home/page.tsx";
import { GalleryPage } from "../features/gallery/page.tsx";
import { MarketPage } from "../features/market/page.tsx";
import { PokedexPage } from "../features/pokedex/page.tsx";
import { MyPokemonPage } from "../features/my-pokemon/page.tsx";
import { HatcheryPage } from "../features/hatchery/page.tsx";
import { QuestsPage } from "../features/quests/page.tsx";
import { ReferralsPage } from "../features/referrals/page.tsx";
import { AchievementsPage } from "../features/achievements/page.tsx";
import { LeaderboardPage } from "../features/leaderboard/page.tsx";
import { UploadPage } from "../features/upload/page.tsx";
import { StaffPage } from "../features/staff/page.tsx";
import { TradingPage } from "../features/trading/page.tsx";
import { PassPage } from "../features/pass/page.tsx";

const closedByAny = { closedby: "any" } as Record<string, string>;

function startViewTransitionSafe(update: () => void) {
  const prefersReducedMotion = globalThis.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (
    !prefersReducedMotion &&
    typeof document.startViewTransition === "function"
  ) {
    const transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    transition.finished.then(
      () => {},
      () => {},
    );
  } else {
    update();
  }
}

const NAV_LABELS: Record<string, string> = {
  profile: "Home",
  incubation: "Incubation",
  mypokemon: "My Pokemon",
  pokedex: "Pokedex",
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
    ] as const,
  },
  {
    label: "Collection",
    items: [
      ["gallery", "Gallery", "Browse every character", "i-grid"],
      ["shop", "Market", "Buy characters with Coins", "i-store"],
      ["mypokemon", "My Pokemon", "Your caught partners", "i-box"],
      ["pokedex", "Pokedex", "Pokemon lookup", "i-book"],
      ["trading", "Trading", "Swap characters with players", "i-swap"],
    ] as const,
  },
  {
    label: "Community",
    items: [
      ["leaderboard", "Leaderboard", "Top collectors", "i-trophy"],
      ["achievements", "Achievements", "Milestone badges", "i-star"],
      ["referrals", "Referrals", "Invite friends", "i-users"],
    ] as const,
  },
  {
    label: "Manage",
    items: [
      ["upload", "Upload", "Add new characters", "i-upload"],
      ["staff", "Staff", "Contributors and uploads", "i-shield"],
    ] as const,
  },
];

export default function App() {
  const [route, setRoute] = useState(
    getInitialRoute() as { tab: string; alias: string },
  );
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [bootError, setBootError] = useState("");
  const [user, setUser] = useState(getCurrentUser());
  const [theme, setTheme] = useState(getTheme());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const drawerRef = useRef<HTMLDialogElement | null>(null);
  const scrollPositions = useRef(new Map<string, number>());
  const booted = useRef(false);

  const go = useCallback(
    (tab: string) => {
      tgSelection();
      const scroller = scrollerRef.current;
      if (scroller) scrollPositions.current.set(route.tab, scroller.scrollTop);
      if (!VALID_TABS.includes(tab as (typeof VALID_TABS)[number])) {
        setRoute({ tab, alias: tab });
        return;
      }
      navigate(tab);
    },
    [route.tab],
  );

  useEffect(() => {
    const unsubRoute = onRouteChange((next) => {
      const scroller = scrollerRef.current;
      if (scroller) scrollPositions.current.set(route.tab, scroller.scrollTop);
      startViewTransitionSafe(() => setRoute(next));
    });
    const unwatch = watchHistory();
    let lastAccessKey = accessKey(getCurrentUser());
    const unsubUser = subscribeUser((next) => {
      const nextKey = accessKey(next);
      if (nextKey === lastAccessKey) return;
      lastAccessKey = nextKey;
      setUser(next);
    });
    const onInvalidate = (event: Event) =>
      invalidate((event as CustomEvent).detail ?? []);
    globalThis.window?.addEventListener(
      "query-invalidate",
      onInvalidate as EventListener,
    );
    const onRejection = (event: PromiseRejectionEvent) => {
      console.error("Unhandled rejection", event.reason);
      showToast(getErrorMessage(event.reason), "error");
    };
    globalThis.addEventListener?.("unhandledrejection", onRejection);
    return () => {
      unsubRoute();
      unwatch?.();
      unsubUser();
      globalThis.window?.removeEventListener(
        "query-invalidate",
        onInvalidate as EventListener,
      );
      globalThis.removeEventListener?.("unhandledrejection", onRejection);
    };
  }, [route.tab]);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    const initialTheme = followSystemTheme();
    tgApplyNativeTheme(initialTheme);
    setTheme(initialTheme);
    tgReady();
    tgExpand();
    tgDisableVerticalSwipes();
    void (async () => {
      try {
        await bootstrapUser();
        setStatus("ready");
      } catch (cause) {
        const message = getErrorMessage(cause);
        setBootError(message);
        setStatus("error");
        showToast(message, "error");
        tgHaptic("notification", "error");
      }
    })();
  }, []);

  useEffect(() => {
    tgSetBackButton(route.tab !== "profile", () => go("profile"));
  }, [route.tab, go]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const action = (event.target as HTMLElement | null)?.closest?.(
        '[data-action="open-bot"]',
      ) as HTMLElement | null;
      if (!action) return;
      const handled = tgOpenTelegramLink("https://t.me/SealYourWaifuBot");
      if (handled) event.preventDefault();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const saved = scrollPositions.current.get(route.tab);
    const scroller = scrollerRef.current;
    if (saved !== undefined && scroller) scroller.scrollTop = saved;
  }, [route.tab, status, user]);

  useEffect(() => {
    onThemeChanged(() => {
      if (hasStoredScheme()) return;
      const next = tgGetNativeTheme() ?? getTheme();
      applyTheme(next, { persist: false });
      tgApplyNativeTheme(next);
      setTheme(next);
    });
    return watchSystemTheme(() => {
      const next = followSystemTheme();
      tgApplyNativeTheme(next);
      setTheme(next);
    });
  }, []);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);

  const onThemeToggle = () => {
    const next = toggleTheme();
    setTheme(next);
    tgApplyNativeTheme(next);
    tgHaptic("selection", undefined);
  };

  const retryAuth = async () => {
    showToast("Retrying...");
    try {
      await bootstrapUser();
      setBootError("");
      setStatus("ready");
    } catch (cause) {
      const message = getErrorMessage(cause);
      setBootError(message);
      showToast(message, "error");
    }
  };

  const context = useMemo(
    () => ({
      user: user ?? getCurrentUser(),
      refreshUser,
      navigate: go,
      showDetails: (title: string, message: string) => {
        void showAlert(message, { title, confirmLabel: "Close" });
      },
    }),
    [user, go],
  );

  const primaryTabs = new Set(["profile", "gallery", "incubation", "shop"]);
  const onPrimary = primaryTabs.has(route.tab);
  const menuLabel = onPrimary
    ? "Open all sections"
    : `Open all sections. Current: ${NAV_LABELS[route.tab] ?? route.tab}`;

  const content = (() => {
    if (status === "loading") {
      return (
        <section className="loading-page" aria-busy="true">
          <progress
            className="loading-spinner"
            aria-label="Loading your collection"
          ></progress>
          <p className="loading-note" role="status">
            Loading your collection...
          </p>
        </section>
      );
    }
    if (status === "error")
      return (
        <ServerError onRetry={() => void retryAuth()} message={bootError} />
      );
    if (!user) return <AuthRequired onRetry={() => void retryAuth()} />;
    if (!isRouteValid(route))
      return (
        <NotFound
          onHome={() => go("profile")}
          onBack={() => globalThis.history?.back?.()}
        />
      );
    if (!canView(route.tab, user))
      return (
        <Forbidden
          onHome={() => go("profile")}
          onBack={() => globalThis.history?.back?.()}
        />
      );

    switch (route.tab) {
      case "profile":
        return <ProfilePage user={user} onNavigate={go} />;
      case "gallery":
        return <GalleryPage />;
      case "shop":
        return <MarketPage context={context} />;
      case "incubation":
        return <HatcheryPage context={context} />;
      case "pokedex":
        return <PokedexPage />;
      case "mypokemon":
        return <MyPokemonPage context={context} />;
      case "quests":
        return <QuestsPage />;
      case "referrals":
        return <ReferralsPage context={context} />;
      case "achievements":
        return <AchievementsPage />;
      case "leaderboard":
        return <LeaderboardPage context={context} />;
      case "upload":
        return <UploadPage context={context} />;
      case "staff":
        return <StaffPage />;
      case "trading":
        return <TradingPage context={context} />;
      case "pass":
        return <PassPage context={context} />;
      default:
        return (
          <NotFound
            onHome={() => go("profile")}
            onBack={() => globalThis.history?.back?.()}
          />
        );
    }
  })();

  return (
    <>
      <svg
        className="svg-sprite"
        aria-hidden="true"
        focusable="false"
        xmlns="http://www.w3.org/2000/svg"
      >
        <symbol id="i-menu" viewBox="0 0 24 24">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </symbol>
        <symbol id="i-home" viewBox="0 0 24 24">
          <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
        </symbol>
        <symbol id="i-egg" viewBox="0 0 24 24">
          <path d="M12 3c4 0 7 5 7 10a7 7 0 0 1-14 0c0-5 3-10 7-10z" />
        </symbol>
        <symbol id="i-store" viewBox="0 0 24 24">
          <path d="M4 9h16v11H4zM3 9l2-5h14l2 5M9 20v-6h6v6" />
        </symbol>
        <symbol id="i-list" viewBox="0 0 24 24">
          <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
        </symbol>
        <symbol id="i-refresh" viewBox="0 0 24 24">
          <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
        </symbol>
        <symbol id="i-external" viewBox="0 0 24 24">
          <path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" />
        </symbol>
        <symbol id="i-shield" viewBox="0 0 24 24">
          <path d="M12 3l8 3v6c0 5-3.4 8.4-8 9-4.6-.6-8-4-8-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </symbol>
        <symbol id="i-alert" viewBox="0 0 24 24">
          <path d="M12 3 2 20h20L12 3z" />
          <path d="M12 9v5M12 17h.01" />
        </symbol>
        <symbol id="i-lock" viewBox="0 0 24 24">
          <rect x="4" y="10" width="16" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </symbol>
        <symbol id="i-close" viewBox="0 0 24 24">
          <path d="M6 6l12 12M18 6L6 18" />
        </symbol>
        <symbol id="i-moon" viewBox="0 0 24 24">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        </symbol>
        <symbol id="i-sun" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </symbol>
        <symbol id="i-grid" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </symbol>
        <symbol id="i-swap" viewBox="0 0 24 24">
          <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
        </symbol>
        <symbol id="i-trophy" viewBox="0 0 24 24">
          <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8" />
        </symbol>
        <symbol id="i-award" viewBox="0 0 24 24">
          <circle cx="12" cy="9" r="5" />
          <path d="M8.5 13.5 7 21l5-2.5L17 21l-1.5-7.5" />
        </symbol>
        <symbol id="i-star" viewBox="0 0 24 24">
          <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
        </symbol>
        <symbol id="i-users" viewBox="0 0 24 24">
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.5M18 20a5 5 0 0 0-2-4" />
        </symbol>
        <symbol id="i-box" viewBox="0 0 24 24">
          <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
          <path d="M4 8l8 4 8-4M12 12v8" />
        </symbol>
        <symbol id="i-book" viewBox="0 0 24 24">
          <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
          <path d="M4 19a2 2 0 0 1 2-2h13" />
        </symbol>
        <symbol id="i-upload" viewBox="0 0 24 24">
          <path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" />
        </symbol>
      </svg>

      <div id="app" className="app-shell">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <header className="app-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <span className="brand-name">SEAL YOUR WAIFU</span>
          </div>
          <button
            type="button"
            id="theme-toggle"
            className="icon-button"
            aria-label={
              theme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            aria-pressed={theme === "dark"}
            onClick={onThemeToggle}
          >
            <svg className="theme-icon-moon" aria-hidden="true">
              <use href="#i-moon"></use>
            </svg>
            <svg className="theme-icon-sun" aria-hidden="true">
              <use href="#i-sun"></use>
            </svg>
          </button>
        </header>

        <main
          id="main-content"
          className="app-scroller"
          tabIndex={-1}
          ref={scrollerRef}
        >
          <div id="page-root">{content}</div>
        </main>

        <nav id="bottom-nav" className="bottom-nav" aria-label="Primary">
          <button
            type="button"
            className="nav-item"
            data-tab="profile"
            aria-current={route.tab === "profile" ? "page" : undefined}
            onClick={() => go("profile")}
          >
            <svg aria-hidden="true">
              <use href="#i-home"></use>
            </svg>
            <span>Home</span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="gallery"
            aria-current={route.tab === "gallery" ? "page" : undefined}
            onClick={() => go("gallery")}
          >
            <svg aria-hidden="true">
              <use href="#i-grid"></use>
            </svg>
            <span>Gallery</span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="incubation"
            aria-current={route.tab === "incubation" ? "page" : undefined}
            onClick={() => go("incubation")}
          >
            <svg aria-hidden="true">
              <use href="#i-egg"></use>
            </svg>
            <span>Incubation</span>
          </button>
          <button
            type="button"
            className="nav-item"
            data-tab="shop"
            aria-current={route.tab === "shop" ? "page" : undefined}
            onClick={() => go("shop")}
          >
            <svg aria-hidden="true">
              <use href="#i-store"></use>
            </svg>
            <span>Market</span>
          </button>
          <button
            type="button"
            className={`nav-item${!onPrimary ? " nav-item--current" : ""}`}
            data-action="open-menu"
            aria-controls="nav-drawer"
            aria-expanded={drawerOpen}
            aria-label={menuLabel}
            onClick={() => setDrawerOpen(true)}
          >
            <svg aria-hidden="true">
              <use href="#i-menu"></use>
            </svg>
            <span>Menu</span>
          </button>
        </nav>
      </div>

      <dialog
        id="nav-drawer"
        className="Drawer"
        {...closedByAny}
        aria-labelledby="drawer-title"
        ref={drawerRef}
        onClose={() => setDrawerOpen(false)}
        onCancel={() => setDrawerOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawerOpen(false);
        }}
      >
        <div className="Drawer-sheet">
          <header className="drawer-head">
            <div>
              <p className="drawer-kicker">SEAL YOUR WAIFU</p>
              <h2 id="drawer-title">All sections</h2>
            </div>
            <button
              type="button"
              id="drawer-close"
              className="icon-button"
              aria-label="Close menu"
              autoFocus
              onClick={() => setDrawerOpen(false)}
            >
              <svg aria-hidden="true">
                <use href="#i-close"></use>
              </svg>
            </button>
          </header>
          <nav
            id="drawer-links"
            className="drawer-links"
            aria-label="All sections"
          >
            <BouncyAccordion
              defaultValue={
                DRAWER_GROUPS.find((g) =>
                  g.items.some((item) => item[0] === route.tab),
                )?.label ??
                DRAWER_GROUPS[0]?.label ??
                null
              }
              collapsible
              className="drawer-accordion"
              items={DRAWER_GROUPS.flatMap((group) => {
                const items = group.items.filter(
                  ([tab]) => !user || canView(tab as string, user),
                );
                if (!items.length) return [];
                return [
                  {
                    id: group.label,
                    title: group.label,
                    description: (
                      <ul className="drawer-group-links">
                        {items.map(([tab, label, hint, icon]) => (
                          <li key={tab}>
                            <button
                              type="button"
                              className="drawer-link"
                              data-tab={tab}
                              aria-current={
                                route.tab === tab ? "page" : undefined
                              }
                              onClick={() => {
                                go(tab as string);
                                setDrawerOpen(false);
                              }}
                            >
                              <span
                                className="drawer-link-icon"
                                aria-hidden="true"
                              >
                                <svg>
                                  <use href={`#${icon}`}></use>
                                </svg>
                              </span>
                              <span className="drawer-link-text">
                                <span className="drawer-link-label">
                                  {label}
                                </span>
                                <span className="drawer-link-hint">{hint}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ),
                  },
                ];
              })}
            />
          </nav>
        </div>
      </dialog>

      <dialog
        id="confirm-dialog"
        {...closedByAny}
        aria-labelledby="confirm-title"
      >
        <form method="dialog">
          <h2 id="confirm-title">Confirm</h2>
          <p id="confirm-message"></p>
          <div className="dialog-actions">
            <button type="submit" id="confirm-cancel" value="cancel" autoFocus>
              Cancel
            </button>
            <button type="submit" id="confirm-ok" value="confirm">
              Confirm
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        id="character-preview"
        {...closedByAny}
        aria-labelledby="preview-title"
      >
        <form method="dialog" className="preview">
          <img
            className="preview-image"
            data-preview-image
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            fetchPriority="low"
          />
          <div className="preview-body">
            <p className="preview-kicker" data-preview-id></p>
            <h2 id="preview-title" data-preview-name></h2>
            <p className="preview-meta">
              <span className="preview-stock" data-preview-stock></span>
            </p>
            <p className="preview-price" data-preview-price></p>
            <div className="dialog-actions">
              <button
                type="submit"
                value="cancel"
                data-preview-cancel
                autoFocus
              >
                Close
              </button>
              <button
                type="submit"
                value="action"
                id="preview-action"
                data-preview-action
                hidden
              >
                Buy
              </button>
            </div>
          </div>
        </form>
      </dialog>

      <dialog
        id="pokemon-detail"
        {...closedByAny}
        aria-labelledby="pokemon-detail-title"
      >
        <div className="poke-detail" data-poke-detail></div>
      </dialog>

      <section
        id="toast-region"
        role="region"
        aria-label="Notifications"
      ></section>
      <div
        id="announcer"
        className="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      ></div>
    </>
  );
}
