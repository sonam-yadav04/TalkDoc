import { useState } from 'react';
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  MoonIcon,
  SunIcon,
  TalkDocLogoIcon,
} from './Icons.jsx';

const USERS_STORAGE_KEY = 'talkdoc-users';

function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function hashPassword(password) {
  const bytes = new TextEncoder().encode(password);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function AuthPage({
  mode,
  onSwitchMode,
  onAuthSuccess,
  onContinueGuest,
  theme,
  onToggleTheme,
}) {
  const isSignup = mode === 'signup';
  const isDark = theme === 'dark';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleModeChange = (nextMode) => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    onSwitchMode(nextMode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (isSignup && trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (isSignup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const users = loadUsers();
      const passwordHash = await hashPassword(password);

      if (isSignup) {
        const exists = users.some((u) => u.email === trimmedEmail);
        if (exists) {
          setError('An account with this email already exists. Try signing in.');
          return;
        }

        const newUser = {
          id: crypto.randomUUID(),
          name: trimmedName,
          email: trimmedEmail,
          passwordHash,
          createdAt: new Date().toISOString(),
        };

        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify([...users, newUser]));
        onAuthSuccess({ id: newUser.id, name: newUser.name, email: newUser.email });
        return;
      }

      const matched = users.find(
        (u) => u.email === trimmedEmail && u.passwordHash === passwordHash
      );

      if (!matched) {
        setError('Invalid email or password.');
        return;
      }

      onAuthSuccess({ id: matched.id, name: matched.name, email: matched.email });
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="brand">
          <TalkDocLogoIcon size={26} />
          <span className="auth-brand-name">TalkDoc</span>
        </div>

        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-header">
            <h1>{isSignup ? 'Create your account' : 'Sign in to TalkDoc'}</h1>
            <p>
              {isSignup
                ? 'Set up a local profile to organize your PDF sessions.'
                : 'Access your private document workspace.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              className={`auth-tab${!isSignup ? ' active' : ''}`}
              onClick={() => handleModeChange('login')}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              className={`auth-tab${isSignup ? ' active' : ''}`}
              onClick={() => handleModeChange('signup')}
            >
              Sign up
            </button>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              <AlertCircleIcon size={15} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {isSignup && (
              <div className="auth-field">
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-password">Password</label>
              <div className="auth-input-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? 'At least 6 characters' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>

            {isSignup && (
              <div className="auth-field">
                <label htmlFor="auth-confirm">Confirm password</label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            )}

            <button type="submit" className="auth-submit-btn" disabled={isSubmitting}>
              {isSubmitting
                ? 'Please wait...'
                : isSignup
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>

          <div className="auth-divider">
            <span>or</span>
          </div>

          <button type="button" className="auth-guest-btn" onClick={onContinueGuest}>
            Continue as guest
          </button>

          <p className="auth-footer">
            {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => handleModeChange(isSignup ? 'login' : 'signup')}
            >
              {isSignup ? 'Log in' : 'Sign up'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
