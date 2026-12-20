import { useEffect, useRef, useState, type MouseEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Activity, CalendarDays, Folder, LogOut, MessageCircle, NotebookPen, Settings, ShieldCheck } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { Family } from "../api/family";
import { RealAvatar } from "../features/chats/sidebar/RealAvatar";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useStrings } from "../i18n/LanguageContext";
import "../styles/app-nav-profile.css";

export interface NavTabsVisibility {
  chats?: boolean;
  feed?: boolean;
  notes?: boolean;
  storage?: boolean;
  plans?: boolean;
  settings?: boolean;
}

export default function AppNav({
  unreadTotalOverride,
  navTabsOverride,
}: {
  unreadTotalOverride?: number;
  navTabsOverride?: NavTabsVisibility;
}) {
  const { accessToken, authRequest, currentUser, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const [navTabs, setNavTabs] = useState<NavTabsVisibility>(() => ({
    chats: true,
    feed: true,
    notes: true,
    storage: true,
    plans: true,
    settings: true,
    ...navTabsOverride,
  }));
  const canViewAdmin = currentUser?.role === "owner" || Boolean(currentUser?.permissions?.length);
  const prefersReducedMotion = useReducedMotion();
  const enableViewTransitions = !prefersReducedMotion;

  const match = typeof window !== "undefined" ? window.location.pathname.match(/^\/s\/([a-zA-Z0-9_-]+)/) : null;
  const prefix = match ? `/s/${match[1]}` : "";

  useEffect(() => {
    if (navTabsOverride) {
      setNavTabs(navTabsOverride);
      return;
    }
    if (!currentUser) {
      return;
    }
    let cancelled = false;
    authRequest<Family>("/api/family")
      .then((fam) => {
        if (!cancelled && fam?.navTabs) {
          setNavTabs({
            chats: fam.navTabs.chats ?? true,
            storage: fam.navTabs.storage ?? true,
            plans: fam.navTabs.plans ?? true,
            settings: fam.navTabs.settings ?? true,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authRequest, currentUser, navTabsOverride]);

  useEffect(() => {
    if (typeof unreadTotalOverride === "number") {
      setUnreadTotal(unreadTotalOverride);
      return;
    }
    if (!currentUser) {
      setUnreadTotal(0);
      return;
    }
    let cancelled = false;
    authRequest<Array<{ unreadCount: number }>>("/api/chats")
      .then((chats) => {
        if (!cancelled) {
          setUnreadTotal(chats.reduce((total, chat) => total + chat.unreadCount, 0));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authRequest, currentUser, unreadTotalOverride]);

  const strings = useStrings();

  const showChats = navTabs.chats !== false;
  const showFeed = navTabs.feed !== false;
  const showNotes = navTabs.notes !== false;
  const showStorage = navTabs.storage !== false;
  const showPlans = navTabs.plans !== false;
  const isSettingsActive = location.pathname.includes("/app/settings");

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        profileButtonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);
  // React Router still creates a navigation event when a link points to the
  // current location.  Replaying that event can restart route layout work on
  // fixed-height pages, so an already-selected tab is intentionally inert.
  const preventActiveTabNavigation = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.currentTarget.getAttribute("aria-current") === "page") {
      event.preventDefault();
    }
  };

  return (
    <nav className="app-nav app-nav--active-variant-a" aria-label={strings.nav.ariaLabel}>
      <div className="app-nav-links">
        {showChats && (
          <NavLink to={`${prefix}/app/chats`} title={strings.nav.chats} aria-label={strings.nav.chats} onClick={preventActiveTabNavigation}>
            <MessageCircle aria-hidden={true} />
            <span>{strings.nav.chats}</span>
            {unreadTotal > 0 && (
              <small className="nav-badge" aria-label={strings.nav.unreadMessages(unreadTotal)}>
                {unreadTotal > 99 ? "99+" : unreadTotal}
              </small>
            )}
          </NavLink>
        )}
        {showFeed && (
          <NavLink to={`${prefix}/app/feed`} title={strings.nav.feed} aria-label={strings.nav.feed} onClick={preventActiveTabNavigation}>
            <Activity aria-hidden={true} />
            <span>{strings.nav.feed}</span>
          </NavLink>
        )}
        {showNotes && (
          <NavLink to={`${prefix}/app/notes`} title={strings.nav.notes} aria-label={strings.nav.notes} onClick={preventActiveTabNavigation}>
            <NotebookPen aria-hidden={true} />
            <span>{strings.nav.notes}</span>
          </NavLink>
        )}
        <NavLink to={`${prefix}/app/ledge9`} title={strings.nav.ledge9} aria-label={strings.nav.ledge9} onClick={preventActiveTabNavigation}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden={true}>
            <path d="M5 4v13a3 3 0 0 0 3 3h4" />
            <circle cx="16.5" cy="9.5" r="3.5" />
            <path d="M20 9.5V16a4 4 0 0 1-4 4h-1" />
          </svg>
          <span>{strings.nav.ledge9}</span>
        </NavLink>
        {showStorage && (
          <NavLink to={`${prefix}/app/files`} title={strings.nav.storage} aria-label={strings.nav.storage} onClick={preventActiveTabNavigation}>
            <Folder aria-hidden={true} />
            <span>{strings.nav.storage}</span>
          </NavLink>
        )}
        {showPlans && (
          <NavLink to={`${prefix}/app/plans`} title={strings.nav.plans} aria-label={strings.nav.plans} onClick={preventActiveTabNavigation}>
            <CalendarDays aria-hidden={true} />
            <span>{strings.nav.plans}</span>
          </NavLink>
        )}
        {canViewAdmin && (
          <NavLink
            to={`${prefix}/app/admin`}
            title={strings.nav.admin}
            aria-label={strings.nav.admin}
            onClick={preventActiveTabNavigation}
            className={({ isActive }) =>
              isActive || (typeof window !== "undefined" && window.location.pathname.includes("/app/admin"))
                ? "active"
                : ""
            }
          >
            <ShieldCheck aria-hidden={true} />
            <span>{strings.nav.admin}</span>
          </NavLink>
        )}

      </div>
      <div className="app-nav-profile" ref={profileRef}>
        <button
          ref={profileButtonRef}
          className={`app-nav-profile-btn${isSettingsActive ? " active" : ""}`}
          type="button"
          aria-label={strings.nav.profileMenu}
          title={strings.nav.profileMenu}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <RealAvatar
            accessToken={accessToken ?? null}
            className="app-nav-profile-avatar"
            entityId={currentUser?.id ?? "me"}
            file={currentUser?.profilePhoto}
            fallbackKind="direct"
            label={currentUser?.displayName || currentUser?.username || strings.nav.profileMenu}
            mode={currentUser?.avatarMode}
            symbolId={currentUser?.avatarSymbolId}
            colorId={currentUser?.avatarColorId}
          />
        </button>
        {menuOpen && (
          <div className="app-nav-profile-menu" role="menu" aria-label={strings.nav.profileMenu}>
            <button
              type="button"
              role="menuitem"
              className="app-nav-profile-menu-item"
              onClick={() => {
                setMenuOpen(false);
                navigate(`${prefix}/app/settings`);
              }}
            >
              <Settings aria-hidden={true} size={16} />
              <span>{strings.nav.settings}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="app-nav-profile-menu-item app-nav-profile-menu-item--danger"
              onClick={() => {
                setMenuOpen(false);
                logout();
              }}
            >
              <LogOut aria-hidden={true} size={16} />
              <span>{strings.nav.logOut}</span>
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

