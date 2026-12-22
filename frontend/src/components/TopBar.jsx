import {
  ChevronDownIcon,
  ChevronsRightIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  TrashIcon,
  UserIcon,
} from './Icons.jsx';

export default function TopBar({
  isSidebarOpen,
  onExpandSidebar,
  activeDoc,
  healthStatus,
  hasWorkspace,
  onClearWorkspace,
  authUser,
  onOpenAuth,
  onLogout,
  theme,
  onToggleTheme,
}) {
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
          <span>{activeDoc ? activeDoc.filename : 'No document selected'}</span>
          <ChevronDownIcon />
        </button>

        <span className="status-pill" title="Backend API status">
          {/* <span className={`status-dot ${healthStatus}`} />
          <span>
            {healthStatus === 'online'
              ? 'API Ready'
              : healthStatus === 'offline'
                ? 'API Offline'
                : 'Connecting...'}
          </span> */}
        </span>
      </div>

      <div className="topbar-right">
        {hasWorkspace && (
          <button
            type="button"
            className="clear-workspace-btn"
            onClick={onClearWorkspace}
            title="Delete workspace and clear all uploaded documents"
          >
            <TrashIcon size={13} />
            <span>Clear Workspace</span>
          </button>
        )}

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

        <div className="user-pill" aria-label="Account">
          <span className="user-avatar-placeholder">
            <UserIcon />
          </span>
          <span>{authUser ? authUser.name : 'Guest'}</span>
        </div>

        {authUser ? (
          <button
            type="button"
            className="auth-action-btn"
            onClick={onLogout}
            title="Log out"
          >
            <LogOutIcon />
            <span>Log out</span>
          </button>
        ) : (
          <button
            type="button"
            className="auth-action-btn"
            onClick={() => onOpenAuth('login')}
          >
            <span>Sign in</span>
          </button>
        )}
      </div>
    </header>
  );
}
