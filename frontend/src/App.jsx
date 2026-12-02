
import { useState, useEffect } from "react";

const API_URL = "http://127.0.0.1:8001";

const DEPARTMENT_SPECIALISATIONS = {
  "Information Technology": [],
  "Computer Engineering": [
    "Computer Science and AI/ML",
    "Computer Science and Data Science",
    "Computer Science and Cyber Security",
    "Computer Science and Business Systems",
  ],
  Electronics: [
    "Electronics and Telecommunication",
    "Electronics and Computer Science",
  ],
  Instrumentation: [],
};

const ACADEMIC_YEARS = {
  "First Year": [1, 2],
  "Second Year": [3, 4],
  "Third Year": [5, 6],
  "Final Year": [7, 8],
};

function isDeadlinePassed(deadline) {
  if (!deadline) return false;
  const timestamp = new Date(deadline).getTime();
  return Number.isFinite(timestamp) && Date.now() > timestamp;
}

function formatDeadline(deadline) {
  if (!deadline) return "No deadline set";
  const date = new Date(deadline);
  return Number.isNaN(date.getTime()) ? "Deadline unavailable" : date.toLocaleString();
}

function normalizeSubmissionUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?([/\?#]|$)/i.test(raw)) return `http://${raw}`;
  if (/^[a-z0-9.-]+(:\d+)?([/\?#]|$)/i.test(raw)) return `https://${raw}`;
  return "";
}


function isGenericCompilerUrl(value) {
  const normalized = normalizeSubmissionUrl(value);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
    return (host === "onecompiler.com" || host.endsWith(".onecompiler.com")) &&
      ["", "/java", "/c", "/cpp", "/sqlite", "/python"].includes(path);
  } catch { return false; }
}

const DASHBOARD_BASE_STYLES = `
  .dashboard-content { max-width: 1240px !important; padding: 24px clamp(16px, 3vw, 34px) 44px !important; }
  .dashboard-header { margin-bottom: 22px !important; padding: 18px 22px !important; border-radius: 16px !important; }
  .dashboard-header h1 { font-size: clamp(22px, 2.5vw, 30px) !important; margin: 5px 0 !important; }
  .dashboard-header p { margin: 5px 0 0 !important; font-size: 13px !important; line-height: 1.5 !important; }
  .section-heading { margin: 16px 0 14px !important; gap: 12px !important; }
  .section-heading h2 { font-size: 19px !important; margin: 0 !important; }
  .lab-grid { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)) !important; gap: 12px !important; }
  .lab-card { padding: 16px !important; border-radius: 14px !important; }
  .lab-card h3 { font-size: 16px !important; margin: 9px 0 6px !important; }
  .lab-card p { font-size: 13px !important; line-height: 1.5 !important; margin: 6px 0 !important; }
  .lab-icon { width: 34px !important; height: 34px !important; min-width: 34px !important; font-size: 11px !important; }
  .technology-list { gap: 6px !important; margin: 9px 0 !important; }
  .technology-list span { font-size: 11px !important; padding: 4px 7px !important; }
  .launch-button, .main-button { min-height: 34px !important; padding: 8px 12px !important; font-size: 12px !important; border-radius: 8px !important; }
  .input-group { margin-bottom: 12px !important; }
  .input-group input, .input-group textarea, .input-group select { padding: 10px 11px !important; font-size: 13px !important; }
  .student-experiment-card { padding: 14px !important; }
  .student-experiment-detail { margin-top: 12px; padding: 14px; border: 1px solid rgba(148,163,184,.2); border-radius: 12px; background: rgba(15,23,42,.34); }
  .student-experiment-detail h4 { margin: 12px 0 5px; font-size: 13px; }
  .student-experiment-detail p { white-space: pre-wrap; overflow-wrap: anywhere; }
  .submission-code { margin: 8px 0 0; padding: 12px; max-height: 260px; overflow: auto; border-radius: 10px; background: #0b1220; border: 1px solid rgba(148,163,184,.18); color: #dbeafe; white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.55 Consolas, Monaco, monospace; }
  /* Sleek, compact dashboard system */
  .dashboard-content { max-width: 1320px !important; padding: 26px clamp(16px, 3vw, 40px) 48px !important; }
  .dashboard-header { display:flex; align-items:center; justify-content:space-between; gap:18px; background:linear-gradient(120deg, rgba(30,41,59,.92), rgba(15,23,42,.78)); border:1px solid rgba(148,163,184,.16); box-shadow:0 12px 32px rgba(0,0,0,.12); }
  .dashboard-header h1 { letter-spacing:-.035em; }
  .section-heading { align-items:center; }
  .lab-grid { display:grid !important; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)) !important; align-items:stretch; gap:14px !important; }
  .lab-card { min-width:0; min-height:0 !important; height:auto !important; padding:17px !important; border:1px solid rgba(148,163,184,.16) !important; border-radius:15px !important; box-shadow:0 8px 24px rgba(0,0,0,.10); transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease; }
  .lab-card:hover { transform:translateY(-2px); border-color:rgba(96,165,250,.34) !important; box-shadow:0 12px 28px rgba(0,0,0,.15); }
  .lab-card h3 { letter-spacing:-.02em; }
  .student-experiment-browser { display:grid; gap:14px; max-width:100%; }
  .experiment-picker-row { display:flex; align-items:center; justify-content:space-between; gap:18px; padding:17px 19px; border:1px solid rgba(148,163,184,.18); border-radius:15px; background:rgba(15,23,42,.52); }
  .experiment-picker-copy { display:grid; gap:4px; }
  .experiment-picker-copy strong { font-size:15px; }
  .experiment-picker-copy small { color:var(--muted,#94a3b8); font-size:12px; }
  .experiment-picker { width:min(100%,480px); min-width:260px; padding:12px 14px; border:1px solid rgba(148,163,184,.28); border-radius:10px; background:#111c30; color:inherit; font:inherit; font-size:13px; outline:none; }
  .experiment-picker:focus { border-color:#60a5fa; box-shadow:0 0 0 3px rgba(96,165,250,.13); }
  .experiment-empty-state { min-height:150px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:7px; border:1px dashed rgba(148,163,184,.28); border-radius:15px; color:var(--muted,#94a3b8); text-align:center; }
  .experiment-empty-state strong { color:inherit; font-size:14px; }
  .experiment-empty-icon { width:34px; height:34px; display:grid; place-items:center; border-radius:11px; background:rgba(96,165,250,.12); color:#93c5fd; font-size:22px; }
  .experiment-workspace-panel { padding:20px !important; margin:0 !important; border:1px solid rgba(96,165,250,.22) !important; border-radius:16px !important; background:rgba(15,23,42,.56) !important; }
  .experiment-panel-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; }
  .experiment-panel-heading h3 { margin:5px 0 3px; font-size:20px; letter-spacing:-.025em; }
  .experiment-panel-heading p { margin:0; font-size:12px; opacity:.7; }
  .experiment-close-button { border:1px solid rgba(148,163,184,.24); background:transparent; color:inherit; border-radius:9px; padding:7px 10px; cursor:pointer; font-size:12px; }
  .experiment-meta-strip { display:flex; flex-wrap:wrap; gap:8px; margin:15px 0; }
  .experiment-meta-strip span { padding:6px 9px; border-radius:8px; background:rgba(148,163,184,.09); font-size:11px; }
  .experiment-reading-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .experiment-reading-grid section { min-width:0; padding:13px 14px; border:1px solid rgba(148,163,184,.13); border-radius:11px; background:rgba(2,6,23,.18); }
  .experiment-reading-grid h4 { margin:0 0 7px; font-size:12px; letter-spacing:.04em; text-transform:uppercase; opacity:.75; }
  .experiment-reading-grid p { margin:0; white-space:pre-wrap; overflow-wrap:anywhere; font-size:13px; line-height:1.65; }
  .experiment-actions,.experiment-submit-row { display:flex; flex-wrap:wrap; gap:8px; margin:14px 0; }
  .experiment-actions a { display:inline-flex; align-items:center; text-decoration:none; }
  @media (max-width:760px) { .experiment-picker-row { align-items:stretch; flex-direction:column; } .experiment-picker { width:100%; min-width:0; } .experiment-reading-grid { grid-template-columns:1fr; } .dashboard-header { align-items:flex-start; flex-direction:column; } }
  @media (max-width: 640px) { .dashboard-content { padding: 16px 12px 32px !important; } .dashboard-header { padding: 15px !important; } .lab-grid { grid-template-columns: 1fr !important; } }
`;

const DASHBOARD_GLASS_STYLES = `
  /* ===== CloudLabX modern glass dashboard (visual layer only) ===== */
  .dashboard-page { --d-accent:#2dd4cf; --d-accent-2:#38a6f5; --d-danger:#fb7185; position:relative; isolation:isolate; min-height:100vh; }
  .dashboard-page.theme-dark {
    --d-ink:#e8fbfb; --d-muted:rgba(200,235,238,.68);
    --d-accent-ink:#7ee8e8;
    --d-glass:rgba(12,38,48,.46); --d-glass-strong:rgba(8,28,36,.74); --d-glass-btn:rgba(255,255,255,.06);
    --d-field:rgba(255,255,255,.055); --d-opt:#08202a;
    --d-line:rgba(120,225,225,.16); --d-line-soft:rgba(120,225,225,.09); --d-line-hot:rgba(80,225,220,.5);
    --d-shadow-c:rgba(0,10,14,.45); --d-hi:rgba(255,255,255,.07);
    --d-bg:radial-gradient(90% 60% at 50% 0%,rgba(20,110,125,.28),transparent 70%),linear-gradient(180deg,#010608 0%,#04161d 45%,#062632 100%);
    --d-orb-a:rgba(35,200,205,.42); --d-orb-b:rgba(40,130,230,.34); --d-dome:rgba(45,212,207,.5);
    color:var(--d-ink);
  }
  .dashboard-page.theme-light {
    --d-ink:#0f2a33; --d-muted:#46636b;
    --d-accent-ink:#0b7285;
    --d-glass:rgba(255,255,255,.6); --d-glass-strong:rgba(255,255,255,.82); --d-glass-btn:rgba(255,255,255,.7);
    --d-field:rgba(255,255,255,.85); --d-opt:#ffffff;
    --d-line:rgba(14,143,163,.2); --d-line-soft:rgba(14,143,163,.12); --d-line-hot:rgba(14,143,163,.55);
    --d-shadow-c:rgba(20,90,110,.16); --d-hi:rgba(255,255,255,.9);
    --d-bg:radial-gradient(90% 60% at 50% 0%,rgba(255,255,255,.9),transparent 70%),linear-gradient(180deg,#f6fcfd 0%,#e4f6f8 50%,#cdeef2 100%);
    --d-orb-a:rgba(45,212,207,.34); --d-orb-b:rgba(56,166,245,.26); --d-dome:rgba(45,212,207,.32);
    color:var(--d-ink);
  }
  .dashboard-page { background:var(--d-bg) !important; background-attachment:fixed !important; scrollbar-width:thin; }
  .dashboard-page * { scrollbar-width:thin; scrollbar-color:rgba(45,212,207,.4) transparent; }
  .dashboard-page::before, .dashboard-page::after { content:""; position:fixed; z-index:-1; pointer-events:none; }
  .dashboard-page::before { width:56vmax; height:56vmax; left:-18vmax; top:-22vmax; border-radius:50%; background:radial-gradient(circle,var(--d-orb-a),transparent 68%); filter:blur(40px); animation:clxd-drift 22s ease-in-out infinite alternate; }
  .dashboard-page::after { left:50%; bottom:-52vh; width:150vw; height:72vh; translate:-50% 0; border-radius:50%; background:radial-gradient(closest-side,var(--d-orb-b),var(--d-dome) 38%,transparent 72%); opacity:.55; filter:blur(50px); animation:clxd-breathe 9s ease-in-out infinite alternate; }

  /* top bar */
  .dashboard-page .dashboard-nav { background:var(--d-glass-strong) !important; -webkit-backdrop-filter:blur(20px) saturate(150%); backdrop-filter:blur(20px) saturate(150%); border-bottom:1px solid var(--d-line) !important; box-shadow:0 10px 34px var(--d-shadow-c) !important; animation:clxd-drop .7s cubic-bezier(.2,.8,.2,1) backwards; }
  .dashboard-page .nav-brand { font-weight:700; letter-spacing:-.01em; }
  .dashboard-page .brand-symbol, .dashboard-page .user-avatar { background:linear-gradient(135deg,var(--d-accent),var(--d-accent-2)) !important; color:#03161b !important; border:0 !important; box-shadow:0 0 20px rgba(45,212,207,.45),inset 0 1px 0 rgba(255,255,255,.4) !important; }
  .dashboard-page .nav-center { color:var(--d-muted) !important; letter-spacing:.2em; }

  /* page + header entrance */
  .dashboard-page .dashboard-content { animation:clxd-zoom-in .9s cubic-bezier(.2,.7,.2,1) backwards; }
  .dashboard-page .dashboard-header { background:radial-gradient(60% 150% at 0% 0%,rgba(45,212,207,.18),transparent 62%),linear-gradient(135deg,var(--d-glass-strong),var(--d-glass)) !important; border:1px solid var(--d-line) !important; -webkit-backdrop-filter:blur(22px) saturate(150%); backdrop-filter:blur(22px) saturate(150%); box-shadow:inset 0 1px 0 var(--d-hi),0 18px 48px var(--d-shadow-c) !important; animation:clxd-zoom-in 1s cubic-bezier(.2,.7,.2,1) .08s backwards; }
  .dashboard-page .dashboard-header h1, .dashboard-page .section-heading h2 { color:var(--d-ink); }
  .dashboard-page .dashboard-header h1 span { background:linear-gradient(90deg,var(--d-accent),var(--d-accent-2)); -webkit-background-clip:text; background-clip:text; color:transparent; -webkit-text-fill-color:transparent; }
  .dashboard-page .dashboard-header p, .dashboard-page .lab-card p { color:var(--d-muted); }
  .dashboard-page .dashboard-label { display:inline-block; padding:4px 11px; border-radius:999px; font-size:11px; letter-spacing:.14em; color:var(--d-accent-ink) !important; background:rgba(45,212,207,.12); box-shadow:inset 0 0 0 1px rgba(45,212,207,.3); }
  .dashboard-page .system-status { display:inline-flex; align-items:center; gap:8px; padding:8px 14px; border-radius:999px; font-size:11px; letter-spacing:.12em; color:var(--d-ink) !important; background:var(--d-glass) !important; border:1px solid var(--d-line) !important; -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); }
  .dashboard-page .status-dot { background:#34e0a1 !important; box-shadow:0 0 0 0 rgba(52,224,161,.6); animation:clxd-pulse 2.2s ease-out infinite; }
  .dashboard-page .section-heading > span { padding:3px 10px; border-radius:999px; font-size:10.5px; letter-spacing:.14em; color:var(--d-accent-ink); background:rgba(45,212,207,.1); box-shadow:inset 0 0 0 1px rgba(45,212,207,.25); }

  /* glass surfaces */
  .dashboard-page .lab-card, .dashboard-page .experiment-picker-row, .dashboard-page .experiment-workspace-panel, .dashboard-page .student-experiment-detail, .dashboard-page .experiment-empty-state, .dashboard-page .dashboard-info .info-item, .dashboard-page .clx-dashboard-search, .dashboard-page .admin-dashboard-tabs { background:var(--d-glass) !important; border:1px solid var(--d-line) !important; -webkit-backdrop-filter:blur(14px) saturate(140%); backdrop-filter:blur(14px) saturate(140%); box-shadow:inset 0 1px 0 var(--d-hi),0 12px 34px var(--d-shadow-c) !important; transition:transform .4s cubic-bezier(.2,.7,.2,1),box-shadow .35s ease,border-color .35s ease,background .35s ease !important; }
  .dashboard-page .lab-card { border-radius:16px !important; animation:clxd-rise .7s cubic-bezier(.2,.7,.2,1) backwards; }
  .dashboard-page .lab-card:hover { border-color:var(--d-line-hot) !important; box-shadow:inset 0 1px 0 var(--d-hi),0 18px 46px var(--d-shadow-c),0 0 34px rgba(45,212,207,.14) !important; }
  .dashboard-page .lab-grid > .lab-card:hover { transform:translateY(-5px) scale(1.012) !important; }
  .dashboard-page .lab-grid > .lab-card:nth-child(1) { animation-delay:.05s; } .dashboard-page .lab-grid > .lab-card:nth-child(2) { animation-delay:.10s; }
  .dashboard-page .lab-grid > .lab-card:nth-child(3) { animation-delay:.15s; } .dashboard-page .lab-grid > .lab-card:nth-child(4) { animation-delay:.20s; }
  .dashboard-page .lab-grid > .lab-card:nth-child(5) { animation-delay:.25s; } .dashboard-page .lab-grid > .lab-card:nth-child(6) { animation-delay:.30s; }
  .dashboard-page .lab-grid > .lab-card:nth-child(7) { animation-delay:.35s; } .dashboard-page .lab-grid > .lab-card:nth-child(8) { animation-delay:.40s; }
  .dashboard-page .lab-grid > .lab-card:nth-child(n+9) { animation-delay:.45s; }
  .dashboard-page .lab-card h3 { color:var(--d-ink); }
  .dashboard-page .clx-summary-grid .lab-card h3 { font-size:28px !important; letter-spacing:-.03em; background:linear-gradient(135deg,var(--d-ink),var(--d-accent-ink)); -webkit-background-clip:text; background-clip:text; color:transparent; -webkit-text-fill-color:transparent; }
  .dashboard-page .lab-icon, .dashboard-page .info-icon, .dashboard-page .experiment-empty-icon { background:linear-gradient(135deg,rgba(45,212,207,.28),rgba(56,166,245,.22)) !important; color:var(--d-accent-ink) !important; border-radius:11px !important; box-shadow:inset 0 0 0 1px rgba(45,212,207,.35),0 0 18px rgba(45,212,207,.18) !important; transition:transform .4s cubic-bezier(.2,.7,.2,1); }
  .dashboard-page .lab-card:hover .lab-icon { transform:scale(1.12) rotate(-4deg); }
  .dashboard-page .technology-list span, .dashboard-page .experiment-meta-strip span { background:rgba(45,212,207,.1) !important; color:var(--d-accent-ink); box-shadow:inset 0 0 0 1px rgba(45,212,207,.22); border-radius:999px !important; }
  .dashboard-page .experiment-reading-grid section { background:var(--d-field) !important; border:1px solid var(--d-line-soft) !important; }
  .dashboard-page .experiment-workspace-panel, .dashboard-page .student-experiment-detail, .dashboard-page .experiment-empty-state { animation:clxd-zoom-in .55s cubic-bezier(.2,.7,.2,1) backwards; }
  .dashboard-page .experiment-workspace-panel { border-color:var(--d-line-hot) !important; }

  /* tabs & pills */
  .dashboard-page .admin-dashboard-tabs { border-radius:16px !important; }
  .dashboard-page .admin-dashboard-tabs button { transition:background .25s ease,border-color .25s ease,transform .25s ease,box-shadow .25s ease; }
  .dashboard-page .admin-dashboard-tabs button:hover { background:rgba(45,212,207,.1); }
  .dashboard-page button[style*="168, 139, 255"] { border-color:rgba(45,212,207,.7) !important; background:linear-gradient(135deg,rgba(45,212,207,.22),rgba(56,166,245,.16)) !important; color:var(--d-accent-ink) !important; box-shadow:0 0 22px rgba(45,212,207,.2); }

  /* buttons */
  .dashboard-page .launch-button, .dashboard-page .clx-icon-button { background:var(--d-glass-btn) !important; color:var(--d-ink) !important; border:1px solid var(--d-line) !important; border-radius:10px !important; cursor:pointer; -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); transition:transform .25s cubic-bezier(.2,.7,.2,1),background .25s ease,border-color .25s ease,box-shadow .25s ease !important; }
  .dashboard-page .launch-button:hover:not(:disabled), .dashboard-page .clx-icon-button:hover:not(:disabled) { transform:translateY(-2px); background:rgba(45,212,207,.16) !important; border-color:var(--d-line-hot) !important; box-shadow:0 8px 22px rgba(45,212,207,.2); }
  .dashboard-page .main-button { background:linear-gradient(180deg,#22bfc0 0%,#0e7a9a 100%) !important; color:#fff !important; border:0 !important; border-radius:10px !important; cursor:pointer; box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 10px 26px rgba(14,140,160,.42) !important; transition:transform .25s cubic-bezier(.2,.7,.2,1),filter .25s ease,box-shadow .25s ease !important; }
  .dashboard-page .main-button:hover:not(:disabled) { transform:translateY(-2px) scale(1.02); filter:brightness(1.12); }
  .dashboard-page .logout-button { background:rgba(244,63,94,.1) !important; color:var(--d-danger) !important; border:1px solid rgba(244,63,94,.35) !important; border-radius:10px !important; cursor:pointer; transition:transform .25s ease,background .25s ease,box-shadow .25s ease !important; }
  .dashboard-page .logout-button:hover { transform:translateY(-2px); background:rgba(244,63,94,.2) !important; box-shadow:0 8px 22px rgba(244,63,94,.22); }
  .dashboard-page .launch-button:disabled, .dashboard-page .main-button:disabled { opacity:.55; cursor:not-allowed; }
  .dashboard-page button:focus-visible, .dashboard-page a:focus-visible { outline:2px solid var(--d-accent); outline-offset:2px; }

  /* form fields */
  .dashboard-page .input-group label { color:var(--d-muted); letter-spacing:.1em; }
  .dashboard-page .input-group input, .dashboard-page .input-group textarea, .dashboard-page .input-group select, .dashboard-page .experiment-picker { background:var(--d-field) !important; color:var(--d-ink) !important; border:1px solid var(--d-line) !important; border-radius:10px !important; transition:border-color .25s ease,box-shadow .25s ease,background .25s ease !important; }
  .dashboard-page .input-group input:focus, .dashboard-page .input-group textarea:focus, .dashboard-page .input-group select:focus, .dashboard-page .experiment-picker:focus { border-color:var(--d-accent) !important; box-shadow:0 0 0 4px rgba(45,212,207,.18) !important; outline:none; }
  .dashboard-page select option { background:var(--d-opt); color:var(--d-ink); }
  .dashboard-page .clx-dashboard-search { border-radius:14px !important; }
  .dashboard-page .clx-dashboard-search:focus-within { border-color:var(--d-line-hot) !important; box-shadow:0 0 0 4px rgba(45,212,207,.14) !important; }

  /* tables */
  .dashboard-page .clx-data-table { width:100%; border-collapse:collapse; }
  .dashboard-page .clx-data-table th { font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:var(--d-muted); border-bottom:1px solid var(--d-line) !important; }
  .dashboard-page .clx-data-table td { border-bottom:1px solid var(--d-line-soft) !important; }
  .dashboard-page .clx-data-table tbody tr { transition:background .2s ease; }
  .dashboard-page .clx-data-table tbody tr:hover { background:rgba(45,212,207,.08); }

  /* messages */
  .dashboard-page .error-message { background:rgba(244,63,94,.12) !important; border:1px solid rgba(244,63,94,.35) !important; color:var(--d-danger) !important; border-radius:12px !important; animation:clxd-rise .4s ease backwards; }
  .dashboard-page .success-message { background:rgba(34,197,94,.12) !important; border:1px solid rgba(34,197,94,.35) !important; color:#4ade80 !important; border-radius:12px !important; animation:clxd-rise .4s ease backwards; }
  .dashboard-page.theme-light .success-message { color:#15803d !important; }
  .dashboard-page.theme-light .error-message { color:#be123c !important; }

  /* notifications */
  .dashboard-page .clx-notification-panel { background:var(--d-glass-strong) !important; border:1px solid var(--d-line) !important; border-radius:16px !important; -webkit-backdrop-filter:blur(24px) saturate(150%); backdrop-filter:blur(24px) saturate(150%); box-shadow:0 26px 64px rgba(0,10,14,.4) !important; transform-origin:top right; animation:clxd-pop .3s cubic-bezier(.2,.8,.2,1) backwards; }
  .dashboard-page .clx-notification-item { transition:background .2s ease; }
  .dashboard-page .clx-notification-item:hover { background:rgba(45,212,207,.1) !important; }

  /* modal backdrops get a soft blur */
  .dashboard-page div[style*="position: fixed"][style*="inset: 0"] { -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); animation:clxd-fade .3s ease backwards; }

  @keyframes clxd-zoom-in { from { opacity:0; scale:.95; translate:0 14px; } to { opacity:1; scale:1; translate:0 0; } }
  @keyframes clxd-rise { from { opacity:0; scale:.97; translate:0 22px; } to { opacity:1; scale:1; translate:0 0; } }
  @keyframes clxd-drop { from { opacity:0; translate:0 -24px; } to { opacity:1; translate:0 0; } }
  @keyframes clxd-pop { from { opacity:0; scale:.92; translate:0 -6px; } to { opacity:1; scale:1; translate:0 0; } }
  @keyframes clxd-fade { from { opacity:0; } to { opacity:1; } }
  @keyframes clxd-pulse { 0% { box-shadow:0 0 0 0 rgba(52,224,161,.55); } 70%,100% { box-shadow:0 0 0 10px rgba(52,224,161,0); } }
  @keyframes clxd-drift { from { translate:0 0; scale:1; } to { translate:12vmax 8vmax; scale:1.18; } }
  @keyframes clxd-breathe { from { opacity:.4; scale:1 1; } to { opacity:.65; scale:1.06 1.1; } }

  @media (max-width:640px) {
    .dashboard-page .lab-grid > .lab-card:hover { transform:none !important; }
  }
  @media (prefers-reduced-motion:reduce) {
    .dashboard-page *, .dashboard-page *::before, .dashboard-page *::after { animation:none !important; transition-duration:.01ms !important; }
  }
`;
const DASHBOARD_COMPACT_STYLES = DASHBOARD_BASE_STYLES + DASHBOARD_GLASS_STYLES;

const LOGIN_STYLES = `
  .clxl-root {
    --clxl-ink:#f6f3ff;
    --clxl-muted:rgba(224,216,255,.72);
    --clxl-sky:linear-gradient(180deg,#000 0%,#01070c 16%,#06222d 36%,#0a5a6e 56%,#1798a8 72%,#6fd0d8 87%,#c9f1f2 100%);
    --clxl-glow:radial-gradient(60% 40% at 50% 52%,rgba(45,190,200,.32),transparent 70%);
    --clxl-title-fill:linear-gradient(180deg,rgba(120,225,225,.6) 0%,rgba(30,160,185,.26) 100%);
    --clxl-tagline:#fff;
    --clxl-primary:linear-gradient(180deg,#1fb5b8 0%,#0e6f94 100%);
    --clxl-primary-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 0 0 1px rgba(255,255,255,.12),0 10px 28px rgba(14,140,160,.5);
    --clxl-ghost-bg:rgba(8,4,24,.62);
    --clxl-ghost-ring:rgba(110,225,225,.75);
    --clxl-ghost-glow:0 0 22px rgba(45,190,200,.4);
    --clxl-badge-bg:rgba(255,255,255,.07);
    --clxl-badge-ring:rgba(255,255,255,.16);
    --clxl-planet-bg:radial-gradient(90% 70% at 50% 0%,#06222c 0%,#02080b 45%,#010304 100%);
    --clxl-planet-shadow:inset 0 4px 0 0 #7ee8e8,inset 0 14px 40px -12px rgba(126,232,232,.5),0 0 0 10px rgba(80,210,215,.38),0 0 0 24px rgba(45,190,200,.16),0 -10px 70px rgba(45,200,210,.65),0 -40px 140px rgba(20,150,190,.4);
    --clxl-cloud-fill:#02090d;
    --clxl-cloud-stroke:#8ff0ee;
    --clxl-cloud-glow:rgba(80,215,220,.7);
    --clxl-field-bg:rgba(255,255,255,.06);
    --clxl-field-ring:rgba(110,225,225,.3);
    --clxl-focus:#3dd6d0;
    --clxl-link:#7ee8e8;
    --clxl-error:#fda4af;
    --clxl-ok:#86efac;
    --clxl-opt-bg:#07222b;
    --clxl-chevron:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%2380e5e5' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    --clxl-cap:clamp(96px,17vh,190px);
    position:fixed; inset:0; z-index:1000; overflow:hidden; isolation:isolate;
    box-sizing:border-box; text-align:left; line-height:1.5; letter-spacing:normal;
    font-family:Inter,"Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif;
    color:var(--clxl-ink);
  }
  .clxl-root[data-clxl-theme="light"] {
    --clxl-ink:#0f2a33;
    --clxl-muted:#46636b;
    --clxl-sky:linear-gradient(180deg,#fbfeff 0%,#ecfafa 28%,#c9eef0 56%,#8fd6dc 78%,#4fb8c6 100%);
    --clxl-glow:radial-gradient(60% 40% at 50% 50%,rgba(255,255,255,.7),transparent 70%);
    --clxl-title-fill:linear-gradient(180deg,rgba(14,140,160,.55) 0%,rgba(14,140,160,.22) 100%);
    --clxl-tagline:#0f2a33;
    --clxl-ghost-bg:rgba(255,255,255,.75);
    --clxl-ghost-ring:rgba(14,130,150,.7);
    --clxl-ghost-glow:0 0 22px rgba(14,150,170,.25);
    --clxl-badge-bg:rgba(255,255,255,.6);
    --clxl-badge-ring:rgba(14,130,150,.25);
    --clxl-planet-bg:radial-gradient(90% 70% at 50% 0%,#ffffff 0%,#f1fcfc 50%,#dff5f6 100%);
    --clxl-planet-shadow:inset 0 4px 0 0 #0e8fa3,inset 0 14px 40px -12px rgba(14,143,163,.3),0 0 0 10px rgba(14,143,163,.28),0 0 0 24px rgba(14,143,163,.12),0 -10px 70px rgba(14,143,163,.45);
    --clxl-cloud-fill:#ffffff;
    --clxl-cloud-stroke:#0e8fa3;
    --clxl-cloud-glow:rgba(14,143,163,.45);
    --clxl-field-bg:#ffffff;
    --clxl-field-ring:rgba(14,130,150,.3);
    --clxl-focus:#0e8fa3;
    --clxl-link:#0b7285;
    --clxl-error:#be123c;
    --clxl-ok:#15803d;
    --clxl-opt-bg:#ffffff;
    --clxl-chevron:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%230e8fa3' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  }
  .clxl-root *, .clxl-root *::before, .clxl-root *::after { box-sizing:border-box; }

  .clxl-sky { position:absolute; inset:0; z-index:0; background:var(--clxl-sky); }
  .clxl-sky::after { content:""; position:absolute; inset:0; background:var(--clxl-glow); }

  /* top bar */
  .clxl-nav { position:absolute; top:0; left:0; right:0; z-index:30; display:flex; align-items:center; justify-content:space-between; padding:14px clamp(16px,4vw,40px); }
  .clxl-brand { display:flex; align-items:center; gap:10px; font-size:17px; font-weight:700; letter-spacing:-.01em; color:var(--clxl-ink); }
  .clxl-brand svg { display:block; width:40px; height:33px; }
  .clxl-root button.clxl-theme-btn { all:unset; box-sizing:border-box; cursor:pointer; padding:8px 14px; border-radius:999px; font-size:13px; font-weight:600; color:var(--clxl-ink); background:var(--clxl-badge-bg); box-shadow:inset 0 0 0 1px var(--clxl-badge-ring); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); transition:transform .15s ease, box-shadow .2s ease; }
  .clxl-root button.clxl-theme-btn:hover { transform:translateY(-1px); box-shadow:inset 0 0 0 1px var(--clxl-focus); }

  /* hero */
  .clxl-hero { position:absolute; inset:0; z-index:10; display:flex; flex-direction:column; overflow-y:auto; overflow-x:hidden; padding:64px 20px calc(var(--clxl-cap) + 10px); text-align:center; transition:opacity .45s ease, transform .85s cubic-bezier(.76,0,.24,1), visibility 0s linear 0s; }
  .clxl-hero-inner { margin:auto; display:flex; flex-direction:column; align-items:center; width:100%; max-width:920px; }
  .clxl-badge { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:7px 14px; margin-bottom:clamp(6px,2vh,20px); border-radius:999px; font-size:10.5px; font-weight:600; letter-spacing:.12em; text-transform:uppercase; text-align:center; color:var(--clxl-ink); background:var(--clxl-badge-bg); box-shadow:inset 0 0 0 1px var(--clxl-badge-ring); }
  .clxl-badge::before { content:""; width:6px; height:6px; flex:none; border-radius:50%; background:var(--clxl-focus); box-shadow:0 0 10px var(--clxl-focus); }
  .clxl-root h1.clxl-title { margin:0; padding:0 0 .08em; font-size:clamp(52px,min(13.5vw,24vh),196px); font-weight:800; line-height:1.02; letter-spacing:-.045em; text-align:center; background:var(--clxl-title-fill); -webkit-background-clip:text; background-clip:text; color:transparent; -webkit-text-fill-color:transparent; user-select:none; }
  .clxl-root h2.clxl-tagline { margin:clamp(14px,4vh,40px) 0 10px; padding:0; max-width:620px; font-size:clamp(18px,2.2vw,25px); font-weight:650; line-height:1.3; letter-spacing:-.01em; color:var(--clxl-tagline); }
  .clxl-root p.clxl-desc { margin:0 0 clamp(16px,3.5vh,30px); max-width:600px; font-size:clamp(13px,1.35vw,15.5px); line-height:1.6; color:var(--clxl-muted); }
  .clxl-actions { display:flex; flex-wrap:wrap; justify-content:center; gap:12px; }

  /* buttons */
  .clxl-root button.clxl-btn { all:unset; box-sizing:border-box; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:8px; min-width:140px; height:46px; padding:0 26px; border-radius:10px; font-size:15px; font-weight:600; text-align:center; transition:transform .15s ease, filter .2s ease, box-shadow .2s ease; }
  .clxl-root button.clxl-btn--primary { color:#fff; background:var(--clxl-primary); box-shadow:var(--clxl-primary-shadow); }
  .clxl-root button.clxl-btn--ghost { color:var(--clxl-ink); background:var(--clxl-ghost-bg); box-shadow:inset 0 0 0 1px var(--clxl-ghost-ring),var(--clxl-ghost-glow); -webkit-backdrop-filter:blur(6px); backdrop-filter:blur(6px); }
  .clxl-root button.clxl-btn:hover:not(:disabled) { transform:translateY(-1px); filter:brightness(1.12); }
  .clxl-root button.clxl-btn:active:not(:disabled) { transform:translateY(0); }
  .clxl-root button.clxl-btn:disabled { opacity:.6; cursor:not-allowed; }
  .clxl-root button.clxl-btn--block { display:flex; width:100%; height:48px; }
  .clxl-root button.clxl-btn:focus-visible, .clxl-root button.clxl-tab:focus-visible, .clxl-root button.clxl-back:focus-visible, .clxl-root button.clxl-link:focus-visible, .clxl-root button.clxl-theme-btn:focus-visible { outline:2px solid var(--clxl-focus); outline-offset:3px; }

  /* planet + clouds */
  .clxl-planet { position:absolute; z-index:5; left:50%; top:100%; width:max(900px,96vw); aspect-ratio:1/1; border-radius:50%; background:var(--clxl-planet-bg); box-shadow:var(--clxl-planet-shadow); transform-origin:50% 0; transform:translate(-50%,calc(-1 * var(--clxl-cap))) scale(1); transition:transform 1s cubic-bezier(.76,0,.24,1); }
  .clxl-root[data-open="true"] .clxl-planet { transform:translate(-50%,-90vh) scale(2.2); }
  .clxl-cloud { position:absolute; z-index:6; overflow:visible; fill:var(--clxl-cloud-fill); stroke:var(--clxl-cloud-stroke); stroke-width:2.4; stroke-linejoin:round; filter:drop-shadow(0 0 10px var(--clxl-cloud-glow)); animation:clxl-float 9s ease-in-out infinite; transition:translate .9s cubic-bezier(.76,0,.24,1), opacity .5s ease; pointer-events:none; }
  .clxl-cloud--1 { left:5%; bottom:5vh; width:clamp(80px,12vw,180px); }
  .clxl-cloud--2 { left:27%; bottom:calc(var(--clxl-cap) - 24px); width:clamp(70px,9vw,140px); animation-duration:11s; animation-delay:-3s; }
  .clxl-cloud--3 { right:3%; bottom:2vh; width:clamp(110px,16vw,240px); animation-duration:12s; animation-delay:-5s; }
  .clxl-cloud--4 { right:17%; bottom:calc(var(--clxl-cap) - 40px); width:clamp(60px,8vw,125px); animation-duration:10s; animation-delay:-7s; }
  .clxl-root[data-open="true"] .clxl-cloud { translate:0 45vh; opacity:0; }
  @keyframes clxl-float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-7px); } }

  .clxl-root[data-open="true"] .clxl-hero { opacity:0; transform:translateY(-7vh) scale(.96); visibility:hidden; pointer-events:none; transition:opacity .4s ease, transform .85s cubic-bezier(.76,0,.24,1), visibility 0s linear .45s; }

  /* sheet (form shown on the zoomed planet) */
  .clxl-sheet { position:absolute; inset:0; z-index:20; overflow-y:auto; overflow-x:hidden; display:flex; padding:clamp(72px,15vh,140px) 16px 40px; opacity:0; visibility:hidden; pointer-events:none; transform:translateY(40px); transition:opacity .35s ease, transform .5s cubic-bezier(.2,.7,.2,1), visibility 0s linear .4s; }
  .clxl-root[data-open="true"] .clxl-sheet { opacity:1; visibility:visible; pointer-events:auto; transform:none; transition:opacity .5s ease .55s, transform .7s cubic-bezier(.2,.7,.2,1) .5s, visibility 0s linear .5s; }
  .clxl-card { width:100%; max-width:440px; margin:0 auto; }
  .clxl-root button.clxl-back { all:unset; box-sizing:border-box; cursor:pointer; display:inline-flex; align-items:center; gap:6px; margin-bottom:14px; font-size:13px; font-weight:600; color:var(--clxl-muted); transition:color .2s ease; }
  .clxl-root button.clxl-back:hover { color:var(--clxl-ink); }

  .clxl-tabs { display:grid; grid-template-columns:1fr 1fr; gap:4px; padding:4px; margin-bottom:22px; border-radius:12px; background:var(--clxl-field-bg); box-shadow:inset 0 0 0 1px var(--clxl-field-ring); }
  .clxl-root button.clxl-tab { all:unset; box-sizing:border-box; cursor:pointer; height:38px; line-height:38px; text-align:center; border-radius:9px; font-size:14px; font-weight:600; color:var(--clxl-muted); transition:background .2s ease, color .2s ease; }
  .clxl-root button.clxl-tab:hover { color:var(--clxl-ink); }
  .clxl-root button.clxl-tab[aria-selected="true"] { color:#fff; background:var(--clxl-primary); box-shadow:var(--clxl-primary-shadow); }

  .clxl-root h2.clxl-heading { margin:0 0 6px; padding:0; font-size:26px; font-weight:700; line-height:1.2; letter-spacing:-.02em; color:var(--clxl-ink); }
  .clxl-root p.clxl-sub { margin:0 0 22px; font-size:14px; line-height:1.55; color:var(--clxl-muted); }
  .clxl-root p.clxl-note { margin:2px 0 16px; font-size:12.5px; line-height:1.55; color:var(--clxl-muted); }

  .clxl-field { margin:0 0 14px; }
  .clxl-field label { display:block; margin:0 0 6px; font-size:11px; font-weight:700; letter-spacing:.1em; color:var(--clxl-muted); }
  .clxl-root .clxl-field input, .clxl-root .clxl-field select { display:block; width:100%; height:46px; margin:0; padding:0 14px; border:0; border-radius:10px; background-color:var(--clxl-field-bg); box-shadow:inset 0 0 0 1px var(--clxl-field-ring); color:var(--clxl-ink); font-family:inherit; font-size:14px; line-height:normal; outline:none; -webkit-appearance:none; appearance:none; transition:box-shadow .2s ease, background-color .2s ease; }
  .clxl-root .clxl-field select { padding-right:38px; cursor:pointer; background-image:var(--clxl-chevron); background-repeat:no-repeat; background-position:right 14px center; }
  .clxl-root .clxl-field select:disabled { opacity:.55; cursor:not-allowed; }
  .clxl-root .clxl-field select option { color:var(--clxl-ink); background:var(--clxl-opt-bg); }
  .clxl-root .clxl-field input::placeholder { color:var(--clxl-muted); opacity:.75; }
  .clxl-root .clxl-field input:focus, .clxl-root .clxl-field select:focus { box-shadow:inset 0 0 0 1.5px var(--clxl-focus),0 0 0 4px rgba(61,214,208,.22); }
  .clxl-root .clxl-field input:-webkit-autofill { -webkit-text-fill-color:var(--clxl-ink); transition:background-color 99999s ease; }
  .clxl-row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }

  .clxl-msg { margin:0 0 14px; padding:10px 12px; border-radius:10px; font-size:13px; line-height:1.5; }
  .clxl-msg--error { color:var(--clxl-error); background:rgba(244,63,94,.12); box-shadow:inset 0 0 0 1px rgba(244,63,94,.35); }
  .clxl-msg--ok { color:var(--clxl-ok); background:rgba(34,197,94,.12); box-shadow:inset 0 0 0 1px rgba(34,197,94,.35); }
  .clxl-stack { display:grid; gap:10px; }
  .clxl-root button.clxl-link { all:unset; box-sizing:border-box; cursor:pointer; display:block; width:fit-content; margin:16px auto 0; font-size:13px; font-weight:600; color:var(--clxl-link); }
  .clxl-root button.clxl-link:hover { text-decoration:underline; }
  .clxl-info { padding:18px; margin-bottom:18px; border-radius:14px; background:var(--clxl-field-bg); box-shadow:inset 0 0 0 1px var(--clxl-field-ring); font-size:14px; line-height:1.6; color:var(--clxl-ink); }

  @media (max-width:480px) {
    .clxl-row { grid-template-columns:1fr; gap:0; }
    .clxl-root button.clxl-btn { flex:1 1 100%; }
    .clxl-actions { width:100%; max-width:320px; }
  }
  @media (prefers-reduced-motion:reduce) {
    .clxl-root *, .clxl-root *::before, .clxl-root *::after { animation:none !important; transition-duration:.01ms !important; transition-delay:0s !important; }
  }
`;

function LoginCloud({ className }) {
  return (
    <svg className={`clxl-cloud ${className}`} viewBox="0 0 160 80" aria-hidden="true" focusable="false">
      <path d="M12 72 C-2 72 -2 48 18 46 C16 28 40 20 54 32 C60 10 96 8 106 30 C122 20 146 32 140 52 C158 52 162 72 146 72 Z" />
    </svg>
  );
}

function getSubmissionLabel(status) {
  const normalized = String(status || "not_started").toLowerCase();
  if (normalized === "graded") return "Graded";
  if (normalized === "submitted") return "Submitted";
  if (normalized === "draft") return "Draft saved";
  return "Not started";
}

function ThemeAndNotifications({ theme, onToggleTheme, token }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const refresh = async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/notifications`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return;
      const data = await response.json(); setItems(data.notifications || []); setUnread(data.unread_count || 0);
    } catch { /* notifications are non-blocking */ }
  };
  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 45000);
    return () => window.clearInterval(timer);
  }, [token]);
  const markRead = async (id) => {
    try { await fetch(`${API_URL}/notifications/${id}/read`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } }); await refresh(); } catch { /* keep inbox usable */ }
  };
  const markAll = async () => {
    try { await fetch(`${API_URL}/notifications/read-all`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }); await refresh(); } catch { /* ignore */ }
  };
  return <div className="clx-topbar-tools">
    <button className="clx-icon-button" type="button" onClick={onToggleTheme} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} aria-label="Toggle colour theme">{theme === "dark" ? "☀" : "☾"}<span>{theme === "dark" ? "Light" : "Dark"}</span></button>
    <div className="clx-notification-wrap">
      <button className="clx-icon-button clx-bell" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Notifications, ${unread} unread`}>🔔{unread > 0 && <i>{unread > 99 ? "99+" : unread}</i>}</button>
      {open && <div className="clx-notification-panel"><div className="clx-notification-head"><strong>Notifications</strong><button type="button" onClick={markAll}>Mark all read</button></div>
        {items.length === 0 ? <p className="clx-notification-empty">You're all caught up.</p> : items.slice(0, 12).map((item) => <button type="button" className={`clx-notification-item ${item.is_read ? "read" : "unread"}`} key={item.id} onClick={() => markRead(item.id)}><strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.created_at + (item.created_at.endsWith("Z") ? "" : "Z")).toLocaleString()}</small></button>)}
      </div>}
    </div>
  </div>;
}

function DashboardSearch({ value, onChange, placeholder, resultCount, label = "Search" }) {
  return <div className="clx-dashboard-search" style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", maxWidth: 560, margin: "12px 0 18px", padding: "10px 14px", border: "1px solid rgba(148,163,184,.28)", borderRadius: 12, background: "rgba(148,163,184,.07)", boxSizing: "border-box" }}>
    <span aria-hidden="true" style={{ fontSize: 18, opacity: .7 }}>⌕</span>
    <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: "transparent", color: "inherit", font: "inherit", padding: "4px 0" }} />
    {value && <button type="button" className="launch-button" onClick={() => onChange("")} style={{ padding: "6px 10px" }}>Clear</button>}
    {Number.isFinite(resultCount) && <small style={{ whiteSpace: "nowrap", opacity: .65 }}>{resultCount} found</small>}
  </div>;
}

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginDepartment, setLoginDepartment] = useState("");
  const [loginAcademicYear, setLoginAcademicYear] = useState("");
  const [loginSemester, setLoginSemester] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem("cloudlabx-theme") || "dark");
  const [authView, setAuthView] = useState("login");
  const [loginPanelOpen, setLoginPanelOpen] = useState(false);
  const [loginPanelMode, setLoginPanelMode] = useState("login");
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [adminAnalytics, setAdminAnalytics] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [timetableSlots, setTimetableSlots] = useState([]);
  const [timetableForm, setTimetableForm] = useState({ subject_id: "", day_of_week: "Monday", start_time: "09:00", end_time: "10:00", room: "", notes: "" });
  const [timetableMessage, setTimetableMessage] = useState("");
  const [timetableError, setTimetableError] = useState("");
  const [timetableLoading, setTimetableLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [adminAccountSearch, setAdminAccountSearch] = useState("");
  const [adminSubjectSearch, setAdminSubjectSearch] = useState("");
  const [facultySubjectSearch, setFacultySubjectSearch] = useState("");
  const [facultySubmissionSearch, setFacultySubmissionSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const [token, setToken] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const loggedInUser = currentUser?.username || null;

  useEffect(() => { localStorage.setItem("cloudlabx-theme", theme); }, [theme]);
  const toggleTheme = () => setTheme((value) => value === "dark" ? "light" : "dark");

  // ---------------- AUTHENTICATED API REQUESTS ----------------

  const apiFetch = (url, options = {}) => {
    const headers = {
      ...(options.headers || {}),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return fetch(url, {
      ...options,
      headers,
    });
  };

  // ---------------- ADMIN ACCOUNT MANAGEMENT STATE ----------------

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminMessage, setAdminMessage] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [adminTab, setAdminTab] = useState("overview");
  const [accountRoleFilter, setAccountRoleFilter] = useState("student");
  const [bulkRole, setBulkRole] = useState("student");
  const [bulkPdfFile, setBulkPdfFile] = useState(null);
  const [bulkPreview, setBulkPreview] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkMessage, setBulkMessage] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [passwordChangeForm, setPasswordChangeForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [passwordChangeError, setPasswordChangeError] = useState("");
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);

  const emptyUserForm = {
    email: "",
    password: "",
    role: "student",
    full_name: "",
    roll_number: "",
    department: "Information Technology",
    specialisation: "",
    academic_year: "",
    semester: "",
    division: "",
  };

  const [userForm, setUserForm] = useState(emptyUserForm);

  // ---------------- SUBJECT MANAGEMENT STATE ----------------

  const [subjects, setSubjects] = useState([]);
  const [facultyMembers, setFacultyMembers] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);

  const [subjectError, setSubjectError] = useState("");
  const [subjectMessage, setSubjectMessage] = useState("");

  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [creatingSubject, setCreatingSubject] = useState(false);

  const [editingFacultySubjectId, setEditingFacultySubjectId] =
    useState(null);

  const [selectedFacultyId, setSelectedFacultyId] = useState("");

  const [updatingFaculty, setUpdatingFaculty] = useState(false);

  const emptySubjectForm = {
    subject_name: "",
    subject_code: "",
    department: "Information Technology",
    specialisation: "",
    academic_year: "",
    semester: "",
    divisions: [],
    additional_divisions: "",
    faculty_id: "",
  };

  const [subjectForm, setSubjectForm] = useState(emptySubjectForm);
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [assignedSubjectsLoading, setAssignedSubjectsLoading] = useState(false);
  const [assignedSubjectsError, setAssignedSubjectsError] = useState("");
  const [facultyFilters, setFacultyFilters] = useState({ department: "", specialisation: "", academic_year: "", semester: "", division: "" });

  // ---------------- STUDENT EXPERIMENT WORKFLOW ----------------
  const [selectedStudentSubject, setSelectedStudentSubject] = useState(null);
  const [studentExperiments, setStudentExperiments] = useState([]);
  const [studentOverview, setStudentOverview] = useState({ experiments: [], total: 0, graded: 0, submitted: 0, pending: 0 });
  const [studentExperimentsLoading, setStudentExperimentsLoading] = useState(false);
  const [studentWorkflowError, setStudentWorkflowError] = useState("");
  const [selectedExperiment, setSelectedExperiment] = useState(null);
  const [experimentWork, setExperimentWork] = useState("");
  const [experimentSubmissionUrl, setExperimentSubmissionUrl] = useState("");
  const [experimentWorkspace, setExperimentWorkspace] = useState(null);
  const [experimentActionLoading, setExperimentActionLoading] = useState(false);
  const [experimentActionMessage, setExperimentActionMessage] = useState("");

  // Faculty experiment and grading workflow
  const [facultySubjectId, setFacultySubjectId] = useState(null);
  const [facultyDashboardTab, setFacultyDashboardTab] = useState("submissions");
  const [facultyExperiments, setFacultyExperiments] = useState([]);
  const [facultySubmissions, setFacultySubmissions] = useState([]);
  const [selectedFacultySubmission, setSelectedFacultySubmission] = useState(null);
  const [facultySubmissionFiles, setFacultySubmissionFiles] = useState([]);
  const [facultySubmissionFilesLoading, setFacultySubmissionFilesLoading] = useState(false);
  const [facultySubmissionFilesError, setFacultySubmissionFilesError] = useState("");
  const [facultyWorkspaceLinks, setFacultyWorkspaceLinks] = useState({});
  const [facultyWorkspaceLoading, setFacultyWorkspaceLoading] = useState({});
  const [facultyWorkflowError, setFacultyWorkflowError] = useState("");
  const [facultyWorkflowMessage, setFacultyWorkflowMessage] = useState("");
  const [facultyExperimentForm, setFacultyExperimentForm] = useState({ title: "", theory: "", instructions: "", deadline: "", max_marks: 100, environment_template: "python", rubric_text: "" });
  const [facultyWorkflowLoading, setFacultyWorkflowLoading] = useState(false);
  const [experimentResourceFiles, setExperimentResourceFiles] = useState([]);
  const [resourceUploading, setResourceUploading] = useState(false);
  const [bulkGradeDrafts, setBulkGradeDrafts] = useState({});
  const [announcementForm, setAnnouncementForm] = useState({ title: "", message: "" });
  const [facultyAnnouncements, setFacultyAnnouncements] = useState([]);

  // ---------------- LAB STATE ----------------

  const [launchingLab, setLaunchingLab] = useState(false);
  const [labMessage, setLabMessage] = useState("");
  const [activeLabId, setActiveLabId] = useState(null);
  const [pythonStatus, setPythonStatus] = useState("READY");

  const [webLabId, setWebLabId] = useState(null);
  const [devopsLabId, setDevopsLabId] = useState(null);

  const [devopsEditorUrl, setDevopsEditorUrl] = useState("");
  const [devopsJenkinsUrl, setDevopsJenkinsUrl] = useState("");
  const [devopsStatus, setDevopsStatus] = useState("READY");
  const [devopsLaunching, setDevopsLaunching] = useState(false);

  const [webEditorUrl, setWebEditorUrl] = useState("");
  const [webPreviewUrl, setWebPreviewUrl] = useState("");
  const [webStatus, setWebStatus] = useState("READY");

  // ---------------- ADMIN: LOAD USERS ----------------

  const loadUsers = async (authToken = token) => {
    if (!authToken) return;

    setUsersLoading(true);
    setAdminError("");

    try {
      const response = await fetch(API_URL + "/auth/users", {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load users.");
      }

      setUsers(Array.isArray(data.users) ? data.users : []);

    } catch (err) {
      setAdminError(err.message);

    } finally {
      setUsersLoading(false);
    }
  };

  // ---------------- HOD: LOAD SUBJECTS AND FACULTY ----------------

  const loadSubjectData = async (authToken = token) => {
    if (!authToken) return;

    setSubjectsLoading(true);
    setSubjectError("");

    try {
      const headers = {
        Authorization: `Bearer ${authToken}`,
      };

      const [subjectResponse, facultyResponse] = await Promise.all([
        fetch(API_URL + "/admin/subjects", { headers }),
        fetch(API_URL + "/admin/faculty", { headers }),
      ]);

      const subjectData = await subjectResponse.json();
      const facultyData = await facultyResponse.json();

      if (!subjectResponse.ok) {
        throw new Error(
          subjectData.detail || "Could not load subjects."
        );
      }

      if (!facultyResponse.ok) {
        throw new Error(
          facultyData.detail || "Could not load faculty members."
        );
      }

      setSubjects(
        Array.isArray(subjectData.subjects)
          ? subjectData.subjects
          : []
      );

      setFacultyMembers(
        Array.isArray(facultyData.faculty)
          ? facultyData.faculty
          : []
      );

    } catch (err) {
      setSubjectError(err.message);

    } finally {
      setSubjectsLoading(false);
    }
  };

  // ---------------- FACULTY / STUDENT: LOAD ASSIGNED SUBJECTS ----------------

  const loadAssignedSubjects = async (authToken = token, role = currentUser?.role) => {
    if (!authToken || !["student", "faculty"].includes(role)) return;

    setAssignedSubjectsLoading(true);
    setAssignedSubjectsError("");

    try {
      const endpoint = role === "faculty" ? "/faculty/subjects" : "/student/subjects";
      const response = await fetch(API_URL + endpoint, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load assigned subjects.");
      }

      setAssignedSubjects(Array.isArray(data.subjects) ? data.subjects : []);
    } catch (err) {
      setAssignedSubjectsError(err.message);
      setAssignedSubjects([]);
    } finally {
      setAssignedSubjectsLoading(false);
    }
  };

  const loadStudentOverview = async (authToken = token) => {
    if (!authToken) return;
    try { const response = await fetch(`${API_URL}/student/overview`, { headers: { Authorization: `Bearer ${authToken}` } }); const data = await response.json(); if (response.ok) setStudentOverview(data); } catch { /* optional overview data */ }
  };

  // ---------------- STUDENT: EXPERIMENT ACTIONS ----------------

  const loadStudentExperiments = async (subject, preserveSelection = false) => {
    if (!subject) return;
    setStudentExperimentsLoading(true);
    setStudentWorkflowError("");
    setSelectedStudentSubject(subject);
    if (!preserveSelection) {
      setSelectedExperiment(null);
      setExperimentWorkspace(null);
      setExperimentActionMessage("");
    }
    try {
      const response = await apiFetch(`${API_URL}/student/subjects/${subject.id}/experiments`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load experiments.");
      setStudentExperiments(Array.isArray(data.experiments) ? data.experiments : []);
    } catch (err) {
      setStudentWorkflowError(err.message);
      setStudentExperiments([]);
    } finally {
      setStudentExperimentsLoading(false);
    }
  };

  const openStudentExperiment = (experiment) => {
    if (selectedExperiment?.id === experiment.id) {
      setSelectedExperiment(null);
      setExperimentWorkspace(null);
      setExperimentActionMessage("");
      return;
    }
    setSelectedExperiment(experiment);
    setExperimentWork(experiment.submission_text || "");
    setExperimentSubmissionUrl(experiment.submission_url || "");
    setExperimentWorkspace(null);
    setExperimentActionMessage("");
  };

  const startStudentWorkspace = async () => {
    if (!selectedExperiment) return;
    if (isDeadlinePassed(selectedExperiment.deadline)) {
      setStudentWorkflowError("The submission deadline has passed. This workspace can no longer be started.");
      return;
    }
    // Open a tab directly in the click handler so browsers are less likely to block it.
    const workspaceWindow = window.open("about:blank", "_blank");
    setExperimentActionLoading(true);
    setStudentWorkflowError("");
    try {
      const response = await apiFetch(`${API_URL}/student/experiments/${selectedExperiment.id}/workspace`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not start workspace.");
      setExperimentWorkspace(data);
      if (workspaceWindow) {
        workspaceWindow.location.href = data.workspace_url;
      }
      setExperimentActionMessage(data.workspace_mode === "external"
        ? "The online tool is open. Copy your final code or SQL query into the work/submission box before submitting."
        : workspaceWindow
          ? "Your individual workspace is ready. Keep this page open to save and submit your work."
          : "Your workspace is ready. Use the Open Workspace link below if your browser blocked the new tab.");
    } catch (err) {
      if (workspaceWindow && !workspaceWindow.closed) workspaceWindow.close();
      setStudentWorkflowError(err.message);
    } finally {
      setExperimentActionLoading(false);
    }
  };

  const saveStudentWork = async () => {
    if (!selectedExperiment) return;
    setExperimentActionLoading(true);
    setStudentWorkflowError("");
    try {
      const response = await apiFetch(`${API_URL}/student/experiments/${selectedExperiment.id}/save`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submission_text: experimentWork, submission_url: experimentSubmissionUrl || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not save work.");
      setExperimentActionMessage("Your work has been saved as a draft.");
      await loadStudentExperiments(selectedStudentSubject, true);
      setSelectedExperiment((current) => current ? { ...current, submission_status: "draft", submission_text: experimentWork, submission_url: experimentSubmissionUrl } : current);
    } catch (err) {
      setStudentWorkflowError(err.message);
    } finally {
      setExperimentActionLoading(false);
    }
  };

  const submitStudentWork = async () => {
    if (!selectedExperiment) return;
    if (!window.confirm("Submit this experiment? You will not be able to edit it after submission.")) return;
    setExperimentActionLoading(true);
    setStudentWorkflowError("");
    try {
      const response = await apiFetch(`${API_URL}/student/experiments/${selectedExperiment.id}/submit`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submission_text: experimentWork, submission_url: experimentSubmissionUrl || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Submission failed.");
      setExperimentWorkspace(null);
      setExperimentActionMessage(data.message || "Submitted successfully.");
      await loadStudentExperiments(selectedStudentSubject, true);
      setSelectedExperiment((current) => current ? { ...current, submission_status: "submitted", submission_text: experimentWork, submission_url: experimentSubmissionUrl } : current);
      await loadStudentOverview();
    } catch (err) {
      setStudentWorkflowError(err.message);
    } finally {
      setExperimentActionLoading(false);
    }
  };

  // ---------------- FACULTY: EXPERIMENTS AND GRADING ----------------

  const loadFacultySubjectWork = async (subjectId) => {
    setFacultySubjectId(subjectId); setFacultyWorkflowError(""); setFacultyWorkflowMessage(""); setFacultyWorkflowLoading(true);
    try {
      const [er, sr] = await Promise.all([apiFetch(`${API_URL}/faculty/subjects/${subjectId}/experiments`), apiFetch(`${API_URL}/faculty/subjects/${subjectId}/submissions`)]);
      const ed = await er.json(); const sd = await sr.json();
      if (!er.ok) throw new Error(ed.detail || "Could not load experiments.");
      if (!sr.ok) throw new Error(sd.detail || "Could not load submissions.");
      setFacultyExperiments(Array.isArray(ed.experiments) ? ed.experiments : []); setFacultySubmissions(Array.isArray(sd.submissions) ? sd.submissions : []);
      const ar = await apiFetch(`${API_URL}/faculty/subjects/${subjectId}/announcements`); if (ar.ok) { const ad = await ar.json(); setFacultyAnnouncements(ad.announcements || []); }
    } catch (err) { setFacultyWorkflowError(err.message); } finally { setFacultyWorkflowLoading(false); }
  };

  const createFacultyExperiment = async (e) => {
    e.preventDefault(); if (!facultySubjectId) return; setFacultyWorkflowError(""); setFacultyWorkflowMessage(""); setFacultyWorkflowLoading(true);
    try {
      const rubricLines = (facultyExperimentForm.rubric_text || "").split("\n").map((line) => line.trim()).filter(Boolean);
      const grading_rubric = rubricLines.map((line) => { const match = line.match(/^(.+?)\s*:\s*(\d+(?:\.\d+)?)$/); if (!match) throw new Error(`Invalid rubric line: "${line}". Use Criterion: marks.`); return { criterion: match[1].trim(), points: Number(match[2]) }; });
      if (grading_rubric.length && grading_rubric.reduce((sum, item) => sum + item.points, 0) !== Number(facultyExperimentForm.max_marks)) throw new Error("Rubric points must add up to the experiment's maximum marks.");
      const response = await apiFetch(`${API_URL}/faculty/subjects/${facultySubjectId}/experiments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...facultyExperimentForm, grading_rubric, deadline: facultyExperimentForm.deadline ? new Date(facultyExperimentForm.deadline).toISOString() : "", max_marks: Number(facultyExperimentForm.max_marks) }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not create experiment.");
      setFacultyWorkflowMessage("Experiment published successfully."); setFacultyExperimentForm({ title: "", theory: "", instructions: "", deadline: "", max_marks: 100, environment_template: "python", rubric_text: "" });
      if (experimentResourceFiles.length) await uploadExperimentResources(data.experiment.id);
      await loadFacultySubjectWork(facultySubjectId);
    } catch (err) { setFacultyWorkflowError(err.message); } finally { setFacultyWorkflowLoading(false); }
  };

  const viewFacultySubmissionFiles = async (submission) => {
    setSelectedFacultySubmission(submission);
    setFacultySubmissionFiles([]);
    setFacultySubmissionFilesError("");
    setFacultySubmissionFilesLoading(true);
    try {
      const response = await apiFetch(`${API_URL}/faculty/submissions/${submission.id}/files`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load submitted files.");
      setFacultySubmissionFiles(Array.isArray(data.files) ? data.files : []);
      if (!data.captured) setFacultySubmissionFilesError(data.error || "No code snapshot was captured for this submission.");
      else if (!data.files?.length) setFacultySubmissionFilesError("The workspace snapshot is available, but no supported text/code files were found in the project folder.");
    } catch (err) {
      setFacultySubmissionFilesError(err.message);
    } finally {
      setFacultySubmissionFilesLoading(false);
    }
  };

  const openFacultySubmissionWorkspace = async (submission) => {
    // Prepare the URL first, then render a real anchor. This avoids popup blockers
    // swallowing a new tab after an asynchronous API request.
    setFacultyWorkflowError("");
    setFacultyWorkspaceLoading((current) => ({ ...current, [submission.id]: true }));
    setFacultyWorkspaceLinks((current) => ({ ...current, [submission.id]: "" }));
    try {
      const response = await apiFetch(`${API_URL}/faculty/submissions/${submission.id}/workspace`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not prepare the submitted workspace.");
      if (!data.workspace_url || !/^https?:\/\//i.test(data.workspace_url)) throw new Error("The workspace returned an invalid address.");
      setFacultyWorkspaceLinks((current) => ({ ...current, [submission.id]: data.workspace_url }));
    } catch (err) {
      setFacultyWorkflowError(err.message);
    } finally {
      setFacultyWorkspaceLoading((current) => ({ ...current, [submission.id]: false }));
    }
  };

  const gradeFacultySubmission = async (submission) => {
    let rubric_scores = {}; let marks = Number(submission.marks_obtained || 0);
    let rubric = []; try { rubric = JSON.parse(submission.rubric_json || "[]"); } catch { rubric = []; }
    if (Array.isArray(rubric) && rubric.length) { let total = 0; for (const item of rubric) { const raw = window.prompt(`${item.criterion} (maximum ${item.points}):`, "0"); if (raw === null) return; const score = Number(raw); if (!Number.isFinite(score) || score < 0 || score > Number(item.points)) { setFacultyWorkflowError(`Enter a valid score for ${item.criterion}, from 0 to ${item.points}.`); return; } rubric_scores[item.criterion] = score; total += score; } marks = total; }
    else { const rawMarks = window.prompt(`Enter marks out of ${submission.max_marks}:`, submission.marks_obtained ?? ""); if (rawMarks === null) return; marks = Number(rawMarks); if (!Number.isFinite(marks) || marks < 0 || marks > Number(submission.max_marks)) { setFacultyWorkflowError(`Enter a valid mark between 0 and ${submission.max_marks}.`); return; } }
    const feedback = window.prompt("Enter feedback for the student:", submission.feedback || "") ?? "";
    try {
      const response = await apiFetch(`${API_URL}/faculty/submissions/${submission.id}/grade`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ marks_obtained: marks, feedback, rubric_scores }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not save grade.");
      setFacultyWorkflowMessage("Marks and feedback saved."); await loadFacultySubjectWork(facultySubjectId);
    } catch (err) { setFacultyWorkflowError(err.message); }
  };

  const loadTimetable = async () => {
    setTimetableLoading(true); setTimetableError("");
    try { const response = await apiFetch(`${API_URL}/admin/timetable`); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not load timetable."); setTimetableSlots(data.slots || []); }
    catch (err) { setTimetableError(err.message); } finally { setTimetableLoading(false); }
  };
  const saveTimetableSlot = async (event) => {
    event.preventDefault(); setTimetableError(""); setTimetableMessage("");
    try { const response = await apiFetch(`${API_URL}/admin/timetable`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...timetableForm, subject_id: Number(timetableForm.subject_id) }) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not save slot."); setTimetableMessage(data.message); setTimetableForm({ ...timetableForm, notes: "" }); await loadTimetable(); await loadAdminInsights(); }
    catch (err) { setTimetableError(err.message); }
  };
  const deleteTimetableSlot = async (id) => {
    if (!window.confirm("Delete this lab timetable slot?")) return;
    try { const response = await apiFetch(`${API_URL}/admin/timetable/${id}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not delete slot."); setTimetableMessage(data.message); await loadTimetable(); await loadAdminInsights(); } catch (err) { setTimetableError(err.message); }
  };
  const uploadExperimentResources = async (experimentId) => {
    if (!experimentResourceFiles.length) return;
    setResourceUploading(true);
    try {
      for (const file of experimentResourceFiles) { const form = new FormData(); form.append("file", file); const response = await apiFetch(`${API_URL}/faculty/experiments/${experimentId}/attachments`, { method: "POST", body: form }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || `Could not upload ${file.name}`); }
      setFacultyWorkflowMessage("Experiment published and resources attached."); setExperimentResourceFiles([]); await loadFacultySubjectWork(facultySubjectId);
    } catch (err) { setFacultyWorkflowError(err.message); } finally { setResourceUploading(false); }
  };
  const publishFacultyAnnouncement = async (event) => {
    event.preventDefault(); setFacultyWorkflowError(""); setFacultyWorkflowMessage("");
    try { const response = await apiFetch(`${API_URL}/faculty/subjects/${facultySubjectId}/announcements`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(announcementForm) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not publish announcement."); setFacultyWorkflowMessage(`${data.message} (${data.recipients} students notified.)`); setAnnouncementForm({ title: "", message: "" }); const list = await apiFetch(`${API_URL}/faculty/subjects/${facultySubjectId}/announcements`); const ld = await list.json(); setFacultyAnnouncements(ld.announcements || []); }
    catch (err) { setFacultyWorkflowError(err.message); }
  };
  const bulkGradeSelected = async () => {
    const grades = facultySubmissions.filter((sub) => bulkGradeDrafts[sub.id]?.selected && sub.status !== "graded").map((sub) => ({ submission_id: sub.id, marks_obtained: Number(bulkGradeDrafts[sub.id]?.marks), feedback: bulkGradeDrafts[sub.id]?.feedback || "" }));
    if (!grades.length) { setFacultyWorkflowError("Select at least one ungraded submission and enter marks."); return; }
    if (grades.some((g) => !String(bulkGradeDrafts[g.submission_id]?.marks ?? "").trim() || !Number.isFinite(g.marks_obtained) || g.marks_obtained < 0 || g.marks_obtained > Number(facultySubmissions.find(x => x.id === g.submission_id)?.max_marks))) { setFacultyWorkflowError("One or more marks are invalid or exceed the maximum marks."); return; }
    try { const response = await apiFetch(`${API_URL}/faculty/subjects/${facultySubjectId}/bulk-grade`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ grades }) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Bulk grading failed."); setFacultyWorkflowMessage(data.message); setBulkGradeDrafts({}); await loadFacultySubjectWork(facultySubjectId); }
    catch (err) { setFacultyWorkflowError(err.message); }
  };

  // ---------------- ADMIN: BULK PDF ACCOUNT IMPORT ----------------

  const previewBulkPdf = async () => {
    setBulkError(""); setBulkMessage(""); setBulkPreview(null);
    if (!bulkPdfFile) { setBulkError("Choose a PDF file first."); return; }
    const formData = new FormData(); formData.append("file", bulkPdfFile);
    setBulkLoading(true);
    try {
      const response = await apiFetch(`${API_URL}/admin/users/preview-pdf?role=${bulkRole}`, { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not read the PDF.");
      setBulkPreview(data);
      if (!data.valid_count) setBulkError("No valid accounts were found. Check the PDF columns and row errors below.");
    } catch (err) { setBulkError(err.message); }
    finally { setBulkLoading(false); }
  };

  const importBulkPdf = async () => {
    if (!bulkPreview?.rows?.length) return;
    const validRows = bulkPreview.rows.filter((row) => row.valid);
    if (!validRows.length) { setBulkError("There are no valid rows to import."); return; }
    setBulkLoading(true); setBulkError(""); setBulkMessage("");
    try {
      const response = await apiFetch(`${API_URL}/admin/users/import-pdf`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: bulkRole, rows: validRows }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Bulk import failed.");
      setBulkMessage(`${data.created_count} account(s) created. ${data.skipped_count} skipped. Temporary password: ${data.temporary_password}. Users must change it after signing in.`);
      setBulkPreview(null); setBulkPdfFile(null);
      await loadUsers();
    } catch (err) { setBulkError(err.message); }
    finally { setBulkLoading(false); }
  };

  const submitPasswordChange = async (event) => {
    event.preventDefault(); setPasswordChangeError("");
    if (passwordChangeForm.new_password.length < 8) { setPasswordChangeError("Your new password must contain at least 8 characters."); return; }
    if (passwordChangeForm.new_password !== passwordChangeForm.confirm_password) { setPasswordChangeError("The new passwords do not match."); return; }
    setPasswordChangeLoading(true);
    try {
      const response = await apiFetch(`${API_URL}/auth/change-password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current_password: passwordChangeForm.current_password, new_password: passwordChangeForm.new_password }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not update password.");
      setMustChangePassword(false); setPasswordChangeForm({ current_password: "", new_password: "", confirm_password: "" });
      if (data.access_token) setToken(data.access_token);
      setCurrentUser((user) => ({ ...user, must_change_password: false }));
      setAdminMessage(data.message || "Password updated successfully.");
    } catch (err) { setPasswordChangeError(err.message); }
    finally { setPasswordChangeLoading(false); }
  };

  // ---------------- ADMIN: CREATE ACCOUNT ----------------

  const handleCreateUser = async (e) => {
    e.preventDefault();

    setAdminError("");
    setAdminMessage("");

    if (
      !userForm.email.trim() ||
      !userForm.password ||
      !userForm.full_name.trim()
    ) {
      setAdminError("Please complete all required fields.");
      return;
    }

    if (userForm.password.length < 6) {
      setAdminError("Password must contain at least 6 characters.");
      return;
    }

    if (!userForm.department || !userForm.academic_year || !userForm.semester) {
      setAdminError("Please select the department, academic year and semester.");
      return;
    }

    const validSemesters = ACADEMIC_YEARS[userForm.academic_year] || [];
    if (!validSemesters.includes(Number(userForm.semester))) {
      setAdminError("Please select a valid semester for the chosen academic year.");
      return;
    }

    const availableSpecialisations = DEPARTMENT_SPECIALISATIONS[userForm.department] || [];
    if (availableSpecialisations.length > 0 && !userForm.specialisation) {
      setAdminError("Please select a specialisation for the chosen department.");
      return;
    }

    if (userForm.role === "student" && (!userForm.roll_number.trim() || !userForm.division.trim())) {
      setAdminError("Students require a roll number and division.");
      return;
    }

    setCreatingUser(true);

    try {
      const response = await apiFetch(API_URL + "/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: userForm.email.trim(),
          password: userForm.password,
          role: userForm.role,
          full_name: userForm.full_name.trim(),
          roll_number: userForm.role === "student"
            ? userForm.roll_number.trim()
            : null,
          department: userForm.department,
          specialisation: userForm.specialisation || null,
          academic_year: userForm.academic_year,
          semester: Number(userForm.semester),
          division: userForm.role === "student"
            ? userForm.division.trim().toUpperCase()
            : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not create account.");
      }

      setAdminMessage(
        `Account created successfully for ${userForm.full_name}.`
      );

      setUserForm(emptyUserForm);
      setShowCreateForm(false);

      await Promise.all([
        loadUsers(),
        loadSubjectData(),
      ]);

    } catch (err) {
      setAdminError(err.message);

    } finally {
      setCreatingUser(false);
    }
  };

  // ---------------- ADMIN: ACTIVATE / DEACTIVATE ----------------

  const toggleUserStatus = async (user) => {
    const newStatus = !user.is_active;

    const confirmed = window.confirm(
      `Are you sure you want to ${
        newStatus ? "activate" : "deactivate"
      } ${user.full_name || user.username}?`
    );

    if (!confirmed) return;

    setAdminError("");
    setAdminMessage("");

    try {
      const response = await apiFetch(
        `${API_URL}/admin/users/${user.id}/status?is_active=${newStatus}`,
        {
          method: "PATCH",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not update account status.");
      }

      setAdminMessage(
        `${user.full_name || user.username} has been ${
          newStatus ? "activated" : "deactivated"
        }.`
      );

      await Promise.all([
        loadUsers(),
        loadSubjectData(),
      ]);

    } catch (err) {
      setAdminError(err.message);
    }
  };

  // ---------------- ADMIN: UPDATE EMAIL ----------------

  const updateUserEmail = async (user) => {
    const newEmail = window.prompt(
      `Enter the new email address for ${user.full_name || user.username}:`,
      user.email || ""
    );

    if (newEmail === null) return;

    if (!newEmail.trim() || !newEmail.includes("@")) {
      setAdminError("Please enter a valid email address.");
      return;
    }

    setAdminError("");
    setAdminMessage("");

    try {
      const response = await apiFetch(
        `${API_URL}/admin/users/${user.id}/email`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: newEmail.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not update email.");
      }

      setAdminMessage("Email address updated successfully.");
      await loadUsers();

    } catch (err) {
      setAdminError(err.message);
    }
  };

  // ---------------- HOD: CREATE SUBJECT ----------------

  const handleCreateSubject = async (e) => {
    e.preventDefault();

    setSubjectError("");
    setSubjectMessage("");

    const additionalDivisions = subjectForm.additional_divisions
      .split(",")
      .map((division) => division.trim().toUpperCase())
      .filter(Boolean);
    const selectedDivisions = [...new Set([
      ...subjectForm.divisions,
      ...additionalDivisions,
    ])];

    if (
      !subjectForm.subject_name.trim() ||
      !subjectForm.subject_code.trim() ||
      !subjectForm.department ||
      !subjectForm.academic_year ||
      !subjectForm.semester ||
      selectedDivisions.length === 0 ||
      !subjectForm.faculty_id
    ) {
      setSubjectError("Please complete all subject details and select at least one division.");
      return;
    }

    const validSemesters = ACADEMIC_YEARS[subjectForm.academic_year] || [];
    if (!validSemesters.includes(Number(subjectForm.semester))) {
      setSubjectError("Please select a valid semester for the chosen academic year.");
      return;
    }

    const subjectSpecialisations = DEPARTMENT_SPECIALISATIONS[subjectForm.department] || [];
    if (subjectSpecialisations.length > 0 && !subjectForm.specialisation) {
      setSubjectError("Please select a specialisation for the chosen department.");
      return;
    }

    setCreatingSubject(true);

    try {
      const response = await apiFetch(API_URL + "/admin/subjects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject_name: subjectForm.subject_name.trim(),
          subject_code: subjectForm.subject_code.trim(),
          department: subjectForm.department,
          specialisation: subjectForm.specialisation || null,
          academic_year: subjectForm.academic_year,
          semester: Number(subjectForm.semester),
          divisions: selectedDivisions,
          faculty_id: Number(subjectForm.faculty_id),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not create subject.");
      }

      setSubjectMessage(
        "Subject created and faculty assigned successfully."
      );

      setSubjectForm(emptySubjectForm);
      setShowSubjectForm(false);

      await loadSubjectData();

    } catch (err) {
      setSubjectError(err.message);

    } finally {
      setCreatingSubject(false);
    }
  };

  // ---------------- HOD: CHANGE SUBJECT FACULTY ----------------

  const startFacultyEdit = (subject) => {
    setSubjectError("");
    setSubjectMessage("");

    setEditingFacultySubjectId(subject.id);
    setSelectedFacultyId(String(subject.faculty_id));
  };

  const cancelFacultyEdit = () => {
    setEditingFacultySubjectId(null);
    setSelectedFacultyId("");
  };

  const saveFacultyAssignment = async (subject) => {
    if (!selectedFacultyId) {
      setSubjectError("Please select a faculty member.");
      return;
    }

    setSubjectError("");
    setSubjectMessage("");
    setUpdatingFaculty(true);

    try {
      const response = await apiFetch(
        `${API_URL}/admin/subjects/${subject.id}/faculty`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            faculty_id: Number(selectedFacultyId),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not change faculty.");
      }

      setSubjectMessage(
        `Faculty updated for ${subject.subject_name}.`
      );

      cancelFacultyEdit();
      await loadSubjectData();

    } catch (err) {
      setSubjectError(err.message);

    } finally {
      setUpdatingFaculty(false);
    }
  };

  // ---------------- HOD: DELETE SUBJECT ----------------

  const deleteSubject = async (subject) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${subject.subject_name} (${subject.subject_code})?`
    );

    if (!confirmed) return;

    setSubjectError("");
    setSubjectMessage("");

    try {
      const response = await apiFetch(
        `${API_URL}/admin/subjects/${subject.id}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not delete subject.");
      }

      setSubjectMessage(
        `${subject.subject_name} deleted successfully.`
      );

      await loadSubjectData();

    } catch (err) {
      setSubjectError(err.message);
    }
  };

  // ---------------- PYTHON LAB ----------------

  const launchPythonLab = async () => {
    setLaunchingLab(true);
    setPythonStatus("STARTING");
    setLabMessage("Creating your Python environment...");

    try {
      const response = await apiFetch(
        API_URL + "/labs/python/start",
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to start Python lab");
      }

      setActiveLabId(data.lab_id);
      setPythonStatus("RUNNING");
      setLabMessage("Python environment is starting...");

      await new Promise((resolve) => setTimeout(resolve, 3000));

      setLabMessage("Environment ready! Opening lab...");

      const labWindow = window.open(data.lab_url, "_blank");

      if (!labWindow) {
        setLabMessage("Please allow pop-ups for CloudLabX.");
        return;
      }

      window.labWindow = labWindow;

    } catch (err) {
      setPythonStatus("READY");
      setLabMessage(err.message);

    } finally {
      setLaunchingLab(false);
    }
  };

  const endPythonLab = async () => {
    if (!activeLabId) return;

    try {
      const response = await apiFetch(
        API_URL + "/labs/python/" + activeLabId,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to end Python lab");
      }

      setActiveLabId(null);
      setPythonStatus("READY");

      if (window.labWindow && !window.labWindow.closed) {
        window.labWindow.close();
        window.labWindow = null;
      }

      setLabMessage(
        "Python lab ended successfully. Resources released."
      );

    } catch (err) {
      setLabMessage(err.message);
    }
  };

  // ---------------- WEB DEVELOPMENT LAB ----------------

  const launchWebLab = async () => {
    setLaunchingLab(true);
    setWebStatus("STARTING");

    setLabMessage(
      "Creating your Web Development environment..."
    );

    const editorWindow = window.open("about:blank", "_blank");
    const previewWindow = window.open("about:blank", "_blank");

    if (editorWindow) window.webEditorWindow = editorWindow;
    if (previewWindow) window.webPreviewWindow = previewWindow;

    try {
      const response = await apiFetch(
        API_URL + "/labs/web/start",
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to start Web Development lab"
        );
      }

      setWebLabId(data.lab_id);
      setWebEditorUrl(data.editor_url);
      setWebPreviewUrl(data.preview_url);

      setLabMessage(
        "Web Development environment is starting..."
      );

      let editorReady = false;

      for (let attempt = 0; attempt < 20; attempt++) {
        try {
          await fetch(data.editor_url, {
            mode: "no-cors",
            cache: "no-store",
          });

          editorReady = true;
          break;

        } catch {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }

      if (!editorReady) {
        throw new Error(
          "Web Development environment took too long to start."
        );
      }

      setWebStatus("RUNNING");
      setLabMessage("Environment ready! Opening your workspace...");

      if (editorWindow && !editorWindow.closed) {
        editorWindow.location.href = data.editor_url;
      }

      await new Promise((resolve) => setTimeout(resolve, 1500));

      if (previewWindow && !previewWindow.closed) {
        previewWindow.location.href = data.preview_url;
      }

      if (!editorWindow || !previewWindow) {
        setLabMessage(
          "Environment ready. Please allow pop-ups for CloudLabX."
        );
      }

    } catch (err) {
      setWebStatus("READY");
      setLabMessage(err.message);

      if (editorWindow && !editorWindow.closed) editorWindow.close();
      if (previewWindow && !previewWindow.closed) previewWindow.close();

      window.webEditorWindow = null;
      window.webPreviewWindow = null;

    } finally {
      setLaunchingLab(false);
    }
  };

  const endWebLab = async () => {
    if (!webLabId) return;

    try {
      const response = await apiFetch(
        API_URL + "/labs/web/" + webLabId,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to end Web Development lab"
        );
      }

      setWebLabId(null);
      setWebEditorUrl("");
      setWebPreviewUrl("");
      setWebStatus("READY");

      if (window.webEditorWindow && !window.webEditorWindow.closed) {
        window.webEditorWindow.close();
        window.webEditorWindow = null;
      }

      if (window.webPreviewWindow && !window.webPreviewWindow.closed) {
        window.webPreviewWindow.close();
        window.webPreviewWindow = null;
      }

      setLabMessage(
        "Web Development lab ended successfully. Resources released."
      );

    } catch (err) {
      setLabMessage(err.message);
    }
  };

  // ---------------- DEVOPS LAB ----------------

  const launchDevOpsLab = async () => {
    setDevopsLaunching(true);
    setDevopsStatus("STARTING");

    const editorWindow = window.open("about:blank", "_blank");

    if (editorWindow) {
      editorWindow.document.write(`
        <html>
          <head><title>CloudLabX DevOps Lab</title></head>
          <body style="font-family:Arial;text-align:center;padding-top:100px;">
            <h2>Starting DevOps Lab...</h2>
            <p>Please wait while your environment is being prepared.</p>
          </body>
        </html>
      `);

      window.devopsEditorWindow = editorWindow;
    }

    try {
      const response = await apiFetch(
        API_URL + "/labs/devops/start",
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to start DevOps lab");
      }

      setDevopsLabId(data.lab_id);
      setDevopsEditorUrl(data.editor_url);
      setDevopsJenkinsUrl(data.jenkins_url);

      if (
        window.devopsEditorWindow &&
        !window.devopsEditorWindow.closed
      ) {
        window.devopsEditorWindow.location.href = data.editor_url;
      }

      setDevopsStatus("RUNNING");

    } catch (err) {
      if (
        window.devopsEditorWindow &&
        !window.devopsEditorWindow.closed
      ) {
        window.devopsEditorWindow.close();
        window.devopsEditorWindow = null;
      }

      setDevopsStatus("READY");
      setLabMessage(err.message);

    } finally {
      setDevopsLaunching(false);
    }
  };

  const endDevOpsLab = async () => {
    if (!devopsLabId) return;

    try {
      const response = await apiFetch(
        API_URL + "/labs/devops/" + devopsLabId,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to end DevOps lab");
      }

      setDevopsLabId(null);
      setDevopsEditorUrl("");
      setDevopsJenkinsUrl("");
      setDevopsStatus("READY");

      if (
        window.devopsEditorWindow &&
        !window.devopsEditorWindow.closed
      ) {
        window.devopsEditorWindow.close();
        window.devopsEditorWindow = null;
      }

      setLabMessage(
        "DevOps lab ended successfully. Resources released."
      );

    } catch (err) {
      setLabMessage(err.message);
    }
  };

  const requestPasswordReset = async (event) => {
    event.preventDefault(); setResetError(""); setResetMessage(""); setResetLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: resetEmail.trim() }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not request a reset code.");
      setResetMessage(data.message || "If the address belongs to an active account, a code has been sent.");
    } catch (err) { setResetError(err.message); } finally { setResetLoading(false); }
  };
  const completePasswordReset = async (event) => {
    event.preventDefault(); setResetError(""); setResetMessage("");
    if (resetNewPassword.length < 8) { setResetError("Use at least 8 characters for your new password."); return; }
    if (resetNewPassword !== resetConfirmPassword) { setResetError("The passwords do not match."); return; }
    setResetLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/reset-password`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: resetEmail.trim(), otp: resetOtp.trim(), new_password: resetNewPassword }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not reset password.");
      setResetMessage(data.message || "Password reset. You can now sign in."); setMessage(data.message || "Password reset. You can now sign in."); setResetOtp(""); setResetNewPassword(""); setResetConfirmPassword(""); setAuthView("login");
    } catch (err) { setResetError(err.message); } finally { setResetLoading(false); }
  };

  const loadAdminInsights = async (authToken = token) => {
    if (!authToken) return;
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [a, l] = await Promise.all([fetch(`${API_URL}/admin/analytics`, { headers }), fetch(`${API_URL}/admin/audit-logs?limit=100`, { headers })]);
      if (a.ok) setAdminAnalytics(await a.json()); if (l.ok) { const data = await l.json(); setAuditLogs(data.logs || []); }
      const tr = await fetch(`${API_URL}/admin/timetable`, { headers }); if (tr.ok) { const td = await tr.json(); setTimetableSlots(td.slots || []); }
    } catch { /* dashboard's core workflows remain available */ }
  };
  const testEmailConfiguration = async () => {
    setAdminError(""); setAdminMessage("");
    try {
      const response = await apiFetch(`${API_URL}/admin/email/test`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Email test failed.");
      setAdminMessage(data.message || "Test email sent. Check Inbox and Spam/Junk.");
    } catch (err) { setAdminError(err.message); }
  };

  const exportAdminReport = async () => {
    try {
      const response = await apiFetch(`${API_URL}/admin/reports/submissions.csv`);
      if (!response.ok) { const data = await response.json(); throw new Error(data.detail || "Export failed."); }
      const blob = await response.blob(); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "cloudlabx-submissions.csv"; a.click(); URL.revokeObjectURL(url);
    } catch (err) { setAdminError(err.message); }
  };

  // ---------------- LOGIN ----------------

  async function handleSubmit() {
    setMessage("");
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter your username/email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(API_URL + "/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
          department: loginDepartment || null,
          academic_year: loginAcademicYear || null,
          semester: loginSemester ? Number(loginSemester) : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to sign in.");
      }

      if (!data.access_token) {
        throw new Error(
          "The server did not return a login token. Please try again."
        );
      }

      const receivedUser = data.user || {
        username: data.username || username.trim(),
        role: data.role || "student",
      };
      const user = {
        ...receivedUser,
        role: String(receivedUser.role || "").trim().toLowerCase(),
      };

      if (!["hod_admin", "student", "faculty"].includes(user.role)) {
        throw new Error(
          `Your account has an unsupported role (${receivedUser.role || "not set"}). Please contact HOD/Admin.`
        );
      }

      // Complete authentication first. Loading an empty faculty subject list
      // must not be treated as a failed login.
      setToken(data.access_token);
      setCurrentUser(user);
      setMustChangePassword(Boolean(user.must_change_password));
      setPassword("");
      setError("");

      // Temporary-password accounts must reach the password-change screen
      // before any dashboard data is requested.
      if (!user.must_change_password) {
        if (user.role === "hod_admin") {
          setAdminTab("overview");
          await Promise.all([
            loadUsers(data.access_token),
            loadSubjectData(data.access_token),
            loadAdminInsights(data.access_token),
          ]);
        } else if (user.role === "student" || user.role === "faculty") {
          await loadAssignedSubjects(data.access_token, user.role);
          if (user.role === "student") await loadStudentOverview(data.access_token);
        }
      }

    } catch (err) {
      setError(err.message || "Unable to connect to CloudLabX.");

    } finally {
      setLoading(false);
    }
  }

  // ---------------- LOGOUT ----------------

  function logout() {
    setToken(null);
    setCurrentUser(null);
    setMustChangePassword(false);
    setPasswordChangeForm({ current_password: "", new_password: "", confirm_password: "" });
    setBulkPreview(null); setBulkPdfFile(null); setBulkError(""); setBulkMessage("");
    setLoginDepartment("");
    setLoginAcademicYear("");
    setLoginSemester("");

    setMessage("");
    setError("");
    setLabMessage("");

    setUsers([]);
    setAssignedSubjects([]);
    setAssignedSubjectsError("");
    setSelectedStudentSubject(null);
    setStudentExperiments([]);
    setSelectedExperiment(null);
    setExperimentWorkspace(null);
    setExperimentWork("");
    setExperimentSubmissionUrl("");
    setStudentWorkflowError("");
    setExperimentActionMessage("");
    setAdminError("");
    setAdminMessage("");
    setUserForm(emptyUserForm);
    setShowCreateForm(false);
    setAdminTab("overview");

    setSubjects([]);
    setFacultyMembers([]);
    setSubjectError("");
    setSubjectMessage("");
    setSubjectForm(emptySubjectForm);
    setShowSubjectForm(false);
    setEditingFacultySubjectId(null);
    setSelectedFacultyId("");

    setActiveLabId(null);
    setPythonStatus("READY");

    setWebLabId(null);
    setWebEditorUrl("");
    setWebPreviewUrl("");
    setWebStatus("READY");

    setDevopsLabId(null);
    setDevopsEditorUrl("");
    setDevopsJenkinsUrl("");
    setDevopsStatus("READY");

    if (window.labWindow && !window.labWindow.closed) {
      window.labWindow.close();
    }

    if (window.webEditorWindow && !window.webEditorWindow.closed) {
      window.webEditorWindow.close();
    }

    if (window.webPreviewWindow && !window.webPreviewWindow.closed) {
      window.webPreviewWindow.close();
    }

    if (window.devopsEditorWindow && !window.devopsEditorWindow.closed) {
      window.devopsEditorWindow.close();
    }
  }

  // ---------------- FIRST LOGIN PASSWORD CHANGE ----------------
  if (loggedInUser && mustChangePassword) {
    return <div className={`dashboard-page theme-${theme}`}><style>{DASHBOARD_COMPACT_STYLES}</style><main className="dashboard-content" style={{ maxWidth: 620, paddingTop: "9vh" }}><div className="lab-card" style={{ padding: 30 }}><div className="dashboard-label">ACCOUNT SECURITY</div><h1 style={{ marginTop: 10 }}>{currentUser?.must_change_password ? "Set your new password" : "Change your password"}</h1><p style={{ opacity: .72, lineHeight: 1.6 }}>Enter your current password, then choose a new personal password for your CloudLabX account.</p><form onSubmit={submitPasswordChange}><div className="input-group"><label>CURRENT PASSWORD</label><input type="password" autoComplete="current-password" required value={passwordChangeForm.current_password} onChange={(e) => setPasswordChangeForm({ ...passwordChangeForm, current_password: e.target.value })} /></div><div className="input-group"><label>NEW PASSWORD</label><input type="password" autoComplete="new-password" minLength={8} required value={passwordChangeForm.new_password} onChange={(e) => setPasswordChangeForm({ ...passwordChangeForm, new_password: e.target.value })} /></div><div className="input-group"><label>CONFIRM NEW PASSWORD</label><input type="password" autoComplete="new-password" minLength={8} required value={passwordChangeForm.confirm_password} onChange={(e) => setPasswordChangeForm({ ...passwordChangeForm, confirm_password: e.target.value })} /></div>{passwordChangeError && <div className="error-message">{passwordChangeError}</div>}<button className="main-button" type="submit" disabled={passwordChangeLoading}>{passwordChangeLoading ? "Updating…" : "Save new password →"}</button><button className="launch-button" type="button" style={{ marginLeft: 10 }} onClick={logout}>Logout</button></form></div></main></div>;
  }

  // ---------------- HOD / ADMIN DASHBOARD ----------------

  if (loggedInUser && currentUser?.role === "hod_admin") {
    const students = users.filter((user) => user.role === "student");
    const faculty = users.filter((user) => user.role === "faculty");
    const activeUsers = users.filter((user) => user.is_active);
    const adminAccountQuery = adminAccountSearch.trim().toLowerCase();
    const adminSubjectQuery = adminSubjectSearch.trim().toLowerCase();
    const searchedAdminUsers = users.filter((user) => String(user.role || "").toLowerCase() === accountRoleFilter && [user.full_name,user.username,user.email,user.roll_number,user.department,user.specialisation,user.academic_year,user.semester,user.division].some(value => String(value ?? "").toLowerCase().includes(adminAccountQuery)));
    const searchedAdminSubjects = subjects.filter(subject => [subject.subject_name,subject.subject_code,subject.department,subject.specialisation,subject.academic_year,subject.semester,subject.faculty_name,subject.divisions,subject.division].some(value => String(value ?? "").toLowerCase().includes(adminSubjectQuery)));

    const activeFaculty = facultyMembers.filter((member) => member.is_active);

    // HOD/Admin is the authority for faculty allocation. Show every active
    // faculty account; a faculty member may be assigned across specialisations,
    // academic years, or semesters when the HOD decides it is appropriate.
    const facultyMatchesSubject = (member) => Boolean(member && member.is_active);
    const subjectFacultyOptions = activeFaculty;

    return (
      <div className={`dashboard-page theme-${theme}`}>
        <style>{DASHBOARD_COMPACT_STYLES}</style>
        <nav className="dashboard-nav">
          <div className="nav-brand">
            <div className="brand-symbol">CLX</div>
            <div>CloudLabX</div>
          </div>

          <div className="nav-center">ADMINISTRATION PORTAL</div>

          <div className="nav-user">
            <div className="user-avatar">H</div>
            <span>{loggedInUser}</span>
            <ThemeAndNotifications theme={theme} onToggleTheme={toggleTheme} token={token} />
            <button className="launch-button" type="button" onClick={testEmailConfiguration}>Test email</button>
            <button className="launch-button" type="button" onClick={() => { setPasswordChangeError(""); setPasswordChangeForm({ current_password: "", new_password: "", confirm_password: "" }); setMustChangePassword(true); }}>Change password</button>
            <button className="logout-button" onClick={logout}>
              Logout
            </button>
          </div>
        </nav>

        <main className="dashboard-content">
          <section className="dashboard-header">
            <div>
              <div className="dashboard-label">
                HOD / ADMIN CONSOLE
              </div>

              <h1>
                Welcome back,{" "}
                <span>{currentUser.full_name || loggedInUser}</span>
              </h1>

              <p>
                Manage students, faculty, subjects and academic
                organization across CloudLabX.
              </p>
            </div>

            <div className="system-status">
              <span className="status-dot"></span>
              ADMINISTRATOR ACCESS
            </div>
          </section>

          <div
            className="admin-dashboard-tabs"
            role="tablist"
            aria-label="Administration sections"
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              margin: "8px 0 26px",
              padding: "8px",
              borderRadius: "14px",
              background: "rgba(255,255,255,0.035)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {[
              ["overview", "Overview"],
              ["accounts", "Accounts"],
              ["bulk", "Bulk PDF Import"],
              ["subjects", "Subjects & Faculty"],
              ["analytics", "Analytics & Reports"],
              ["audit", "Audit log"],
              ["timetable", "Lab timetable"],
            ].map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={adminTab === tab}
                onClick={() => setAdminTab(tab)}
                style={{
                  border: adminTab === tab ? "1px solid rgba(168,139,255,0.65)" : "1px solid transparent",
                  background: adminTab === tab ? "rgba(168,139,255,0.16)" : "transparent",
                  color: adminTab === tab ? "#e9ddff" : "inherit",
                  borderRadius: "10px",
                  padding: "11px 17px",
                  cursor: "pointer",
                  fontWeight: adminTab === tab ? 700 : 500,
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ---------------- DASHBOARD OVERVIEW ---------------- */}

          <section style={{ display: adminTab === "overview" ? "block" : "none" }}>
            <div className="section-heading">
              <h2>Dashboard overview</h2>
              <span>ADMINISTRATION</span>
            </div>

            <div className="lab-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "14px" }}>
              <div className="lab-card">
                <div className="lab-icon">US</div>
                <h3>{users.length}</h3>
                <p>Total registered accounts</p>
              </div>

              <div className="lab-card">
                <div className="lab-icon">ST</div>
                <h3>{students.length}</h3>
                <p>Student accounts</p>
              </div>

              <div className="lab-card">
                <div className="lab-icon">FC</div>
                <h3>{faculty.length}</h3>
                <p>Faculty accounts</p>
              </div>

              <div className="lab-card">
                <div className="lab-icon">AC</div>
                <h3>{activeUsers.length}</h3>
                <p>Active accounts</p>
              </div>

              <div className="lab-card">
                <div className="lab-icon">SB</div>
                <h3>{subjects.length}</h3>
                <p>Created subjects</p>
              </div>
            </div>
          </section>

          <section style={{ display: adminTab === "analytics" ? "block" : "none" }}>
            <div className="section-heading"><h2>Institution analytics</h2><button className="launch-button" onClick={exportAdminReport}>Export submissions CSV ↓</button></div>
            <div className="lab-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(175px,1fr))" }}>
              <div className="lab-card"><div className="lab-icon">EX</div><h3>{adminAnalytics?.experiments ?? "—"}</h3><p>Experiments created</p></div>
              <div className="lab-card"><div className="lab-icon">SB</div><h3>{adminAnalytics?.subjects ?? subjects.length}</h3><p>Subjects</p></div>
              <div className="lab-card"><div className="lab-icon">SU</div><h3>{adminAnalytics?.submissions?.submitted ?? 0}</h3><p>Awaiting grading</p></div>
              <div className="lab-card"><div className="lab-icon">FC</div><h3>{adminAnalytics?.users?.faculty?.active ?? 0}</h3><p>Active faculty</p></div>
              <div className="lab-card"><div className="lab-icon">AC</div><h3>{adminAnalytics?.users?.student?.active ?? activeUsers.filter(x=>x.role==="student").length}</h3><p>Active students</p></div>
            </div>
            <div className="lab-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", marginTop: 16 }}>
              <div className="lab-card"><h3>Student distribution by department</h3>{(adminAnalytics?.students_by_department || []).map((item) => { const max = Math.max(1,...(adminAnalytics?.students_by_department || []).map(x=>x.total)); return <div key={item.label} style={{ margin: "14px 0" }}><div style={{ display:"flex",justifyContent:"space-between",gap:8,fontSize:13 }}><span>{item.label}</span><strong>{item.total}</strong></div><div style={{ height:9,background:"rgba(148,163,184,.18)",borderRadius:20,overflow:"hidden",marginTop:6 }}><div style={{ width:`${item.total/max*100}%`,height:"100%",background:"linear-gradient(90deg,#6366f1,#22c55e)",borderRadius:20 }} /></div></div>})}{!(adminAnalytics?.students_by_department || []).length && <p>No student data yet.</p>}</div>
              <div className="lab-card"><h3>Submission activity · last 12 weeks</h3>{(adminAnalytics?.submission_trend || []).map(item => { const max=Math.max(1,...(adminAnalytics?.submission_trend || []).map(x=>x.total)); return <div key={item.period} style={{display:"grid",gridTemplateColumns:"70px 1fr 28px",gap:8,alignItems:"center",margin:"12px 0"}}><small>{item.period}</small><div style={{height:9,background:"rgba(148,163,184,.18)",borderRadius:20,overflow:"hidden"}}><div style={{width:`${item.total/max*100}%`,height:"100%",background:"linear-gradient(90deg,#0ea5e9,#6366f1)"}} /></div><strong>{item.total}</strong></div>})}{!(adminAnalytics?.submission_trend || []).length && <p>No submission activity in this period.</p>}</div>
              <div className="lab-card"><h3>Platform activity · last 30 days</h3>{(adminAnalytics?.admin_activity || []).map(item=><div key={item.action} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:"1px solid rgba(148,163,184,.14)"}}><span>{String(item.action).replaceAll("_"," ")}</span><strong>{item.total}</strong></div>)}{!(adminAnalytics?.admin_activity || []).length && <p>No administrative activity yet.</p>}</div>
            </div>
            <div className="lab-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", marginTop: 16 }}><div className="lab-card"><h3>{adminAnalytics?.timetable_slots ?? 0}</h3><p>Scheduled lab slots</p></div><div className="lab-card"><h3>{adminAnalytics?.announcements ?? 0}</h3><p>Faculty announcements</p></div><div className="lab-card"><h3>{adminAnalytics?.users?.faculty?.active ?? 0}</h3><p>Active faculty</p></div></div>
          </section>
          <section style={{ display: adminTab === "timetable" ? "block" : "none" }}>
            <div className="section-heading"><h2>Lab timetable management</h2><span>ACADEMIC SCHEDULING</span></div>
            {timetableError && <div className="error-message">{timetableError}</div>}{timetableMessage && <div className="success-message">{timetableMessage}</div>}
            <div className="lab-card" style={{marginBottom:16}}><h3>Create a lab slot</h3><form onSubmit={saveTimetableSlot}>
              <div className="input-group"><label>SUBJECT / FACULTY</label><select required value={timetableForm.subject_id} onChange={e=>setTimetableForm({...timetableForm,subject_id:e.target.value})}><option value="">Select assigned subject</option>{subjects.map(x=><option key={x.id} value={x.id}>{x.subject_name} · {x.subject_code} · {x.faculty_name || "Faculty not assigned"} · {x.academic_year} / Sem {x.semester}</option>)}</select></div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:12}}><div className="input-group"><label>DAY</label><select value={timetableForm.day_of_week} onChange={e=>setTimetableForm({...timetableForm,day_of_week:e.target.value})}>{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(d=><option key={d}>{d}</option>)}</select></div><div className="input-group"><label>START</label><input type="time" required value={timetableForm.start_time} onChange={e=>setTimetableForm({...timetableForm,start_time:e.target.value})}/></div><div className="input-group"><label>END</label><input type="time" required value={timetableForm.end_time} onChange={e=>setTimetableForm({...timetableForm,end_time:e.target.value})}/></div><div className="input-group"><label>LAB / ROOM</label><input value={timetableForm.room} onChange={e=>setTimetableForm({...timetableForm,room:e.target.value})} placeholder="e.g. Lab 204"/></div></div>
              <div className="input-group"><label>NOTES (OPTIONAL)</label><input value={timetableForm.notes} onChange={e=>setTimetableForm({...timetableForm,notes:e.target.value})} placeholder="Practical session, batch details..."/></div><button className="main-button" type="submit">Add timetable slot →</button>
            </form></div>
            <div className="lab-card" style={{overflowX:"auto"}}><div className="section-heading"><h3>Scheduled lab sessions</h3><button className="launch-button" onClick={loadTimetable}>Refresh</button></div>{timetableLoading ? "Loading timetable..." : <table className="clx-data-table"><thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Faculty</th><th>Room</th><th>Group</th><th></th></tr></thead><tbody>{timetableSlots.map(slot=><tr key={slot.id}><td>{slot.day_of_week}</td><td>{slot.start_time}–{slot.end_time}</td><td>{slot.subject_name} ({slot.subject_code})</td><td>{slot.faculty_name}</td><td>{slot.room || "—"}</td><td>{slot.academic_year} · Sem {slot.semester} · {slot.divisions || slot.division || "All"}</td><td><button className="launch-button" onClick={()=>deleteTimetableSlot(slot.id)}>Delete</button></td></tr>)}{!timetableSlots.length && <tr><td colSpan="7">No timetable slots created yet.</td></tr>}</tbody></table>}</div>
          </section>

          <section style={{ display: adminTab === "audit" ? "block" : "none" }}>
            <div className="section-heading"><h2>Recent activity</h2><button className="launch-button" onClick={() => loadAdminInsights()}>Refresh</button></div>
            <div className="lab-card" style={{ overflowX: "auto" }}><table className="clx-data-table"><thead><tr><th>Time</th><th>Actor</th><th>Role</th><th>Action</th><th>Details</th></tr></thead><tbody>{auditLogs.length ? auditLogs.map((log)=><tr key={log.id}><td>{log.created_at}</td><td>{log.actor_name || "System"}</td><td>{log.actor_role}</td><td>{log.action}</td><td>{log.details ? (() => { try { return Object.entries(JSON.parse(log.details)).map(([key, value]) => `${key.replaceAll("_", " ")}: ${value}`).join(" · ") || "—"; } catch { return log.details; } })() : `${log.entity_type || "—"} ${log.entity_id || ""}`}</td></tr>) : <tr><td colSpan="5">No activity recorded yet.</td></tr>}</tbody></table></div>
          </section>

          {/* ---------------- ACCOUNT MANAGEMENT ---------------- */}

          <section style={{ display: adminTab === "accounts" ? "block" : "none" }}>
            <div className="section-heading">
              <h2>Account management</h2>

              <button
                className="launch-button"
                onClick={() => {
                  setShowCreateForm(!showCreateForm);
                  setAdminError("");
                  setAdminMessage("");
                }}
              >
                {showCreateForm ? "Close Form" : "+ Create Account"}
              </button>
            </div>

            {showCreateForm && (
              <div className="lab-card" style={{ marginBottom: "25px" }}>
                <h3>Create a new account</h3>

                <p>
                  Create login credentials for a student or faculty member.
                </p>

                <form onSubmit={handleCreateUser}>
                  <div className="input-group">
                    <label>ACCOUNT TYPE</label>

                    <select
                      value={userForm.role}
                      onChange={(e) =>
                        setUserForm({
                          ...userForm,
                          role: e.target.value,
                        })
                      }
                    >
                      <option value="student">Student</option>
                      <option value="faculty">Faculty</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label>FULL NAME *</label>

                    <input
                      type="text"
                      placeholder="Enter full name"
                      value={userForm.full_name}
                      onChange={(e) =>
                        setUserForm({
                          ...userForm,
                          full_name: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>EMAIL ADDRESS *</label>

                    <input
                      type="email"
                      placeholder="Enter email address"
                      value={userForm.email}
                      onChange={(e) =>
                        setUserForm({
                          ...userForm,
                          email: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>TEMPORARY PASSWORD *</label>

                    <input
                      type="password"
                      placeholder="Minimum 6 characters"
                      value={userForm.password}
                      onChange={(e) =>
                        setUserForm({
                          ...userForm,
                          password: e.target.value,
                        })
                      }
                      minLength={6}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>DEPARTMENT *</label>
                    <select
                      value={userForm.department}
                      onChange={(e) => setUserForm({
                        ...userForm,
                        department: e.target.value,
                        specialisation: "",
                      })}
                      required
                    >
                      {Object.keys(DEPARTMENT_SPECIALISATIONS).map((department) => (
                        <option key={department} value={department}>{department}</option>
                      ))}
                    </select>
                  </div>

                  {(DEPARTMENT_SPECIALISATIONS[userForm.department] || []).length > 0 && (
                    <div className="input-group">
                      <label>SPECIALISATION *</label>
                      <select
                        value={userForm.specialisation}
                        onChange={(e) => setUserForm({ ...userForm, specialisation: e.target.value })}
                        required
                      >
                        <option value="">Select specialisation</option>
                        {DEPARTMENT_SPECIALISATIONS[userForm.department].map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="input-group">
                    <label>ACADEMIC YEAR *</label>
                    <select
                      value={userForm.academic_year}
                      onChange={(e) => setUserForm({
                        ...userForm,
                        academic_year: e.target.value,
                        semester: "",
                      })}
                      required
                    >
                      <option value="">Select academic year</option>
                      {Object.keys(ACADEMIC_YEARS).map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group">
                    <label>SEMESTER *</label>
                    <select
                      value={userForm.semester}
                      onChange={(e) => setUserForm({ ...userForm, semester: e.target.value })}
                      required
                      disabled={!userForm.academic_year}
                    >
                      <option value="">Select semester</option>
                      {(ACADEMIC_YEARS[userForm.academic_year] || []).map((semester) => (
                        <option key={semester} value={semester}>Semester {semester}</option>
                      ))}
                    </select>
                  </div>

                  {userForm.role === "student" && (
                    <>
                      <div className="input-group">
                        <label>ROLL NUMBER *</label>
                        <input
                          type="text"
                          placeholder="Enter roll number"
                          value={userForm.roll_number}
                          onChange={(e) => setUserForm({ ...userForm, roll_number: e.target.value })}
                          required
                        />
                      </div>

                      <div className="input-group">
                        <label>DIVISION *</label>
                        <input
                          type="text"
                          placeholder="For example: A"
                          value={userForm.division}
                          onChange={(e) => setUserForm({ ...userForm, division: e.target.value.toUpperCase() })}
                          required
                        />
                      </div>
                    </>
                  )}

                  <button
                    className="main-button"
                    type="submit"
                    disabled={creatingUser}
                  >
                    {creatingUser ? "Creating Account..." : "Create Account"}
                  </button>
                </form>
              </div>
            )}
          </section>

          {adminError && (
            <div className="error-message">{adminError}</div>
          )}

          {adminMessage && (
            <div className="success-message">{adminMessage}</div>
          )}

          {/* ---------------- BULK PDF ACCOUNT IMPORT ---------------- */}
          <section style={{ display: adminTab === "bulk" ? "block" : "none" }}>
            <div className="section-heading"><div><h2>Bulk account registration</h2><p style={{ opacity: .72 }}>Upload a table-based PDF to create student or faculty accounts in one step.</p></div></div>
            <div className="lab-card" style={{ width: "100%", boxSizing: "border-box" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "16px" }}>
                <div className="input-group"><label>ACCOUNT TYPE</label><select value={bulkRole} onChange={(e) => { setBulkRole(e.target.value); setBulkPreview(null); setBulkError(""); }}><option value="student">Students</option><option value="faculty">Faculty</option></select></div>
                <div className="input-group"><label>UPLOAD PDF</label><input type="file" accept="application/pdf,.pdf" onChange={(e) => { setBulkPdfFile(e.target.files?.[0] || null); setBulkPreview(null); setBulkError(""); }} /></div>
              </div>
              <p style={{ opacity: .72, fontSize: "13px", lineHeight: 1.6 }}>Columns: Serial Number, Name, Roll Number, Email ID, Department, Specialisation, Year, Semester, Division and Temporary Password. For students, Roll Number, Year, Semester and Division are required. For faculty, Roll Number and Division may be blank, and year/semester are optional because teaching allocations are assigned separately.</p>
              <p style={{ opacity: .72, fontSize: "13px" }}>Student email domain: <strong>@dypatil.edu</strong> · Faculty email domain: <strong>@rait.ac.in</strong></p>
              <button className="main-button" type="button" onClick={previewBulkPdf} disabled={bulkLoading || !bulkPdfFile}>{bulkLoading ? "Reading PDF…" : "Preview PDF records →"}</button>
              {bulkError && <div className="error-message" style={{ marginTop: 14 }}>{bulkError}</div>}
              {bulkMessage && <div className="success-message" style={{ marginTop: 14 }}>{bulkMessage}</div>}
            </div>
            {bulkPreview && <div className="lab-card" style={{ marginTop: 18, width: "100%", boxSizing: "border-box" }}>
              <div className="section-heading"><div><h3>Import preview</h3><p>{bulkPreview.valid_count} valid · {bulkPreview.invalid_count} need attention · {bulkPreview.total} total</p></div><button className="main-button" type="button" onClick={importBulkPdf} disabled={bulkLoading || bulkPreview.valid_count === 0}>{bulkLoading ? "Importing…" : `Create ${bulkPreview.valid_count} accounts`}</button></div>
              <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 920, textAlign: "left" }}><thead><tr>{["#", "Name", "Roll number", "Email", "Department / Specialisation", "Year / Semester", "Division", "Validation"].map((h) => <th key={h} style={{ padding: 10, borderBottom: "1px solid rgba(255,255,255,.14)" }}>{h}</th>)}</tr></thead><tbody>{bulkPreview.rows.map((row, index) => <tr key={`${row.email}-${index}`}><td style={{ padding: 10 }}>{row.serial}</td><td style={{ padding: 10 }}>{row.name}</td><td style={{ padding: 10 }}>{row.roll_number || "—"}</td><td style={{ padding: 10 }}>{row.email}</td><td style={{ padding: 10 }}>{row.department}{row.specialisation ? ` · ${row.specialisation}` : ""}</td><td style={{ padding: 10 }}>{row.academic_year || "—"} / {row.semester || "—"}</td><td style={{ padding: 10 }}>{row.division || "—"}</td><td style={{ padding: 10, color: row.valid ? "#65dca0" : "#ff9999", fontSize: 12 }}>{row.valid ? "Ready" : row.errors.join("; ")}</td></tr>)}</tbody></table></div>
              <p style={{ opacity: .7, fontSize: 12, marginTop: 14 }}>Only valid rows will be imported. Existing email addresses and duplicate rows are skipped. Scanned/image-only PDFs are not supported; upload a text-based PDF exported from a spreadsheet.</p>
            </div>}
          </section>

          {/* ---------------- REGISTERED ACCOUNTS ---------------- */}

          <section style={{ display: adminTab === "accounts" ? "block" : "none" }}>
            <div className="section-heading">
              <div>
                <h2>Registered accounts</h2>
                <p style={{ marginTop: "5px", opacity: 0.7 }}>View and manage student and faculty accounts separately.</p>
              </div>
              <button
                className="launch-button"
                onClick={() => loadUsers()}
                disabled={usersLoading}
              >
                {usersLoading ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", margin: "18px 0 22px" }}>
              {[{ key: "student", label: `Students (${users.filter((u) => String(u.role || "").toLowerCase() === "student").length})` }, { key: "faculty", label: `Faculty (${users.filter((u) => String(u.role || "").toLowerCase() === "faculty").length})` }].map((tab) => (
                <button key={tab.key} type="button" className="launch-button" onClick={() => setAccountRoleFilter(tab.key)} aria-pressed={accountRoleFilter === tab.key} style={{ border: accountRoleFilter === tab.key ? "1px solid rgba(168,139,255,0.8)" : "1px solid rgba(255,255,255,0.14)", background: accountRoleFilter === tab.key ? "rgba(168,139,255,0.16)" : "transparent", color: accountRoleFilter === tab.key ? "#e9ddff" : "inherit" }}>
                  {tab.label}
                </button>
              ))}
            </div>
            <DashboardSearch value={adminAccountSearch} onChange={setAdminAccountSearch} placeholder={`Search ${accountRoleFilter === "student" ? "students" : "faculty"} by name, username, email, roll number or department…`} resultCount={searchedAdminUsers.length} />

            {usersLoading && users.length === 0 ? (
              <div className="lab-card">
                Loading registered accounts...
              </div>
            ) : searchedAdminUsers.length === 0 ? (
              <div className="lab-card">
                No {accountRoleFilter === "student" ? "student" : "faculty"} accounts found.
              </div>
            ) : (
              <div
                style={{
                  overflowX: "auto",
                  width: "100%",
                  borderRadius: "12px",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "850px",
                    background: "rgba(255,255,255,0.03)",
                    textAlign: "left",
                  }}
                >
                  <thead>
                    <tr>
                      {[
                        "Name",
                        "Username",
                        "Email",
                        "Role",
                        "Academic Details",
                        "Status",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          style={{
                            padding: "15px",
                            borderBottom: "1px solid rgba(255,255,255,0.15)",
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {searchedAdminUsers.map((user) => (
                      <tr key={user.id}>
                        <td style={{ padding: "15px" }}>
                          {user.full_name || "—"}
                        </td>

                        <td style={{ padding: "15px" }}>
                          {user.username}
                        </td>

                        <td style={{ padding: "15px" }}>
                          {user.email || "Not assigned"}
                        </td>

                        <td style={{ padding: "15px" }}>
                          {user.role}
                        </td>

                        <td style={{ padding: "15px" }}>
                          <div>{user.department || "—"}</div>
                          {user.specialisation && <small>{user.specialisation}</small>}
                          <div>{user.academic_year || "—"} / Semester {user.semester || "—"}</div>
                          {user.role === "student" && <div>Division {user.division || "—"}</div>}
                        </td>

                        <td style={{ padding: "15px" }}>
                          <span
                            style={{
                              color: user.is_active ? "#65dca0" : "#ff8585",
                            }}
                          >
                            {user.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td style={{ padding: "15px" }}>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            <button
                              className="launch-button"
                              onClick={() => updateUserEmail(user)}
                            >
                              Update Email
                            </button>

                            <button
                              className="launch-button"
                              onClick={() => toggleUserStatus(user)}
                              disabled={user.id === currentUser.id}
                            >
                              {user.is_active ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ---------------- SUBJECT MANAGEMENT ---------------- */}

          <section style={{ display: adminTab === "subjects" ? "block" : "none" }}>
            <div className="section-heading">
              <h2>Subject management</h2>

              <button
                className="launch-button"
                onClick={() => {
                  setShowSubjectForm(!showSubjectForm);
                  setSubjectError("");
                  setSubjectMessage("");
                }}
              >
                {showSubjectForm ? "Close Form" : "+ Create Subject"}
              </button>
            </div>

            {subjectError && (
              <div className="error-message">
                {subjectError}
              </div>
            )}

            {subjectMessage && (
              <div className="success-message">
                {subjectMessage}
              </div>
            )}
            <DashboardSearch value={adminSubjectSearch} onChange={setAdminSubjectSearch} placeholder="Search subjects by name, code, faculty, department or semester…" resultCount={searchedAdminSubjects.length} />

            {showSubjectForm && (
              <div className="lab-card" style={{ marginBottom: "25px" }}>
                <h3>Create a new subject</h3>

                <p>
                  Create a subject and assign it to a faculty member,
                  academic year and division.
                </p>

                <form onSubmit={handleCreateSubject}>
                  <div className="input-group">
                    <label>SUBJECT NAME *</label>

                    <input
                      type="text"
                      placeholder="For example: Cloud Computing"
                      value={subjectForm.subject_name}
                      onChange={(e) =>
                        setSubjectForm({
                          ...subjectForm,
                          subject_name: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>SUBJECT CODE *</label>

                    <input
                      type="text"
                      placeholder="For example: CC601"
                      value={subjectForm.subject_code}
                      onChange={(e) =>
                        setSubjectForm({
                          ...subjectForm,
                          subject_code: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>DEPARTMENT *</label>
                    <select
                      value={subjectForm.department}
                      onChange={(e) => setSubjectForm({
                        ...subjectForm,
                        department: e.target.value,
                        specialisation: "",
                        faculty_id: "",
                        divisions: [],
                      })}
                      required
                    >
                      {Object.keys(DEPARTMENT_SPECIALISATIONS).map((department) => (
                        <option key={department} value={department}>{department}</option>
                      ))}
                    </select>
                  </div>

                  {(DEPARTMENT_SPECIALISATIONS[subjectForm.department] || []).length > 0 && (
                    <div className="input-group">
                      <label>SPECIALISATION *</label>
                      <select
                        value={subjectForm.specialisation}
                        onChange={(e) => setSubjectForm({ ...subjectForm, specialisation: e.target.value, faculty_id: "", divisions: [] })}
                        required
                      >
                        <option value="">Select specialisation</option>
                        {DEPARTMENT_SPECIALISATIONS[subjectForm.department].map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="input-group">
                    <label>ACADEMIC YEAR *</label>
                    <select
                      value={subjectForm.academic_year}
                      onChange={(e) => setSubjectForm({
                        ...subjectForm,
                        academic_year: e.target.value,
                        semester: "",
                        faculty_id: "",
                        divisions: [],
                      })}
                      required
                    >
                      <option value="">Select academic year</option>
                      {Object.keys(ACADEMIC_YEARS).map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group">
                    <label>SEMESTER *</label>
                    <select
                      value={subjectForm.semester}
                      onChange={(e) => setSubjectForm({ ...subjectForm, semester: e.target.value, faculty_id: "" })}
                      required
                      disabled={!subjectForm.academic_year}
                    >
                      <option value="">Select semester</option>
                      {(ACADEMIC_YEARS[subjectForm.academic_year] || []).map((semester) => (
                        <option key={semester} value={semester}>Semester {semester}</option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group">
                    <label>DIVISIONS * (SELECT ALL THAT APPLY)</label>
                    {(() => {
                      const availableDivisions = [...new Set(users
                        .filter((u) => u.role === "student"
                          && u.department === subjectForm.department
                          && (u.specialisation || "") === (subjectForm.specialisation || "")
                          && u.academic_year === subjectForm.academic_year
                          && Number(u.semester) === Number(subjectForm.semester)
                          && u.division)
                        .map((u) => String(u.division).toUpperCase()))].sort();
                      return availableDivisions.length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", margin: "8px 0 12px" }}>
                          {availableDivisions.map((division) => (
                            <label key={division} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <input
                                type="checkbox"
                                checked={subjectForm.divisions.includes(division)}
                                onChange={(e) => setSubjectForm({
                                  ...subjectForm,
                                  divisions: e.target.checked
                                    ? [...subjectForm.divisions, division]
                                    : subjectForm.divisions.filter((item) => item !== division),
                                })}
                              />
                              Division {division}
                            </label>
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: "6px 0 10px" }}>No student divisions exist for this academic group yet. Enter divisions below.</p>
                      );
                    })()}
                    <input
                      type="text"
                      placeholder="Add other divisions, comma-separated (e.g. A, B, C)"
                      value={subjectForm.additional_divisions}
                      onChange={(e) => setSubjectForm({ ...subjectForm, additional_divisions: e.target.value })}
                    />
                    <small>Selected divisions and any additional divisions will be saved under one subject.</small>
                  </div>

                  <div className="input-group">
                    <label>ASSIGN FACULTY *</label>

                    <select
                      value={subjectForm.faculty_id}
                      onChange={(e) =>
                        setSubjectForm({
                          ...subjectForm,
                          faculty_id: e.target.value,
                        })
                      }
                      required
                    >
                      <option value="">Select faculty member</option>

                      {subjectFacultyOptions.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.full_name || member.username}
                          {" — "}
                          {member.email || "No email"}
                        </option>
                      ))}
                    </select>

                    {subjectFacultyOptions.length === 0 && (
                      <p>No active faculty accounts are available. Create or activate a faculty account first.</p>
                    )}
                  </div>

                  <button
                    className="main-button"
                    type="submit"
                    disabled={creatingSubject || subjectFacultyOptions.length === 0}
                  >
                    {creatingSubject
                      ? "Creating Subject..."
                      : "Create Subject"}
                  </button>
                </form>
              </div>
            )}

            {/* EXISTING SUBJECTS */}

            <div className="section-heading">
              <h2>Existing subjects</h2>

              <button
                className="launch-button"
                onClick={() => loadSubjectData()}
                disabled={subjectsLoading}
              >
                {subjectsLoading ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>

            {subjectsLoading && subjects.length === 0 ? (
              <div className="lab-card">
                Loading subjects...
              </div>
            ) : subjects.length === 0 ? (
              <div className="lab-card">
                No subjects have been created yet.
              </div>
            ) : (
              <div
                style={{
                  overflowX: "auto",
                  width: "100%",
                  borderRadius: "12px",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "950px",
                    background: "rgba(255,255,255,0.03)",
                    textAlign: "left",
                  }}
                >
                  <thead>
                    <tr>
                      {[
                        "Subject",
                        "Code",
                        "Department / Specialisation",
                        "Academic Group",
                        "Divisions",
                        "Faculty",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          style={{
                            padding: "15px",
                            borderBottom: "1px solid rgba(255,255,255,0.15)",
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {searchedAdminSubjects.map((subject) => (
                      <tr key={subject.id}>
                        <td style={{ padding: "15px" }}>
                          {subject.subject_name}
                        </td>

                        <td style={{ padding: "15px" }}>
                          {subject.subject_code}
                        </td>

                        <td style={{ padding: "15px" }}>
                          <div>{subject.department || "—"}</div>
                          <small>{subject.specialisation || "No specialisation"}</small>
                        </td>

                        <td style={{ padding: "15px" }}>
                          {subject.academic_year} / Semester {subject.semester || "—"}
                        </td>

                        <td style={{ padding: "15px" }}>
                          {(subject.divisions || (subject.division ? subject.division.split(",").map((x) => x.trim()) : [])).join(", ") || "—"}
                        </td>

                        <td style={{ padding: "15px" }}>
                          {editingFacultySubjectId === subject.id ? (
                            <select
                              value={selectedFacultyId}
                              onChange={(e) =>
                                setSelectedFacultyId(e.target.value)
                              }
                              style={{ minWidth: "190px" }}
                            >
                              <option value="">Select faculty</option>

                              {activeFaculty.filter((member) =>
                                facultyMatchesSubject(member)
                              ).map((member) => (
                                <option key={member.id} value={member.id}>
                                  {member.full_name || member.username}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div>
                              <div>
                                {subject.faculty_name || "Not assigned"}
                              </div>

                              <small>
                                {subject.faculty_email || ""}
                              </small>
                            </div>
                          )}
                        </td>

                        <td style={{ padding: "15px" }}>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            {editingFacultySubjectId === subject.id ? (
                              <>
                                <button
                                  className="launch-button"
                                  onClick={() =>
                                    saveFacultyAssignment(subject)
                                  }
                                  disabled={updatingFaculty}
                                >
                                  {updatingFaculty ? "Saving..." : "Save"}
                                </button>

                                <button
                                  className="launch-button"
                                  onClick={cancelFacultyEdit}
                                  disabled={updatingFaculty}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                className="launch-button"
                                onClick={() => startFacultyEdit(subject)}
                              >
                                Change Faculty
                              </button>
                            )}

                            <button
                              className="launch-button"
                              onClick={() => deleteSubject(subject)}
                            >
                              Delete Subject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ---------------- ADMIN INFORMATION ---------------- */}

          <section className="dashboard-info" style={{ display: adminTab === "overview" ? "grid" : "none" }}>
            <div className="info-item">
              <div className="info-icon">◈</div>

              <div>
                <strong>Account Administration</strong>
                <small>
                  Create and manage student and faculty accounts.
                </small>
              </div>
            </div>

            <div className="info-item">
              <div className="info-icon">+</div>

              <div>
                <strong>Academic Organization</strong>
                <small>
                  Organize subjects by department, specialisation, semester and multiple divisions.
                </small>
              </div>
            </div>

            <div className="info-item">
              <div className="info-icon">↻</div>

              <div>
                <strong>Faculty Allocation</strong>
                <small>
                  Assign and manage faculty members for each subject.
                </small>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ---------------- FACULTY ACADEMIC DASHBOARD ----------------

  if (loggedInUser && currentUser?.role === "faculty") {
    const activeSubject = assignedSubjects.find((subject) => subject.id === facultySubjectId);
    const uniqueValues = (values) => [...new Set(values.filter((value) => value !== null && value !== undefined && String(value).trim() !== ""))].sort((a, b) => String(a).localeCompare(String(b)));
    const filteredFacultySubjects = assignedSubjects.filter((subject) =>
      (!facultyFilters.department || subject.department === facultyFilters.department) &&
      (!facultyFilters.specialisation || subject.specialisation === facultyFilters.specialisation) &&
      (!facultyFilters.academic_year || subject.academic_year === facultyFilters.academic_year) &&
      (!facultyFilters.semester || String(subject.semester) === facultyFilters.semester) &&
      (!facultyFilters.division || (subject.divisions || []).includes(facultyFilters.division)) &&
      [subject.subject_name,subject.subject_code,subject.department,subject.specialisation,subject.academic_year,subject.semester,(subject.divisions || []).join(" ")].some(value => String(value ?? "").toLowerCase().includes(facultySubjectSearch.trim().toLowerCase()))
    );
    return (
      <div className={`dashboard-page theme-${theme}`}>
        <style>{DASHBOARD_COMPACT_STYLES}</style>
        <nav className="dashboard-nav"><div className="nav-brand"><div className="brand-symbol">CLX</div><div>CloudLabX</div></div><div className="nav-center">FACULTY PORTAL</div><div className="nav-user"><div className="user-avatar">{(currentUser.full_name || loggedInUser).charAt(0).toUpperCase()}</div><span>{loggedInUser}</span><ThemeAndNotifications theme={theme} onToggleTheme={toggleTheme} token={token} /><button className="launch-button" type="button" onClick={() => { setPasswordChangeError(""); setPasswordChangeForm({ current_password: "", new_password: "", confirm_password: "" }); setMustChangePassword(true); }}>Change password</button><button className="logout-button" onClick={logout}>Logout</button></div></nav>
        <main className="dashboard-content">
          <section className="dashboard-header"><div><div className="dashboard-label">FACULTY CONSOLE</div><h1>Welcome back, <span>{currentUser.full_name || loggedInUser}</span></h1><p>Manage your assigned subjects across departments, academic years, semesters and divisions.</p></div><div className="system-status"><span className="status-dot"></span> FACULTY WORKSPACE</div></section>
          {facultySubjectId && <div className="lab-grid clx-summary-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", marginBottom: 16 }}><div className="lab-card"><h3>{facultyExperiments.length}</h3><p>Experiments</p></div><div className="lab-card"><h3>{facultySubmissions.length}</h3><p>Total submissions</p></div><div className="lab-card"><h3>{facultySubmissions.filter(x=>x.status === "graded").length}</h3><p>Graded</p></div><div className="lab-card"><h3>{facultySubmissions.filter(x=>x.status !== "graded").length}</h3><p>Pending review</p></div></div>}
          {!facultySubjectId ? <section>
            <div className="section-heading"><h2>My assigned subjects</h2><span>{filteredFacultySubjects.length} OF {assignedSubjects.length} SUBJECTS</span></div>
            <DashboardSearch value={facultySubjectSearch} onChange={setFacultySubjectSearch} placeholder="Search assigned subjects by name, code, department or semester…" resultCount={filteredFacultySubjects.length} />
            <div className="lab-card" style={{ marginBottom: 18, padding: "18px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 12 }}><strong>Filter academic groups</strong><button type="button" className="launch-button" onClick={() => setFacultyFilters({ department: "", specialisation: "", academic_year: "", semester: "", division: "" })}>Clear filters</button></div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12 }}>
                <div className="input-group"><label>DEPARTMENT</label><select value={facultyFilters.department} onChange={(e) => setFacultyFilters({ ...facultyFilters, department: e.target.value, specialisation: "" })}><option value="">All departments</option>{uniqueValues(assignedSubjects.map((x) => x.department)).map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
                <div className="input-group"><label>SPECIALISATION</label><select value={facultyFilters.specialisation} onChange={(e) => setFacultyFilters({ ...facultyFilters, specialisation: e.target.value })}><option value="">All specialisations</option>{uniqueValues(assignedSubjects.filter((x) => !facultyFilters.department || x.department === facultyFilters.department).map((x) => x.specialisation)).map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
                <div className="input-group"><label>ACADEMIC YEAR</label><select value={facultyFilters.academic_year} onChange={(e) => setFacultyFilters({ ...facultyFilters, academic_year: e.target.value })}><option value="">All years</option>{uniqueValues(assignedSubjects.map((x) => x.academic_year)).map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
                <div className="input-group"><label>SEMESTER</label><select value={facultyFilters.semester} onChange={(e) => setFacultyFilters({ ...facultyFilters, semester: e.target.value })}><option value="">All semesters</option>{uniqueValues(assignedSubjects.map((x) => String(x.semester))).map((v) => <option key={v} value={v}>Semester {v}</option>)}</select></div>
                <div className="input-group"><label>DIVISION</label><select value={facultyFilters.division} onChange={(e) => setFacultyFilters({ ...facultyFilters, division: e.target.value })}><option value="">All divisions</option>{uniqueValues(assignedSubjects.flatMap((x) => x.divisions || [])).map((v) => <option key={v} value={v}>Division {v}</option>)}</select></div>
              </div>
            </div>
            {assignedSubjectsLoading ? <div className="lab-card">Loading subjects...</div> : assignedSubjectsError ? <div className="error-message">{assignedSubjectsError}</div> : assignedSubjects.length === 0 ? <div className="lab-card">No subjects are assigned to your account.</div> : filteredFacultySubjects.length === 0 ? <div className="lab-card">No assigned subjects match these filters. Try clearing one or more filters.</div> :
              <div className="lab-grid">{filteredFacultySubjects.map((subject) => <div className="lab-card" key={subject.id}><div className="lab-icon">SB</div><h3>{subject.subject_name}</h3><p>{subject.subject_code}</p><div className="technology-list"><span>{subject.department}</span>{subject.specialisation && <span>{subject.specialisation}</span>}<span>{subject.academic_year}</span><span>Semester {subject.semester}</span><span>Divisions: {(subject.divisions || []).join(", ")}</span></div><button className="launch-button" onClick={() => { setFacultyDashboardTab("submissions"); loadFacultySubjectWork(subject.id); }}>Open subject <span>→</span></button></div>)}</div>}
          </section> : (
            <section>
              <div className="section-heading"><div><h2>{activeSubject?.subject_name || "Subject workspace"}</h2><p>{activeSubject?.subject_code || "Manage experiments and review student work"}</p></div><button className="launch-button" onClick={() => { setFacultySubjectId(null); setFacultyExperiments([]); setFacultySubmissions([]); }}>← Subjects</button></div>
              {facultyWorkflowError && <div className="error-message">{facultyWorkflowError}</div>}{facultyWorkflowMessage && <div className="success-message">{facultyWorkflowMessage}</div>}

              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", margin: "18px 0 24px", borderBottom: "1px solid rgba(255,255,255,.12)", paddingBottom: "14px" }}>
                {[{ id: "submissions", label: `Submissions (${facultySubmissions.length})` }, { id: "experiments", label: `Experiments (${facultyExperiments.length})` }, { id: "create", label: "+ Create experiment" }, { id: "announcements", label: "Announcements" }].map((tab) => <button key={tab.id} type="button" onClick={() => setFacultyDashboardTab(tab.id)} style={{ border: "1px solid rgba(255,255,255,.16)", borderRadius: "9px", padding: "10px 16px", cursor: "pointer", color: "#fff", background: facultyDashboardTab === tab.id ? "#2563eb" : "rgba(255,255,255,.06)", fontWeight: facultyDashboardTab === tab.id ? 700 : 500 }}>{tab.label}</button>)}
              </div>

              {facultyDashboardTab === "create" && <div className="lab-card" style={{ width: "100%", boxSizing: "border-box" }}>
                <h3 style={{ marginTop: 0 }}>Create an experiment</h3>
                <form onSubmit={createFacultyExperiment}>
                  <div className="input-group"><label>EXPERIMENT TITLE</label><input required value={facultyExperimentForm.title} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, title: e.target.value })} placeholder="e.g. Implement sorting algorithms" /></div>
                  <div className="input-group"><label>THEORY</label><textarea required rows={3} value={facultyExperimentForm.theory} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, theory: e.target.value })} style={{ width: "100%", boxSizing: "border-box" }} /></div>
                  <div className="input-group"><label>INSTRUCTIONS</label><textarea required rows={4} value={facultyExperimentForm.instructions} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, instructions: e.target.value })} style={{ width: "100%", boxSizing: "border-box" }} /></div>
                  <div className="input-group"><label>GRADING RUBRIC (OPTIONAL)</label><textarea rows={3} value={facultyExperimentForm.rubric_text} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, rubric_text: e.target.value })} placeholder={"Correctness: 40\nImplementation: 30\nOutput and explanation: 30"} style={{ width: "100%", boxSizing: "border-box" }} /><small>One criterion per line in “Criterion: marks” format. Points must total the maximum marks.</small></div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "14px" }}>
                    <div className="input-group"><label>SUBMISSION DEADLINE</label><input required type="datetime-local" value={facultyExperimentForm.deadline} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, deadline: e.target.value })} /></div>
                    <div className="input-group"><label>MAXIMUM MARKS</label><input required type="number" min="1" value={facultyExperimentForm.max_marks} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, max_marks: e.target.value })} /></div>
                    <div className="input-group"><label>WORKSPACE ENVIRONMENT</label><select value={facultyExperimentForm.environment_template} onChange={(e) => setFacultyExperimentForm({ ...facultyExperimentForm, environment_template: e.target.value })}><option value="python">Python · VS Code + Jupyter Notebooks</option><option value="web">Web Development · VS Code + Preview</option><option value="java">Java / C / C++ · Online Compiler</option><option value="sql">Database / SQL · Online SQLite Editor</option><option value="jupyter">AI / ML · Python Notebooks in VS Code</option><option value="devops">Linux / DevOps · VS Code + Terminal</option></select></div>
                  </div>
                  <div className="input-group"><label>ATTACH RESOURCES (OPTIONAL · UP TO 20 MB EACH)</label><input type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.zip,.py,.ipynb,.java,.c,.cpp,.html,.css,.js,.sql,.png,.jpg,.jpeg" onChange={e=>setExperimentResourceFiles(Array.from(e.target.files || []))}/>{experimentResourceFiles.length>0 && <small>{experimentResourceFiles.map(f=>f.name).join(" · ")}</small>}<small>PDFs, notes, datasets, starter code and images are supported.</small></div>
                  <button className="main-button" type="submit" disabled={facultyWorkflowLoading || resourceUploading}>{facultyWorkflowLoading || resourceUploading ? "Publishing..." : "Publish experiment →"}</button>
                </form>
              </div>}

              {facultyDashboardTab === "announcements" && <div className="lab-card"><h3>Send an announcement</h3><p>Students enrolled in this subject will receive an in-app notification.</p><form onSubmit={publishFacultyAnnouncement}><div className="input-group"><label>TITLE</label><input required maxLength={160} value={announcementForm.title} onChange={e=>setAnnouncementForm({...announcementForm,title:e.target.value})} placeholder="e.g. Lab session rescheduled"/></div><div className="input-group"><label>MESSAGE</label><textarea required rows={4} maxLength={4000} value={announcementForm.message} onChange={e=>setAnnouncementForm({...announcementForm,message:e.target.value})} placeholder="Write the announcement for your students..." style={{width:"100%",boxSizing:"border-box"}}/></div><button className="main-button" type="submit">Publish announcement →</button></form><div style={{marginTop:24}}><h3>Recent announcements</h3>{facultyAnnouncements.length ? facultyAnnouncements.map(item=><div key={item.id} style={{padding:"14px 0",borderBottom:"1px solid rgba(148,163,184,.16)"}}><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.created_at).toLocaleString()}</small></div>) : <p>No announcements for this subject yet.</p>}</div></div>}

              {facultyDashboardTab === "experiments" && <div>
                {facultyWorkflowLoading ? <div className="lab-card">Loading experiments...</div> : facultyExperiments.length === 0 ? <div className="lab-card">No experiments have been published for this subject yet.</div> :
                  <div style={{ display: "grid", gap: "12px" }}>{facultyExperiments.map((experiment) => <div className="lab-card" key={experiment.id} style={{ padding: "18px 22px" }}><div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}><div><h3 style={{ margin: "0 0 6px" }}>{experiment.title}</h3><p style={{ margin: 0, opacity: .72 }}>Due: {experiment.deadline ? new Date(experiment.deadline).toLocaleString() : "No deadline"}</p>{experiment.attachments?.length>0 && <div style={{marginTop:10}}>{experiment.attachments.map(file=><button key={file.id} className="launch-button" onClick={async()=>{const r=await apiFetch(`${API_URL}/experiments/attachments/${file.id}`);const blob=await r.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=file.original_name;a.click();URL.revokeObjectURL(url);}}>{file.original_name} ↓</button>)}</div>}</div><div style={{ textAlign: "right" }}><strong>{experiment.max_marks} marks</strong><p style={{ margin: "6px 0 0", opacity: .72 }}>{({ python: "Python · VS Code + Notebooks", web: "Web Development", java: "Java / C / C++ Online Compiler", sql: "SQLite / SQL Online Editor", jupyter: "AI / ML · Python Notebooks", devops: "Linux / DevOps" }[experiment.environment_template || "python"] || "Python")}</p></div></div></div>)}</div>}
              </div>}

              {facultyDashboardTab === "submissions" && <div>
                <DashboardSearch value={facultySubmissionSearch} onChange={setFacultySubmissionSearch} placeholder="Search submissions by student name, roll number, username or experiment…" resultCount={facultySubmissions.filter(sub => [sub.student_name,sub.roll_number,sub.username,sub.experiment_title,sub.status].some(value => String(value ?? "").toLowerCase().includes(facultySubmissionSearch.trim().toLowerCase()))).length} />
                {facultySubmissions.some(x=>x.status !== "graded") && <div className="lab-card" style={{marginBottom:14}}><div className="section-heading"><div><h3>Bulk grading</h3><p>Select multiple ungraded submissions, enter marks and optional feedback.</p></div><button className="main-button" onClick={bulkGradeSelected}>Save selected grades</button></div><div style={{display:"grid",gap:10}}>{facultySubmissions.filter(x=>x.status !== "graded" && [x.student_name,x.roll_number,x.username,x.experiment_title,x.status].some(value=>String(value ?? "").toLowerCase().includes(facultySubmissionSearch.trim().toLowerCase()))).map(sub=><div key={sub.id} style={{display:"grid",gridTemplateColumns:"auto minmax(130px,1fr) 110px minmax(150px,1.4fr)",gap:10,alignItems:"center",padding:"10px",borderRadius:10,background:"rgba(148,163,184,.07)"}}><input aria-label={`Select ${sub.student_name}`} type="checkbox" checked={Boolean(bulkGradeDrafts[sub.id]?.selected)} onChange={e=>setBulkGradeDrafts(v=>({...v,[sub.id]:{...(v[sub.id]||{}),selected:e.target.checked,marks:v[sub.id]?.marks ?? "",feedback:v[sub.id]?.feedback ?? ""}}))}/><span><strong>{sub.student_name}</strong><small style={{display:"block",opacity:.7}}>{sub.experiment_title}</small></span><input type="number" min="0" max={sub.max_marks} placeholder={`/${sub.max_marks}`} value={bulkGradeDrafts[sub.id]?.marks ?? ""} onChange={e=>setBulkGradeDrafts(v=>({...v,[sub.id]:{...(v[sub.id]||{}),marks:e.target.value}}))}/><input placeholder="Feedback (optional)" value={bulkGradeDrafts[sub.id]?.feedback ?? ""} onChange={e=>setBulkGradeDrafts(v=>({...v,[sub.id]:{...(v[sub.id]||{}),feedback:e.target.value}}))}/></div>)}</div></div>}
                {facultySubmissions.length === 0 ? <div className="lab-card">No student submissions yet.</div> : <div style={{ display: "grid", gap: "14px" }}>
                  {facultySubmissions.filter(sub => [sub.student_name,sub.roll_number,sub.username,sub.experiment_title,sub.status].some(value => String(value ?? "").toLowerCase().includes(facultySubmissionSearch.trim().toLowerCase()))).map((sub) => <article key={sub.id} className="lab-card" style={{ width: "100%", boxSizing: "border-box", padding: "18px 22px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                      <div><h3 style={{ margin: "0 0 5px" }}>{sub.student_name}</h3><p style={{ margin: 0, opacity: .68 }}>{sub.roll_number || sub.username} · {sub.experiment_title}</p></div>
                      <span style={{ padding: "6px 10px", borderRadius: "20px", background: sub.status === "graded" ? "rgba(34,197,94,.14)" : "rgba(59,130,246,.14)", color: sub.status === "graded" ? "#86efac" : "#93c5fd", fontSize: "12px", fontWeight: 700 }}>{String(sub.status || "submitted").toUpperCase()}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginTop: "16px", paddingTop: "14px", borderTop: "1px solid rgba(255,255,255,.1)" }}>
                      <div><small style={{ opacity: .65 }}>GRADE</small><div style={{ fontWeight: 700, marginTop: "3px" }}>{sub.marks_obtained ?? "—"} / {sub.max_marks}</div></div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        <button className="launch-button" onClick={() => viewFacultySubmissionFiles(sub)}>View code / files</button>
                        <button className="launch-button" title="Prepare the student's VS Code workspace for review" onClick={() => openFacultySubmissionWorkspace(sub)} disabled={Boolean(facultyWorkspaceLoading[sub.id])}>{facultyWorkspaceLoading[sub.id] ? "Preparing…" : "Prepare VS Code"}</button>
                        {facultyWorkspaceLinks[sub.id] && <a className="launch-button" href={facultyWorkspaceLinks[sub.id]} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Open workspace ↗</a>}
                        <button className="main-button" onClick={() => gradeFacultySubmission(sub)}>Grade / feedback</button>
                      </div>
                    </div>
                    <div style={{ marginTop: "12px", padding: "12px", borderRadius: "10px", background: "rgba(255,255,255,.035)", border: "1px solid rgba(148,163,184,.16)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "13px" }}>Student's written work / code</strong>
                        <span style={{ fontSize: "11px", opacity: .65 }}>{sub.submission_text ? `${sub.submission_text.length} characters` : "No text entered"}</span>
                      </div>
                      {sub.submission_text?.trim() ? <pre className="submission-code">{sub.submission_text}</pre> : <p style={{ margin: "8px 0 0", opacity: .7, fontSize: "12px" }}>The student did not enter code or written work in the CloudLabX submission box. Check the submitted project link or workspace files.</p>}
                    </div>
                    {sub.feedback && <p style={{ margin: "12px 0 0", opacity: .75 }}><strong>Feedback:</strong> {sub.feedback}</p>}
                    {sub.submission_url && <div style={{ marginTop: "12px", padding: "10px 12px", borderRadius: "10px", background: "rgba(255,255,255,.045)", overflowWrap: "anywhere" }}>
                      <small style={{ display: "block", opacity: .65, marginBottom: "5px" }}>STUDENT-PROVIDED PROJECT LINK</small>
                      {normalizeSubmissionUrl(sub.submission_url) ? <><a href={normalizeSubmissionUrl(sub.submission_url)} target="_blank" rel="noopener noreferrer">Open student's submitted project ↗</a><div style={{ fontSize: "11px", opacity: .65, marginTop: "5px" }}>{sub.submission_url}</div>{isGenericCompilerUrl(sub.submission_url) && <p style={{ color: "#fbbf24", fontSize: "12px", margin: "8px 0 0" }}>This is a general OneCompiler page, not a saved student program. Ask the student to use OneCompiler's Share option and submit the unique share link.</p>}</> : <span style={{ color: "#fca5a5" }}>This link does not appear to be a valid web address: {sub.submission_url}</span>}
                    </div>}
                  </article>)}
                </div>}
              </div>}

              {selectedFacultySubmission && <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.78)", display: "flex", justifyContent: "center", alignItems: "center", padding: "24px" }}>
                <div style={{ width: "min(1100px, 96vw)", maxHeight: "88vh", overflow: "auto", background: "#111827", color: "#f8fafc", border: "1px solid rgba(255,255,255,.15)", borderRadius: "16px", padding: "22px", boxSizing: "border-box" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", marginBottom: "16px" }}><div><h2 style={{ margin: 0 }}>Submitted code and files</h2><p style={{ margin: "6px 0 0", opacity: .75 }}>{selectedFacultySubmission.student_name} · {selectedFacultySubmission.experiment_title}</p></div><button className="launch-button" onClick={() => { setSelectedFacultySubmission(null); setFacultySubmissionFiles([]); }}>Close</button></div>
                  {facultySubmissionFilesLoading ? <p>Loading submitted files...</p> : facultySubmissionFilesError ? <div className="error-message">{facultySubmissionFilesError}</div> : <>
                    <p style={{ opacity: .75 }}>Read-only snapshot captured at submission. {facultySubmissionFiles.length} file(s).</p>
                    {facultySubmissionFiles.map((file, index) => <div key={`${file.path}-${index}`} style={{ marginBottom: "18px", border: "1px solid rgba(255,255,255,.14)", borderRadius: "10px", overflow: "hidden" }}><div style={{ padding: "10px 14px", background: "rgba(255,255,255,.07)", fontWeight: 600 }}>{file.path}</div><pre style={{ margin: 0, padding: "16px", maxHeight: "520px", overflow: "auto", whiteSpace: "pre", fontSize: "13px", lineHeight: 1.55, fontFamily: "Consolas, Monaco, monospace" }}>{file.content}</pre></div>)}
                  </>}
                </div>
              </div>}
            </section>
          )}
        </main>
      </div>
    );
  }

  // ---------------- STUDENT ACADEMIC DASHBOARD ----------------

  if (loggedInUser && currentUser?.role === "student") {
    const submittedCount = assignedSubjects.length;
    return (
      <div className={`dashboard-page theme-${theme}`}>
        <style>{DASHBOARD_COMPACT_STYLES}</style>
        <nav className="dashboard-nav">
          <div className="nav-brand"><div className="brand-symbol">CLX</div><div>CloudLabX</div></div>
          <div className="nav-center">STUDENT LABORATORY</div>
          <div className="nav-user">
            <div className="user-avatar">{(currentUser.full_name || loggedInUser).charAt(0).toUpperCase()}</div>
            <span>{loggedInUser}</span>
            <ThemeAndNotifications theme={theme} onToggleTheme={toggleTheme} token={token} />
            <button className="launch-button" type="button" onClick={() => { setPasswordChangeError(""); setPasswordChangeForm({ current_password: "", new_password: "", confirm_password: "" }); setMustChangePassword(true); }}>Change password</button>
            <button className="logout-button" onClick={logout}>Logout</button>
          </div>
        </nav>
        <main className="dashboard-content">
          <section className="dashboard-header">
            <div>
              <div className="dashboard-label">STUDENT CONSOLE</div>
              <h1>Welcome back, <span>{currentUser.full_name || loggedInUser}</span></h1>
              <p>{currentUser.department || "Department not assigned"}{currentUser.specialisation ? ` · ${currentUser.specialisation}` : ""} · {currentUser.academic_year || "Year not assigned"} · Semester {currentUser.semester || "—"} · Division {currentUser.division || "—"}</p>
            </div>
            <div className="system-status"><span className="status-dot"></span> ACADEMIC WORKSPACE</div>
          </section>

          <section className="clx-student-overview" style={{ marginBottom: 18 }}>
            <div className="lab-grid clx-summary-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
              <div className="lab-card"><div className="lab-icon">EX</div><h3>{studentOverview.total || 0}</h3><p>Published experiments</p></div><div className="lab-card"><div className="lab-icon">GR</div><h3>{studentOverview.graded || 0}</h3><p>Graded</p></div><div className="lab-card"><div className="lab-icon">SB</div><h3>{studentOverview.submitted || 0}</h3><p>Awaiting evaluation</p></div><div className="lab-card"><div className="lab-icon">PD</div><h3>{studentOverview.pending || 0}</h3><p>Pending / drafts</p></div>
            </div>
            {studentOverview.experiments?.length > 0 && <div className="lab-card" style={{ marginTop: 14 }}><div className="section-heading"><h2>Upcoming deadlines & recent results</h2><span>YOUR ACADEMIC WORK</span></div><div className="clx-deadline-list">{studentOverview.experiments.slice(0,6).map((item)=><div className="clx-deadline-row" key={item.experiment_id}><div><strong>{item.title}</strong><small>{item.subject_name} · {item.status ? item.status.toUpperCase() : "NOT STARTED"}</small></div><div className="clx-deadline-meta"><span>{item.deadline ? new Date(item.deadline).toLocaleString() : "No deadline"}</span>{item.status === "graded" && <b>{item.marks_obtained}/{item.max_marks}</b>}</div></div>)}</div></div>}
          </section>
          {selectedStudentSubject && <div className="lab-grid clx-summary-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", marginBottom: 18 }}><div className="lab-card"><h3>{studentExperiments.length}</h3><p>Total experiments</p></div><div className="lab-card"><h3>{studentExperiments.filter(x=>x.submission_status === "graded").length}</h3><p>Graded</p></div><div className="lab-card"><h3>{studentExperiments.filter(x=>x.submission_status === "submitted").length}</h3><p>Awaiting evaluation</p></div><div className="lab-card"><h3>{studentExperiments.filter(x=>!x.submission_status || x.submission_status === "draft").length}</h3><p>Pending / drafts</p></div></div>}
          {!selectedStudentSubject ? (
            <section>
              <div className="section-heading"><h2>My assigned subjects</h2><span>{assignedSubjects.length} SUBJECTS</span></div>
              <DashboardSearch value={studentSearch} onChange={setStudentSearch} placeholder="Search your subjects by name, code, faculty or semester…" resultCount={assignedSubjects.filter(subject => [subject.subject_name,subject.subject_code,subject.faculty_name,subject.department,subject.specialisation,subject.academic_year,subject.semester].some(value => String(value ?? "").toLowerCase().includes(studentSearch.trim().toLowerCase()))).length} />
              {assignedSubjectsLoading ? <div className="lab-card">Loading your subjects...</div> : assignedSubjectsError ? <div className="error-message">{assignedSubjectsError}</div> : assignedSubjects.length === 0 ? <div className="lab-card">No subjects are assigned to your registered academic group. Please contact your HOD/Admin.</div> : (
                <div className="lab-grid">
                  {assignedSubjects.filter(subject => [subject.subject_name,subject.subject_code,subject.faculty_name,subject.department,subject.specialisation,subject.academic_year,subject.semester].some(value => String(value ?? "").toLowerCase().includes(studentSearch.trim().toLowerCase()))).map((subject) => (
                    <div className="lab-card" key={subject.id}>
                      <div className="lab-icon">SB</div><h3>{subject.subject_name}</h3><p>{subject.subject_code}</p>
                      <div className="technology-list"><span>{subject.department}</span>{subject.specialisation && <span>{subject.specialisation}</span>}<span>{subject.academic_year}</span><span>Semester {subject.semester}</span><span>Division {currentUser.division}</span></div>
                      <p>Faculty: {subject.faculty_name || "Not assigned"}</p>
                      <button className="launch-button" onClick={() => loadStudentExperiments(subject)}>View Experiments <span>→</span></button>
                    </div>
                  ))}
                  {assignedSubjects.filter(subject => [subject.subject_name,subject.subject_code,subject.faculty_name,subject.department,subject.specialisation,subject.academic_year,subject.semester].some(value => String(value ?? "").toLowerCase().includes(studentSearch.trim().toLowerCase()))).length === 0 && <div className="lab-card">No subjects match “{studentSearch}”. Try another search.</div>}
                </div>
              )}
            </section>
          ) : (
            <section>
              <div className="section-heading">
                <div><h2>{selectedStudentSubject.subject_name}</h2><p>{selectedStudentSubject.subject_code} · Experiments assigned by your faculty</p></div>
                <button className="launch-button" onClick={() => { setSelectedStudentSubject(null); setStudentExperiments([]); setSelectedExperiment(null); }}>← Back to Subjects</button>
              </div>
              {studentWorkflowError && <div className="error-message">{studentWorkflowError}</div>}
              {!studentExperimentsLoading && studentExperiments.length > 0 && (
                <div className="lab-grid" style={{ marginBottom: "18px" }}>
                  {[
                    ["Total", studentExperiments.length],
                    ["Not started", studentExperiments.filter((item) => !item.submission_status).length],
                    ["Drafts", studentExperiments.filter((item) => item.submission_status === "draft").length],
                    ["Submitted", studentExperiments.filter((item) => item.submission_status === "submitted").length],
                    ["Graded", studentExperiments.filter((item) => item.submission_status === "graded").length],
                  ].map(([label, count]) => <div className="lab-card" key={label} style={{ padding: "16px" }}><small style={{ opacity: 0.7 }}>{label.toUpperCase()}</small><h2 style={{ margin: "6px 0 0" }}>{count}</h2></div>)}
                </div>
              )}
              {studentExperimentsLoading ? <div className="lab-card">Loading experiments...</div> : studentExperiments.length === 0 ? <div className="lab-card">No published experiments are available for this subject yet.</div> : (
                <div className="student-experiment-browser">
                  <div className="experiment-picker-row">
                    <div className="experiment-picker-copy">
                      <span className="dashboard-label">EXPERIMENTS</span>
                      <strong>{studentExperiments.length} available</strong>
                      <small>Choose one experiment to view its instructions and submit your work.</small>
                    </div>
                    <select className="experiment-picker" value={selectedExperiment?.id || ""} onChange={(event) => {
                      const chosen = studentExperiments.find((item) => String(item.id) === event.target.value);
                      if (chosen) openStudentExperiment(chosen);
                      else { setSelectedExperiment(null); setExperimentWorkspace(null); }
                    }}>
                      <option value="">Select an experiment…</option>
                      {studentExperiments.map((experiment, index) => <option key={experiment.id} value={experiment.id}>{`${String(index + 1).padStart(2, "0")} · ${experiment.title} — ${getSubmissionLabel(experiment.submission_status)}`}</option>)}
                    </select>
                  </div>
                  {!selectedExperiment ? (
                    <div className="experiment-empty-state"><div className="experiment-empty-icon">⌄</div><strong>No experiment selected</strong><span>Select an experiment from the dropdown to see its details.</span></div>
                  ) : (() => {
                    const deadlinePassed = isDeadlinePassed(selectedExperiment.deadline);
                    return <article className="student-experiment-detail experiment-workspace-panel">
                      <div className="experiment-panel-heading">
                        <div><span className="dashboard-label">SELECTED EXPERIMENT</span><h3>{selectedExperiment.title}</h3><p>{getSubmissionLabel(selectedExperiment.submission_status)} · {selectedExperiment.max_marks} marks</p></div>
                        <button className="experiment-close-button" onClick={() => { setSelectedExperiment(null); setExperimentWorkspace(null); }}>Close ×</button>
                      </div>
                      <div className="experiment-meta-strip"><span>Due {formatDeadline(selectedExperiment.deadline)}</span><span>{({ python: "Python · VS Code + Notebooks", web: "Web Development", java: "Java / C / C++ Online Compiler", sql: "SQLite / SQL Online Editor", jupyter: "AI / ML · Python Notebooks", devops: "Linux / DevOps" }[selectedExperiment.environment_template || "python"] || "Python")}</span></div>
                      <div className="experiment-reading-grid"><section><h4>Theory</h4><p>{selectedExperiment.theory || "No theory provided."}</p></section><section><h4>Instructions</h4><p>{selectedExperiment.instructions || "No instructions provided."}</p></section></div>{selectedExperiment.attachments?.length>0 && <section className="lab-card" style={{marginTop:14}}><h4>Resources provided by faculty</h4><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{selectedExperiment.attachments.map(file=><button key={file.id} className="launch-button" onClick={async()=>{try{const r=await apiFetch(`${API_URL}/experiments/attachments/${file.id}`);const data=await r.blob();if(!r.ok)throw new Error("Could not download attachment");const url=URL.createObjectURL(data);const a=document.createElement("a");a.href=url;a.download=file.original_name;a.click();URL.revokeObjectURL(url);}catch(err){setStudentWorkflowError(err.message);}}}>{file.original_name} ↓</button>)}</div></section>}
                      {deadlinePassed && !["submitted", "graded"].includes(selectedExperiment.submission_status) && <div className="error-message" style={{ marginTop: "12px" }}>The deadline has passed. You can review this experiment, but cannot submit new work.</div>}
                      {selectedExperiment.submission_status === "graded" && <div className="success-message">Graded: {selectedExperiment.marks_obtained} / {selectedExperiment.max_marks}<br />Feedback: {selectedExperiment.feedback || "No feedback provided."}</div>}
                      {selectedExperiment.submission_status === "submitted" || selectedExperiment.submission_status === "graded" ? (
                        <div className="success-message">Your work has been submitted. Status: {selectedExperiment.submission_status.toUpperCase()}<br />Submitted at: {selectedExperiment.submitted_at || "—"}</div>
                      ) : <>
                        <div className="experiment-actions"><button className="launch-button" onClick={startStudentWorkspace} disabled={experimentActionLoading || deadlinePassed}>{experimentActionLoading ? "Starting…" : experimentWorkspace ? (experimentWorkspace.workspace_mode === "external" ? "Open online tool again" : "Open workspace again") : (["java", "sql"].includes(selectedExperiment.environment_template) ? "Open online tool" : "Start workspace")} →</button>{experimentWorkspace?.workspace_url && <a className="launch-button" href={experimentWorkspace.workspace_url} target="_blank" rel="noreferrer">Open tool ↗</a>}{experimentWorkspace?.preview_url && <a className="launch-button" href={experimentWorkspace.preview_url} target="_blank" rel="noreferrer">Open preview ↗</a>}</div>
                        {experimentActionMessage && <div className="success-message" style={{ marginBottom: "10px" }}>{experimentActionMessage}</div>}
                        <div className="input-group"><label>YOUR WORK / CODE / EXPERIMENT REPORT</label><textarea rows={7} value={experimentWork} onChange={(e) => setExperimentWork(e.target.value)} disabled={deadlinePassed} placeholder="Paste your final code, answers, observations or report here…" style={{ width: "100%", boxSizing: "border-box", resize: "vertical" }} /></div>
                        <div className="input-group"><label>PROJECT / SHARE LINK (OPTIONAL)</label><input value={experimentSubmissionUrl} onChange={(e) => setExperimentSubmissionUrl(e.target.value)} disabled={deadlinePassed} placeholder="Unique OneCompiler Share link or GitHub URL" />{["java", "sql"].includes(selectedExperiment.environment_template) && <small style={{ display: "block", marginTop: "6px", opacity: .72, lineHeight: 1.5 }}>For OneCompiler, use Share → Copy link after writing your program. A general homepage link will not show your saved work.</small>}</div>
                        <div className="experiment-submit-row"><button className="launch-button" onClick={saveStudentWork} disabled={experimentActionLoading || deadlinePassed}>Save draft</button><button className="main-button" onClick={submitStudentWork} disabled={experimentActionLoading || deadlinePassed}>Submit experiment →</button></div>
                      </>}
                      {studentWorkflowError && <div className="error-message" style={{ marginTop: "10px" }}>{studentWorkflowError}</div>}
                    </article>;
                  })()}
                </div>
              )}
            </section>
          )}
          <section className="dashboard-info"><div className="info-item"><div className="info-icon">◈</div><div><strong>Individual Workspaces</strong><small>Each experiment workspace is isolated to your student account.</small></div></div><div className="info-item"><div className="info-icon">↻</div><div><strong>Automatic Resource Release</strong><small>Submitting your experiment saves your work and releases its workspace resources.</small></div></div></section>
        </main>
      </div>
    );
  }

  // ---------------- LAB DASHBOARD ----------------

  if (loggedInUser) {
    const labs = [
      {
        name: "Python",
        icon: "PY",
        description:
          "Write, execute and experiment with Python in an isolated cloud environment.",
        technologies: ["Python 3.12", "NumPy", "Pandas", "Matplotlib"],
      },
      {
        name: "Java / C / C++",
        icon: "JV",
        description: "Write and run Java, C and C++ experiments using an online compiler. No local compiler image required.",
        technologies: ["Java", "C", "C++", "Online Compiler"],
      },
      {
        name: "Database / SQL",
        icon: "DB",
        description: "Practice SQLite queries in a lightweight browser-based SQL editor. No separate Docker image required.",
        technologies: ["SQLite", "SQL", "Browser Editor"],
      },
      {
        name: "Cloud Computing",
        icon: "CL",
        description:
          "Experiment with cloud concepts, infrastructure and virtualized resources.",
        technologies: ["AWS Concepts", "Linux", "Terraform", "Cloud APIs"],
      },
      {
        name: "DevOps",
        icon: "DO",
        description:
          "Practice CI/CD, containers, automation and deployment workflows.",
        technologies: ["Docker", "Kubernetes", "Jenkins", "Git"],
      },
      {
        name: "Web Development",
        icon: "WD",
        description:
          "Build and test modern web applications inside your isolated workspace.",
        technologies: ["HTML", "CSS", "JavaScript", "React"],
      },
      {
        name: "AI / ML with Python Notebooks",
        icon: "AI",
        description:
          "Explore data science and machine learning using Jupyter notebooks inside the existing Python VS Code workspace.",
        technologies: ["Python", "Jupyter Notebooks", "Scikit-learn", "Pandas"],
      },
    ];

    return (
      <div className={`dashboard-page theme-${theme}`}>
        <style>{DASHBOARD_COMPACT_STYLES}</style>
        <nav className="dashboard-nav">
          <div className="nav-brand">
            <div className="brand-symbol">CLX</div>
            <div>CloudLabX</div>
          </div>

          <div className="nav-center">VIRTUAL LABORATORY</div>

          <div className="nav-user">
            <div className="user-avatar">
              {(currentUser?.full_name || loggedInUser)
                .charAt(0)
                .toUpperCase()}
            </div>

            <span>{loggedInUser}</span>
            <ThemeAndNotifications theme={theme} onToggleTheme={toggleTheme} token={token} />
            <button className="launch-button" type="button" onClick={() => { setPasswordChangeError(""); setPasswordChangeForm({ current_password: "", new_password: "", confirm_password: "" }); setMustChangePassword(true); }}>Change password</button>
            <button className="logout-button" onClick={logout}>
              Logout
            </button>
          </div>
        </nav>

        <main className="dashboard-content">
          <section className="dashboard-header">
            <div>
              <div className="dashboard-label">
                {currentUser?.role === "faculty"
                  ? "FACULTY CONSOLE"
                  : "STUDENT CONSOLE"}
              </div>

              <h1>
                Welcome back,{" "}
                <span>{currentUser?.full_name || loggedInUser}</span>
              </h1>

              <p>
                {currentUser?.department || "Department not assigned"}
                {currentUser?.specialisation ? ` · ${currentUser.specialisation}` : ""}
                {currentUser?.academic_year ? ` · ${currentUser.academic_year}` : ""}
                {currentUser?.semester ? ` · Semester ${currentUser.semester}` : ""}
                {currentUser?.role === "student" && currentUser?.division ? ` · Division ${currentUser.division}` : ""}
              </p>
            </div>

            <div className="system-status">
              <span className="status-dot"></span>
              ALL SYSTEMS OPERATIONAL
            </div>
          </section>

          <section>
            <div className="section-heading">
              <h2>{currentUser?.role === "faculty" ? "My assigned subjects" : "My subjects"}</h2>
              <span>{assignedSubjects.length} SUBJECTS</span>
            </div>

            {assignedSubjectsLoading ? (
              <div className="lab-card">Loading assigned subjects...</div>
            ) : assignedSubjectsError ? (
              <div className="error-message">{assignedSubjectsError}</div>
            ) : assignedSubjects.length === 0 ? (
              <div className="lab-card">
                {currentUser?.role === "faculty"
                  ? "No subjects have been assigned to your faculty account yet."
                  : "No subjects are currently assigned to your academic group."}
              </div>
            ) : (
              <div className="lab-grid">
                {assignedSubjects.map((subject) => (
                  <div className="lab-card" key={subject.id}>
                    <div className="lab-icon">SB</div>
                    <h3>{subject.subject_name}</h3>
                    <p>{subject.subject_code}</p>
                    <div className="technology-list">
                      <span>{subject.department || currentUser.department}</span>
                      {subject.specialisation && <span>{subject.specialisation}</span>}
                      <span>{subject.academic_year}</span>
                      <span>Semester {subject.semester}</span>
                      <span>Division: {currentUser?.role === "student" ? (currentUser.division || "—") : (subject.divisions || (subject.division ? subject.division.split(",").map((x) => x.trim()) : [])).join(", ") || "—"}</span>
                    </div>
                    {currentUser?.role === "student" && subject.faculty_name && (
                      <p>Faculty: {subject.faculty_name}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="section-heading">
              <h2>Choose your laboratory</h2>
              <span>07 ENVIRONMENTS</span>
            </div>

            <div className="lab-grid">
              {labs.map((lab) => (
                <div className="lab-card" key={lab.name}>
                  <div className="lab-card-top">
                    <div className="lab-icon">{lab.icon}</div>

                    <div className="lab-status">
                      <span></span>
                      {lab.name === "Python"
                        ? pythonStatus
                        : lab.name === "Web Development"
                        ? webStatus
                        : lab.name === "DevOps"
                        ? devopsStatus
                        : "READY"}
                    </div>
                  </div>

                  <h3>{lab.name}</h3>
                  <p>{lab.description}</p>

                  <div className="technology-list">
                    {lab.technologies.map((technology) => (
                      <span key={technology}>{technology}</span>
                    ))}
                  </div>

                  {lab.name === "Python" && activeLabId ? (
                    <button className="launch-button" onClick={endPythonLab}>
                      End Lab <span>×</span>
                    </button>
                  ) : lab.name === "Python" ? (
                    <button
                      className="launch-button"
                      onClick={launchPythonLab}
                      disabled={launchingLab}
                    >
                      {launchingLab
                        ? "Starting Environment..."
                        : "Launch Environment"}
                      <span>→</span>
                    </button>
                  ) : lab.name === "Web Development" && webLabId ? (
                    <div>
                      <button
                        className="launch-button"
                        onClick={() => {
                          const editorWindow = window.open(
                            webEditorUrl,
                            "_blank"
                          );

                          if (editorWindow) {
                            window.webEditorWindow = editorWindow;
                          }
                        }}
                      >
                        Open VS Code <span>→</span>
                      </button>

                      <button
                        className="launch-button"
                        onClick={() => {
                          const previewWindow = window.open(
                            webPreviewUrl,
                            "_blank"
                          );

                          if (previewWindow) {
                            window.webPreviewWindow = previewWindow;
                          }
                        }}
                      >
                        Open Website <span>→</span>
                      </button>

                      <button className="launch-button" onClick={endWebLab}>
                        End Lab <span>×</span>
                      </button>
                    </div>
                  ) : lab.name === "Web Development" ? (
                    <button
                      className="launch-button"
                      onClick={launchWebLab}
                      disabled={launchingLab}
                    >
                      {launchingLab && webStatus === "STARTING"
                        ? "Starting Environment..."
                        : "Launch Environment"}
                      <span>→</span>
                    </button>
                  ) : lab.name === "DevOps" && devopsLabId ? (
                    <div>
                      <button
                        className="launch-button"
                        onClick={() => {
                          const editorWindow = window.open(
                            devopsEditorUrl,
                            "_blank"
                          );

                          if (editorWindow) {
                            window.devopsEditorWindow = editorWindow;
                          }
                        }}
                      >
                        Open VS Code <span>→</span>
                      </button>

                      <button
                        className="launch-button"
                        onClick={endDevOpsLab}
                      >
                        End Lab <span>×</span>
                      </button>
                    </div>
                  ) : lab.name === "DevOps" ? (
                    <button
                      className="launch-button"
                      onClick={launchDevOpsLab}
                      disabled={devopsLaunching}
                    >
                      {devopsLaunching
                        ? "Starting Environment..."
                        : "Launch Environment"}
                      <span>→</span>
                    </button>
                  ) : (
                    <button
                      className="launch-button"
                      onClick={() =>
                        setLabMessage(
                          lab.name + " is launched from a faculty-published experiment. Open your assigned subject and select the experiment to start its workspace."
                        )
                      }
                    >
                      Launch Environment <span>→</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {labMessage && (
            <div className="success-message">{labMessage}</div>
          )}

          <section className="dashboard-info">
            <div className="info-item">
              <div className="info-icon">◈</div>

              <div>
                <strong>Isolated Environments</strong>
                <small>
                  Every laboratory session runs inside an independent
                  container.
                </small>
              </div>
            </div>

            <div className="info-item">
              <div className="info-icon">+</div>

              <div>
                <strong>On-Demand Resources</strong>
                <small>
                  Computing resources are provisioned only when you launch
                  a laboratory.
                </small>
              </div>
            </div>

            <div className="info-item">
              <div className="info-icon">↻</div>

              <div>
                <strong>Automatic Cleanup</strong>
                <small>
                  End your session and the environment is stopped and
                  removed.
                </small>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ---------------- LOGIN PAGE ----------------

  return (
    <div className="clxl-root" data-clxl-theme={theme} data-open={loginPanelOpen ? "true" : "false"}>
      <style>{LOGIN_STYLES}</style>
      <div className="clxl-sky" />

      <header className="clxl-nav">
        <div className="clxl-brand">
          <svg viewBox="0 0 180 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CloudLabX logo">
            <defs>
              <linearGradient id="clxLogoGradient" x1="25" y1="20" x2="155" y2="125" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#B6F0FF" />
                <stop offset="50%" stopColor="#8EA8FF" />
                <stop offset="100%" stopColor="#C5A2FF" />
              </linearGradient>
              <linearGradient id="clxLogoFill" x1="35" y1="30" x2="145" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#8CDFFF" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#A88BFF" stopOpacity="0.05" />
              </linearGradient>
              <filter id="clxLogoGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="glow" />
                <feMerge>
                  <feMergeNode in="glow" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path
              d="M48 112 C29 112 17 99 17 82 C17 65 30 52 48 51 C53 30 72 18 93 21 C113 23 128 38 131 58 C149 55 164 68 164 86 C164 101 151 112 134 112 Z"
              fill="url(#clxLogoFill)"
              stroke="url(#clxLogoGradient)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#clxLogoGlow)"
            />
            <path
              d="M55 73 L90 51 L125 73 M90 51 V96"
              fill="none"
              stroke="url(#clxLogoGradient)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="55" cy="73" r="5" fill="#B6F0FF" />
            <circle cx="90" cy="51" r="6" fill="#A5B9FF" />
            <circle cx="125" cy="73" r="5" fill="#C5A2FF" />
            <circle cx="90" cy="96" r="5" fill="#B6F0FF" />
          </svg>
          <span>CloudLabX</span>
        </div>
        <button className="clxl-theme-btn" type="button" onClick={toggleTheme}>{theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}</button>
      </header>

      <main className="clxl-hero" aria-hidden={loginPanelOpen}>
        <div className="clxl-hero-inner">
          <div className="clxl-badge">CLOUDLABX · ACADEMIC VIRTUAL LABORATORY</div>
          <h1 className="clxl-title">CloudLabX</h1>
          <h2 className="clxl-tagline">Learn by building. Grow by doing.</h2>
          <p className="clxl-desc">
            A connected workspace for practical learning. Explore faculty-assigned
            experiments, work in guided development environments, and submit
            your work—all in one place.
          </p>
          <div className="clxl-actions">
            <button className="clxl-btn clxl-btn--primary" type="button" onClick={() => { setLoginPanelMode("login"); setLoginPanelOpen(true); }}>Login</button>
            <button className="clxl-btn clxl-btn--ghost" type="button" onClick={() => { setLoginPanelMode("signup"); setLoginPanelOpen(true); }}>Sign Up</button>
          </div>
        </div>
      </main>

      <LoginCloud className="clxl-cloud--1" />
      <LoginCloud className="clxl-cloud--2" />
      <LoginCloud className="clxl-cloud--3" />
      <LoginCloud className="clxl-cloud--4" />
      <div className="clxl-planet" aria-hidden="true" />

      <section className="clxl-sheet" aria-label="CloudLabX account access" aria-hidden={!loginPanelOpen}>
        <div className="clxl-card">
          <button className="clxl-back" type="button" onClick={() => setLoginPanelOpen(false)}>← Back</button>

          <div className="clxl-tabs" role="tablist" aria-label="Account access">
            <button className="clxl-tab" type="button" role="tab" aria-selected={loginPanelMode === "login"} onClick={() => setLoginPanelMode("login")}>Login</button>
            <button className="clxl-tab" type="button" role="tab" aria-selected={loginPanelMode === "signup"} onClick={() => setLoginPanelMode("signup")}>Sign Up</button>
          </div>

          {loginPanelMode === "signup" ? (
            <>
              <h2 className="clxl-heading">Need an account?</h2>
              <p className="clxl-sub">CloudLabX accounts are issued by your institution.</p>
              <div className="clxl-info">
                Accounts are created by your HOD / Administrator. Please
                contact your department if you need access.
              </div>
              <button className="clxl-btn clxl-btn--primary clxl-btn--block" type="button" onClick={() => setLoginPanelMode("login")}>I already have an account →</button>
            </>
          ) : (
            <>
              <h2 className="clxl-heading">Welcome to CloudLabX</h2>

              <p className="clxl-sub">
                {authView === "login" ? "Sign in with your institution-provided credentials to continue to your workspace." : "Recover access to your CloudLabX account using your registered email."}
              </p>

              {authView !== "login" ? <form onSubmit={authView === "request" ? requestPasswordReset : completePasswordReset}>
                <div className="clxl-field"><label htmlFor="clxl-reset-email">REGISTERED EMAIL</label><input id="clxl-reset-email" type="email" required value={resetEmail} onChange={(e)=>setResetEmail(e.target.value)} placeholder="name@institution.edu" /></div>
                {authView === "reset" && <><div className="clxl-field"><label htmlFor="clxl-reset-otp">6-DIGIT VERIFICATION CODE</label><input id="clxl-reset-otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={resetOtp} onChange={(e)=>setResetOtp(e.target.value)} placeholder="Enter email code" /></div><div className="clxl-field"><label htmlFor="clxl-reset-new">NEW PASSWORD</label><input id="clxl-reset-new" type="password" minLength={8} required value={resetNewPassword} onChange={(e)=>setResetNewPassword(e.target.value)} /></div><div className="clxl-field"><label htmlFor="clxl-reset-confirm">CONFIRM NEW PASSWORD</label><input id="clxl-reset-confirm" type="password" minLength={8} required value={resetConfirmPassword} onChange={(e)=>setResetConfirmPassword(e.target.value)} /></div></>}
                {resetError && <div className="clxl-msg clxl-msg--error" role="alert">{resetError}</div>}{resetMessage && <div className="clxl-msg clxl-msg--ok" role="status">{resetMessage}</div>}
                <div className="clxl-stack">
                  <button className="clxl-btn clxl-btn--primary clxl-btn--block" type="submit" disabled={resetLoading}>{resetLoading ? "Please wait…" : authView === "request" ? "Send verification code →" : "Reset password →"}</button>
                  {authView === "request" && <button className="clxl-btn clxl-btn--ghost clxl-btn--block" type="button" onClick={()=>{setAuthView("reset");setResetError("");setResetMessage("Enter the code sent to your email.");}}>I have a code</button>}
                  <button className="clxl-btn clxl-btn--ghost clxl-btn--block" type="button" onClick={()=>{setAuthView("login");setResetError("");setResetMessage("");}}>Back to login</button>
                </div>
              </form> : <>
              <div className="clxl-field">
                <label htmlFor="clxl-username">USERNAME OR EMAIL</label>
                <input
                  id="clxl-username"
                  type="text"
                  placeholder="Enter your username or email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>

              <div className="clxl-field">
                <label htmlFor="clxl-password">PASSWORD</label>
                <input
                  id="clxl-password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSubmit();
                  }}
                />
              </div>

              <div className="clxl-field">
                <label htmlFor="clxl-department">DEPARTMENT (STUDENTS ONLY)</label>
                <select id="clxl-department" value={loginDepartment} onChange={(e) => setLoginDepartment(e.target.value)}>
                  <option value="">Select department</option>
                  {Object.keys(DEPARTMENT_SPECIALISATIONS).map((department) => <option key={department} value={department}>{department}</option>)}
                </select>
              </div>
              <div className="clxl-row">
                <div className="clxl-field">
                  <label htmlFor="clxl-year">ACADEMIC YEAR (STUDENTS ONLY)</label>
                  <select id="clxl-year" value={loginAcademicYear} onChange={(e) => { setLoginAcademicYear(e.target.value); setLoginSemester(""); }}>
                    <option value="">Select academic year</option>
                    {Object.keys(ACADEMIC_YEARS).map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </div>
                <div className="clxl-field">
                  <label htmlFor="clxl-semester">SEMESTER (STUDENTS ONLY)</label>
                  <select id="clxl-semester" value={loginSemester} onChange={(e) => setLoginSemester(e.target.value)} disabled={!loginAcademicYear}>
                    <option value="">Select semester</option>
                    {(ACADEMIC_YEARS[loginAcademicYear] || []).map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}
                  </select>
                </div>
              </div>
              <p className="clxl-note">Students: choose the department, year and semester registered by your HOD. Faculty and HOD/Admin: leave the academic fields blank.</p>

              {error && <div className="clxl-msg clxl-msg--error" role="alert">{error}</div>}

              {message && (
                <div className="clxl-msg clxl-msg--ok" role="status">{message}</div>
              )}

              <button
                className="clxl-btn clxl-btn--primary clxl-btn--block"
                onClick={handleSubmit}
                disabled={loading}
              >
                {loading ? "Connecting..." : "Enter CloudLabX →"}
              </button>

              <p className="clxl-note" style={{ marginTop: 14 }}>
                Accounts are created by your HOD / Administrator. Please
                contact your department if you need access.
              </p>
              <button className="clxl-link" type="button" onClick={()=>{setResetEmail(username.includes("@") ? username : "");setAuthView("request");setResetError("");setResetMessage("");}}>Forgot your password?</button>
              </>}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default App;
