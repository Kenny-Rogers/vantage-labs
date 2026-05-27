import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import FEATURES, { FEATURE_BY_ROUTE } from '../data/features';
import ApertureMark from './ApertureMark';

const GITHUB_URL = 'https://github.com/Kenny-Rogers/vantage-labs';
const LIVE_COUNT = FEATURES.filter((f) => f.live).length;

// The persistent workspace shell: top bar + sidebar + status bar wrap every
// route. Only the main pane (<Outlet/>) changes as you switch features.
function WorkspaceLayout() {
  const { pathname } = useLocation();
  const isAbout = pathname === '/about';
  const activeFeature = FEATURE_BY_ROUTE[pathname];
  const [collapsed, setCollapsed] = useState(false);

  // ⌘/ (or Ctrl+/) jumps focus to the active sidebar entry — a quick way to
  // arrow between tools from the keyboard.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        document.querySelector('.ws-feat[data-active="1"]')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  let statusTool = 'view: about';
  let statusState = 'ok';
  if (!isAbout && activeFeature) {
    statusTool = `tool: ${activeFeature.name.toLowerCase()}`;
    statusState = activeFeature.live ? 'ok' : 'in development';
  }

  return (
    <div className="ws" data-collapsed={collapsed ? 'true' : 'false'}>
      {/* ── Top bar ───────────────────────────────── */}
      <div className="ws-topbar">
        <Link className="ws-brand" to="/">
          <ApertureMark className="ws-logo" />
          <span className="ws-wordmark">
            Vantage<span className="ws-brand-accent">Labs</span>
          </span>
        </Link>
        <span className="ws-divider" />
        <div className="ws-top-tabs">
          <Link to="/" className="ws-tab" data-active={!isAbout ? '1' : '0'}>
            Workspace
          </Link>
          <Link to="/about" className="ws-tab" data-active={isAbout ? '1' : '0'}>
            About
          </Link>
        </div>
        <span className="ws-spacer" />
        <div className="ws-top-meta">
          <span className="mono ws-locally">
            <span className="ws-pip" aria-hidden="true" />
            runs locally · 0 bytes uploaded
          </span>
          <span className="ws-divider" />
          <span className="ws-kbd">⌘ /</span>
        </div>
      </div>

      {/* ── Sidebar ───────────────────────────────── */}
      <aside className="ws-sidebar">
        <div className="ws-side-section ws-side-head">
          <h4>Tools</h4>
          <button
            type="button"
            className="ws-side-collapse"
            aria-label={collapsed ? 'Show tools' : 'Hide tools'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d={collapsed ? 'M6 3l5 5-5 5' : 'M10 3 5 8l5 5'}
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <ul className="ws-side-list">
          {FEATURES.map((f) => (
            <li key={f.id}>
              <Link
                to={f.route}
                className="ws-feat"
                data-active={!isAbout && pathname === f.route ? '1' : '0'}
                data-live={f.live ? '1' : '0'}
                data-soon={f.live ? '0' : '1'}
              >
                <span className="ws-dot" />
                <span className="ws-feat-text">
                  <span className="ws-feat-name">{f.name}</span>
                  <span className="ws-feat-sub">{f.kind}</span>
                </span>
                <span className="ws-badge">{f.live ? 'live' : 'soon'}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="ws-side-section">
          <h4>Workspace</h4>
        </div>
        <ul className="ws-side-list">
          <li>
            <Link to="/about" className="ws-feat" data-active={isAbout ? '1' : '0'}>
              <span className="ws-dot ws-dot-muted" />
              <span className="ws-feat-text">
                <span className="ws-feat-name">About</span>
                <span className="ws-feat-sub">Notes from the lab</span>
              </span>
              <span />
            </Link>
          </li>
        </ul>

        <div className="ws-side-foot">
          {LIVE_COUNT} / {FEATURES.length} tools live · v0.4
          <br />
          MIT · in-browser
          <br />
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
            GitHub ↗
          </a>
        </div>
      </aside>

      {/* ── Main pane ─────────────────────────────── */}
      <main className="ws-main">
        <Outlet />
      </main>

      {/* ── Status bar ────────────────────────────── */}
      <div className="ws-statbar">
        <span>
          <span className="ws-statbar-pip" />
          ready
        </span>
        <span className="ws-sep">·</span>
        <span>{statusTool}</span>
        <span className="ws-sep">·</span>
        <span>{statusState}</span>
        <span className="ws-spacer" />
        <span>render · canvas2d</span>
        <span className="ws-sep">·</span>
        <span>{new Date().toLocaleDateString('en-CA')}</span>
      </div>
    </div>
  );
}

export default WorkspaceLayout;
