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
  const isProfileSectionActive = ["/app/settings", "/app/feed", "/app/notes", "/app/admin"].some((path) => location.pathname.includes(path));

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
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden={true}>
            <path fillRule="evenodd" clipRule="evenodd" d="M 16.318 2.000 C 16.557 1.978, 16.819 1.984, 17.060 2.000 C 17.301 2.016, 17.534 2.049, 17.762 2.097 C 17.989 2.146, 18.211 2.207, 18.423 2.292 C 18.635 2.377, 18.837 2.486, 19.034 2.607 C 19.231 2.728, 19.426 2.863, 19.607 3.016 C 19.787 3.169, 19.965 3.346, 20.118 3.527 C 20.271 3.708, 20.404 3.903, 20.526 4.100 C 20.648 4.297, 20.756 4.499, 20.848 4.708 C 20.939 4.918, 21.016 5.133, 21.075 5.356 C 21.135 5.579, 21.177 5.808, 21.204 6.044 C 21.231 6.281, 21.237 6.530, 21.237 6.773 C 21.237 7.016, 21.225 7.263, 21.204 7.501 C 21.183 7.740, 21.147 7.972, 21.109 8.204 C 21.071 8.435, 21.015 8.659, 20.977 8.891 C 20.939 9.122, 20.907 9.356, 20.880 9.592 C 20.853 9.828, 20.826 10.065, 20.815 10.307 C 20.804 10.550, 20.810 10.804, 20.815 11.049 C 20.820 11.294, 20.824 11.540, 20.845 11.779 C 20.867 12.017, 20.911 12.246, 20.944 12.479 C 20.977 12.713, 20.999 12.951, 21.042 13.181 C 21.086 13.410, 21.152 13.630, 21.206 13.855 C 21.260 14.080, 21.312 14.305, 21.367 14.530 C 21.421 14.755, 21.473 14.981, 21.533 15.203 C 21.592 15.426, 21.672 15.640, 21.726 15.865 C 21.779 16.090, 21.821 16.320, 21.854 16.554 C 21.886 16.788, 21.910 17.027, 21.919 17.269 C 21.927 17.511, 21.930 17.768, 21.905 18.005 C 21.880 18.242, 21.830 18.468, 21.769 18.691 C 21.709 18.913, 21.638 19.131, 21.543 19.339 C 21.449 19.547, 21.336 19.748, 21.203 19.940 C 21.070 20.132, 20.914 20.321, 20.747 20.493 C 20.581 20.665, 20.393 20.831, 20.204 20.972 C 20.015 21.112, 19.814 21.226, 19.613 21.335 C 19.411 21.445, 19.206 21.548, 18.993 21.631 C 18.781 21.715, 18.561 21.782, 18.337 21.838 C 18.113 21.894, 17.885 21.941, 17.649 21.968 C 17.413 21.995, 17.161 22.005, 16.920 22.000 C 16.680 21.995, 16.438 21.970, 16.205 21.935 C 15.972 21.900, 15.745 21.852, 15.524 21.790 C 15.302 21.728, 15.085 21.654, 14.875 21.564 C 14.665 21.475, 14.463 21.366, 14.262 21.253 C 14.062 21.139, 13.866 21.016, 13.674 20.882 C 13.482 20.748, 13.296 20.601, 13.111 20.449 C 12.927 20.297, 12.747 20.134, 12.568 19.970 C 12.388 19.807, 12.217 19.623, 12.034 19.469 C 11.850 19.315, 11.661 19.175, 11.467 19.045 C 11.274 18.915, 11.073 18.803, 10.873 18.689 C 10.673 18.575, 10.471 18.466, 10.266 18.363 C 10.061 18.260, 9.854 18.164, 9.645 18.072 C 9.436 17.980, 9.225 17.893, 9.011 17.811 C 8.797 17.730, 8.579 17.660, 8.363 17.584 C 8.147 17.508, 7.931 17.433, 7.715 17.357 C 7.499 17.281, 7.284 17.205, 7.068 17.129 C 6.852 17.053, 6.635 16.981, 6.420 16.902 C 6.206 16.823, 5.992 16.742, 5.780 16.656 C 5.569 16.570, 5.358 16.482, 5.151 16.384 C 4.944 16.286, 4.739 16.184, 4.541 16.066 C 4.342 15.949, 4.147 15.824, 3.959 15.679 C 3.771 15.535, 3.586 15.371, 3.415 15.201 C 3.245 15.031, 3.081 14.845, 2.937 14.657 C 2.792 14.470, 2.659 14.278, 2.549 14.076 C 2.439 13.874, 2.348 13.665, 2.275 13.447 C 2.203 13.230, 2.145 13.007, 2.112 12.773 C 2.080 12.539, 2.070 12.283, 2.081 12.044 C 2.091 11.805, 2.122 11.567, 2.177 11.342 C 2.231 11.117, 2.318 10.906, 2.408 10.696 C 2.498 10.486, 2.598 10.280, 2.717 10.082 C 2.837 9.884, 2.974 9.694, 3.126 9.510 C 3.278 9.325, 3.452 9.141, 3.628 8.976 C 3.804 8.811, 3.992 8.660, 4.182 8.520 C 4.371 8.380, 4.564 8.249, 4.764 8.136 C 4.964 8.022, 5.175 7.935, 5.383 7.840 C 5.591 7.745, 5.802 7.657, 6.012 7.566 C 6.221 7.474, 6.432 7.387, 6.640 7.293 C 6.849 7.198, 7.056 7.101, 7.261 6.999 C 7.466 6.897, 7.668 6.789, 7.871 6.681 C 8.073 6.573, 8.276 6.465, 8.476 6.351 C 8.676 6.236, 8.872 6.113, 9.070 5.994 C 9.268 5.875, 9.468 5.760, 9.663 5.636 C 9.859 5.511, 10.051 5.378, 10.245 5.248 C 10.439 5.119, 10.634 4.994, 10.825 4.858 C 11.016 4.722, 11.201 4.570, 11.392 4.434 C 11.582 4.298, 11.779 4.176, 11.971 4.042 C 12.163 3.908, 12.351 3.765, 12.543 3.632 C 12.735 3.499, 12.929 3.371, 13.125 3.245 C 13.320 3.120, 13.513 2.990, 13.715 2.880 C 13.917 2.770, 14.126 2.678, 14.335 2.586 C 14.544 2.494, 14.754 2.403, 14.970 2.327 C 15.186 2.251, 15.405 2.184, 15.630 2.130 C 15.855 2.075, 16.080 2.022, 16.318 2.000 Z M 14.403 8.299 C 14.249 8.307, 14.097 8.352, 13.952 8.395 C 13.806 8.438, 13.669 8.503, 13.528 8.557 C 13.387 8.611, 13.246 8.666, 13.105 8.720 C 12.964 8.774, 12.819 8.821, 12.681 8.883 C 12.543 8.945, 12.412 9.022, 12.277 9.092 C 12.143 9.162, 12.009 9.234, 11.874 9.303 C 11.739 9.373, 11.602 9.437, 11.469 9.510 C 11.336 9.584, 11.205 9.664, 11.075 9.744 C 10.944 9.823, 10.813 9.903, 10.685 9.987 C 10.556 10.071, 10.428 10.156, 10.302 10.247 C 10.176 10.339, 10.053 10.436, 9.929 10.534 C 9.806 10.631, 9.683 10.729, 9.563 10.833 C 9.442 10.937, 9.317 11.043, 9.206 11.157 C 9.096 11.272, 8.994 11.397, 8.900 11.521 C 8.806 11.646, 8.709 11.770, 8.640 11.905 C 8.571 12.039, 8.502 12.183, 8.485 12.331 C 8.469 12.479, 8.497 12.648, 8.540 12.793 C 8.584 12.937, 8.659 13.071, 8.748 13.197 C 8.837 13.324, 8.958 13.444, 9.073 13.553 C 9.188 13.663, 9.317 13.755, 9.439 13.855 C 9.561 13.956, 9.680 14.064, 9.805 14.156 C 9.930 14.248, 10.062 14.325, 10.191 14.410 C 10.319 14.495, 10.446 14.584, 10.576 14.665 C 10.706 14.746, 10.839 14.820, 10.971 14.897 C 11.102 14.975, 11.232 15.056, 11.365 15.130 C 11.498 15.204, 11.632 15.275, 11.768 15.342 C 11.904 15.408, 12.043 15.468, 12.182 15.528 C 12.321 15.587, 12.461 15.643, 12.602 15.699 C 12.742 15.754, 12.882 15.812, 13.025 15.861 C 13.169 15.910, 13.316 15.950, 13.461 15.994 C 13.607 16.037, 13.751 16.084, 13.899 16.122 C 14.047 16.159, 14.197 16.193, 14.349 16.221 C 14.501 16.248, 14.654 16.275, 14.813 16.285 C 14.972 16.296, 15.146 16.301, 15.304 16.286 C 15.461 16.271, 15.612 16.241, 15.757 16.195 C 15.902 16.150, 16.048 16.101, 16.171 16.011 C 16.295 15.921, 16.415 15.784, 16.496 15.654 C 16.577 15.524, 16.616 15.377, 16.659 15.231 C 16.703 15.085, 16.729 14.933, 16.756 14.781 C 16.783 14.628, 16.810 14.476, 16.821 14.317 C 16.832 14.157, 16.822 13.989, 16.821 13.826 C 16.821 13.662, 16.832 13.494, 16.821 13.335 C 16.810 13.176, 16.771 13.029, 16.755 12.872 C 16.739 12.715, 16.739 12.551, 16.723 12.394 C 16.708 12.237, 16.688 12.081, 16.661 11.929 C 16.634 11.777, 16.592 11.630, 16.560 11.480 C 16.527 11.330, 16.504 11.176, 16.466 11.028 C 16.428 10.880, 16.378 10.737, 16.334 10.592 C 16.289 10.447, 16.248 10.300, 16.199 10.157 C 16.149 10.014, 16.098 9.872, 16.035 9.734 C 15.973 9.597, 15.897 9.464, 15.823 9.331 C 15.748 9.199, 15.681 9.063, 15.588 8.938 C 15.496 8.812, 15.387 8.678, 15.268 8.579 C 15.149 8.481, 15.018 8.394, 14.873 8.347 C 14.729 8.300, 14.556 8.291, 14.403 8.299 Z" />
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
          className={`app-nav-profile-btn${isProfileSectionActive ? " active" : ""}`}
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
            <NavLink
              to={`${prefix}/app/feed`}
              role="menuitem"
              className="app-nav-profile-menu-item app-nav-profile-menu-item--mobile"
              onClick={() => setMenuOpen(false)}
            >
              <Activity aria-hidden={true} size={16} />
              <span>{strings.nav.feed}</span>
            </NavLink>
            <NavLink
              to={`${prefix}/app/notes`}
              role="menuitem"
              className="app-nav-profile-menu-item app-nav-profile-menu-item--mobile"
              onClick={() => setMenuOpen(false)}
            >
              <NotebookPen aria-hidden={true} size={16} />
              <span>{strings.nav.notes}</span>
            </NavLink>
            {canViewAdmin && (
              <NavLink
                to={`${prefix}/app/admin`}
                role="menuitem"
                className="app-nav-profile-menu-item app-nav-profile-menu-item--mobile"
                onClick={() => setMenuOpen(false)}
              >
                <ShieldCheck aria-hidden={true} size={16} />
                <span>{strings.nav.admin}</span>
              </NavLink>
            )}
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

