import {
  BellIcon,
  ChevronDownIcon,
  ChevronsRightIcon,
  MoonIcon,
  MoreVerticalIcon,
  SunIcon,
  UserIcon,
} from './Icons.jsx';

export default function TopBar({ isSidebarOpen, onExpandSidebar, theme, onToggleTheme }) {
  const isDark = theme === 'dark';

  return (
    <header className="topbar">
      <div className="topbar-left">
        {!isSidebarOpen && (
          <button
            type="button"
            className="icon-square-btn"
            onClick={onExpandSidebar}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronsRightIcon />
          </button>
        )}

        <button type="button" className="doc-selector-btn" aria-label="Document selector">
          <span>No document selected</span>
          <ChevronDownIcon />
        </button>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>

        <button
          type="button"
          className="icon-square-btn"
          aria-label="Notifications"
          title="Notifications"
        >
          <BellIcon />
        </button>

        <button type="button" className="user-pill" aria-label="Account">
          <span className="user-avatar-placeholder">
            <UserIcon />
          </span>
          <span>Account</span>
          <MoreVerticalIcon />
        </button>
      </div>
    </header>
  );
}
