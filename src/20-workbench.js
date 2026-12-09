PARTS.workbench = (() => {
  'use strict';

  // ---------------------------------------------------------------------
  // Private constants. Everything fragment-local is prefixed with WB_ so the
  // three hand-written fragments can share one closure without collisions.
  // ---------------------------------------------------------------------
  const WB_MAX_RECENT = 8;
  const WB_NOW_INTERVAL_MS = 30000;
  const WB_PENDING_KINDS = ['approval', 'plan-review', 'question'];

  // Aurora artwork accent (allowed outside the theme-token whitelist: logo /
  // first-screen mark / the thin card-top line only — never UI chrome).
  const WB_ART_STOPS = { start: '#3ad8c2', mid: '#6f8cff', end: '#bd8bff' };
  const WB_ART_LINE = 'linear-gradient(90deg,' + WB_ART_STOPS.start + ' 0%,' + WB_ART_STOPS.mid + ' 52%,' + WB_ART_STOPS.end + ' 100%)';
  const WB_ART_LINE_SHORT = 'linear-gradient(90deg,' + WB_ART_STOPS.start + ',' + WB_ART_STOPS.end + ')';

  // Status presentation. Every color is a whitelisted theme token.
  const WB_STATUS_TONE = {
    running: 'var(--dsw-alias-state-success-primary)',
    pending: 'var(--dsw-alias-state-warn-primary)',
    done: 'var(--dsw-alias-brand-primary)',
    idle: 'var(--dsw-alias-state-idle-primary)',
  };

  const WB_STATUS_LABEL_KEY = {
    running: 'workbench.status.running',
    pending: 'workbench.status.pending',
    done: 'workbench.status.done',
    idle: 'workbench.status.idle',
  };

  const WB_PENDING_LABEL_KEY = {
    approval: 'workbench.status.approval',
    'plan-review': 'workbench.status.planReview',
    question: 'workbench.status.question',
  };

  // Fallbacks used only when a selector hook seat is missing (e.g. a stale
  // host build). They keep the panel renderable instead of throwing.
  const WB_EMPTY_SESSIONS = { ids: [], byId: {}, phase: 'ready' };
  const WB_EMPTY_STATUS = new Map();
  const WB_EMPTY_WORKSPACES = {
    phase: 'ready',
    state: 'ready',
    items: [],
    archivedSessionIds: [],
    pinnedSessionIds: [],
  };

  // ---------------------------------------------------------------------
  // Styles: one <style> element as the root's first child. All classes are
  // prefixed aurora-wb- and UI colors come from theme tokens only.
  // ---------------------------------------------------------------------
  const WB_CSS = [
    '.aurora-wb-root{height:100%;min-height:0;width:100%;box-sizing:border-box;overflow-y:auto;overflow-x:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.5;text-align:left}',
    '.aurora-wb-root *,.aurora-wb-root *::before,.aurora-wb-root *::after{box-sizing:border-box}',
    '.aurora-wb-shell{display:flex;flex-direction:column;gap:20px;width:100%;max-width:1180px;margin:0 auto;padding:28px 32px 56px}',
    '.aurora-wb-brand{position:relative;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px;padding:22px 24px;border:.5px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}',
    '.aurora-wb-brand::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:' + WB_ART_LINE + ';opacity:.9}',
    '.aurora-wb-brandmain{display:flex;align-items:center;gap:14px;min-width:0}',
    '.aurora-wb-mark{display:inline-flex;flex:none;align-items:center;justify-content:center}',
    '.aurora-wb-marksvg{display:block}',
    '.aurora-wb-brandtext{display:flex;flex-direction:column;gap:3px;min-width:0}',
    '.aurora-wb-eyebrow{font-size:11px;line-height:1;letter-spacing:.2em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-title{margin:0;font-size:22px;font-weight:650;line-height:1.25;letter-spacing:-.01em;color:var(--dsw-alias-label-primary)}',
    '.aurora-wb-tagline{margin:0;max-width:54ch;font-size:12.5px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-brandside{display:flex;flex:none;flex-direction:column;align-items:flex-end;gap:10px}',
    '.aurora-wb-brandmeta{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}',
    '.aurora-wb-brandmeta-dot{flex:none;width:4px;height:4px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}',
    '.aurora-wb-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px}',
    '.aurora-wb-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;padding:0 14px;border:.5px solid transparent;border-radius:10px;background:transparent;font:inherit;font-size:13px;font-weight:550;line-height:1;color:var(--dsw-alias-label-primary);white-space:nowrap;cursor:pointer;transition:background-color .14s ease,border-color .14s ease,color .14s ease,filter .14s ease}',
    '.aurora-wb-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
    '.aurora-wb-btn--primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}',
    '.aurora-wb-btn--primary:hover{filter:brightness(1.08)}',
    '.aurora-wb-btn--secondary{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}',
    '.aurora-wb-btn--secondary:hover{background:var(--dsw-alias-bg-overlay);border-color:var(--dsw-alias-border-l2)}',
    '.aurora-wb-btnlabel{display:inline-block}',
    '.aurora-wb-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}',
    '.aurora-wb-kpi{position:relative;display:flex;flex-direction:column;gap:5px;padding:14px 16px 13px;border:.5px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;transition:border-color .14s ease}',
    '.aurora-wb-kpi:hover{border-color:var(--dsw-alias-border-l2)}',
    '.aurora-wb-kpi::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--aurora-wb-tone,var(--dsw-alias-brand-primary));opacity:.85}',
    '.aurora-wb-kpilabel{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-kpilabel svg{flex:none;color:var(--aurora-wb-tone,var(--dsw-alias-brand-primary))}',
    '.aurora-wb-kpivalue{font-size:26px;font-weight:650;line-height:1.15;letter-spacing:-.02em;font-variant-numeric:tabular-nums}',
    '.aurora-wb-kpihint{font-size:11.5px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-columns{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:18px;align-items:start}',
    '.aurora-wb-col{display:flex;flex-direction:column;gap:18px;min-width:0}',
    '.aurora-wb-card{border:.5px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}',
    '.aurora-wb-cardhead{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px 8px}',
    '.aurora-wb-cardtitle{display:flex;align-items:center;gap:7px;margin:0;font-size:13px;font-weight:600;letter-spacing:.01em;color:var(--dsw-alias-label-primary)}',
    '.aurora-wb-cardtitle svg{flex:none;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-cardsub{font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
    '.aurora-wb-list{display:flex;flex-direction:column;gap:1px;margin:0;padding:2px 8px 8px;list-style:none}',
    '.aurora-wb-item{display:block;margin:0}',
    '.aurora-wb-row{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer;transition:background-color .12s ease}',
    '.aurora-wb-row:hover{background:var(--dsw-alias-bg-layer-2)}',
    '.aurora-wb-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}',
    '.aurora-wb-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--aurora-wb-dot,var(--dsw-alias-state-idle-primary))}',
    '.aurora-wb-dot--running{animation:aurora-wb-pulse 1.8s ease-in-out infinite}',
    '@keyframes aurora-wb-pulse{0%,100%{opacity:1}50%{opacity:.3}}',
    '.aurora-wb-rowmain{display:flex;flex:1 1 auto;flex-direction:column;gap:1px;min-width:0}',
    '.aurora-wb-rowtitle{font-size:13px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.aurora-wb-rowsublabel{font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.aurora-wb-rowtime{flex:none;font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.aurora-wb-pill{display:inline-flex;flex:none;align-items:center;height:19px;padding:0 7px;border:.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);font-size:11px;line-height:1;color:var(--aurora-wb-tone,var(--dsw-alias-label-secondary));white-space:nowrap}',
    '.aurora-wb-rowglyph{display:inline-flex;flex:none;align-items:center;justify-content:center;width:22px;height:22px;border:.5px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-count{display:inline-flex;flex:none;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 6px;border:.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);font-size:11px;font-weight:550;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}',
    '.aurora-wb-cardfoot{display:flex;justify-content:center;padding:8px 10px 10px;border-top:.5px solid var(--dsw-alias-border-l1)}',
    '.aurora-wb-link{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border:0;border-radius:8px;background:transparent;font:inherit;font-size:12px;color:var(--dsw-alias-brand-primary);cursor:pointer}',
    '.aurora-wb-link:hover{text-decoration:underline}',
    '.aurora-wb-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.aurora-wb-promo{position:relative;display:flex;flex-direction:column;gap:9px;padding:18px 18px 16px;background:linear-gradient(165deg,var(--dsw-alias-bg-layer-2) 0%,var(--dsw-alias-bg-layer-1) 70%)}',
    '.aurora-wb-promo::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:' + WB_ART_LINE_SHORT + ';opacity:.75}',
    '.aurora-wb-promohead{display:flex;align-items:center;gap:9px}',
    '.aurora-wb-promoicon{display:inline-flex;flex:none;align-items:center;justify-content:center;width:30px;height:30px;border:.5px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-brand-primary)}',
    '.aurora-wb-promobody{margin:0;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-promoactions{display:flex;margin-top:2px}',
    '.aurora-wb-quick{display:flex;flex-direction:column;gap:6px;padding:2px 10px 12px}',
    '.aurora-wb-quick .aurora-wb-btn{width:100%;height:36px;justify-content:flex-start;padding:0 12px}',
    '.aurora-wb-cardempty{padding:16px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-empty{display:flex;flex-direction:column;align-items:center;gap:7px;padding:34px 24px 32px;text-align:center}',
    '.aurora-wb-empty--compact{padding:24px 20px 22px;gap:6px}',
    '.aurora-wb-emptyglow{display:flex;align-items:center;justify-content:center;width:92px;height:92px;margin-bottom:4px;border:.5px solid var(--dsw-alias-border-l1);border-radius:28px;background:radial-gradient(circle at 50% 42%,var(--dsw-alias-bg-layer-2) 0%,var(--dsw-alias-bg-base) 74%)}',
    '.aurora-wb-emptyglow--small{width:52px;height:52px;margin-bottom:2px;border-radius:16px}',
    '.aurora-wb-emptytitle{margin:0;font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary)}',
    '.aurora-wb-empty--compact .aurora-wb-emptytitle{font-size:13.5px}',
    '.aurora-wb-emptybody{margin:0;max-width:46ch;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}',
    '.aurora-wb-emptyactions{display:flex;gap:8px;margin-top:6px}',
    '@media (max-width:900px){.aurora-wb-shell{padding:20px 18px 40px}.aurora-wb-brand{align-items:flex-start;padding:18px}.aurora-wb-brandside{align-items:flex-start;width:100%}.aurora-wb-actions{justify-content:flex-start}.aurora-wb-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.aurora-wb-columns{grid-template-columns:minmax(0,1fr)}}',
    '@media (max-width:560px){.aurora-wb-kpis{grid-template-columns:minmax(0,1fr)}.aurora-wb-brandmain{align-items:flex-start}.aurora-wb-empty{padding:26px 16px 24px}}',
    '@media (prefers-reduced-motion:reduce){.aurora-wb-dot--running{animation:none}}',
  ].join('');

  // ---------------------------------------------------------------------
  // Small pure helpers
  // ---------------------------------------------------------------------

  /** Never let a Host callback refusal escape into a React event handler. */
  function WB_invoke(handler, argument) {
    if (typeof handler !== 'function') return;
    try {
      const result = handler(argument);
      if (result !== undefined && result !== null && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } catch (_error) {
      // The panel stays usable even if a navigation target is gone.
    }
  }

  /** Trailing directory segment, for cwd / workspace path fallbacks. */
  function WB_lastSegment(value) {
    if (typeof value !== 'string' || value === '') return '';
    const parts = value.split(/[\\/]+/).filter((part) => part !== '');
    return parts.length === 0 ? '' : parts[parts.length - 1];
  }

  function WB_workspaceLabel(item, t) {
    if (item === undefined || item === null) return t('workbench.workspaces.unknown');
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (title !== '') return title;
    const segment = WB_lastSegment(typeof item.path === 'string' ? item.path : '');
    return segment !== '' ? segment : t('workbench.workspaces.unknown');
  }

  /** Workspace name (or cwd folder) shown under a session title. */
  function WB_sessionMeta(summary, workspaceSnapshot, t) {
    const workspace = auroraWorkspaceOf(workspaceSnapshot, summary.id);
    if (workspace !== undefined && workspace !== null) return WB_workspaceLabel(workspace, t);
    const cwdName = WB_lastSegment(typeof summary.cwd === 'string' ? summary.cwd : '');
    return cwdName !== '' ? cwdName : t('workbench.session.noWorkspace');
  }

  /** ISO stamp for the <time> element; undefined for unusable timestamps. */
  function WB_isoTime(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return undefined;
    const date = new Date(ms);
    const stamp = date.getTime();
    return Number.isFinite(stamp) ? date.toISOString() : undefined;
  }

  function WB_statusTone(kind) {
    return WB_STATUS_TONE[kind] !== undefined ? WB_STATUS_TONE[kind] : WB_STATUS_TONE.idle;
  }

  function WB_statusLabelKey(status) {
    if (status.kind === 'pending' && WB_PENDING_LABEL_KEY[status.pendingKind] !== undefined) {
      return WB_PENDING_LABEL_KEY[status.pendingKind];
    }
    return WB_STATUS_LABEL_KEY[status.kind] !== undefined
      ? WB_STATUS_LABEL_KEY[status.kind]
      : WB_STATUS_LABEL_KEY.idle;
  }

  /**
   * Derive the whole panel model in one pass. Selector hooks return whole
   * snapshots (per contract), so the raw records are normalized here and the
   * render below stays declarative.
   */
  function WB_buildModel(sessions, statusMap, workspaceSnapshot) {
    const byId = sessions !== undefined && sessions !== null && sessions.byId !== undefined && sessions.byId !== null
      ? sessions.byId
      : {};
    const ids = sessions !== undefined && sessions !== null && Array.isArray(sessions.ids)
      ? sessions.ids
      : Object.keys(byId);
    const archivedIds = workspaceSnapshot !== undefined
      && workspaceSnapshot !== null
      && Array.isArray(workspaceSnapshot.archivedSessionIds)
      ? workspaceSnapshot.archivedSessionIds
      : [];
    const archived = new Set(archivedIds);

    const visible = [];
    for (let index = 0; index < ids.length; index += 1) {
      const id = ids[index];
      const summary = byId[id];
      if (summary === undefined || summary === null) continue;
      if (archived.has(id)) continue;
      visible.push({ summary, status: auroraSessionStatus(statusMap, id) });
    }

    let running = 0;
    let pending = 0;
    const recent = [];
    for (let index = 0; index < visible.length; index += 1) {
      const entry = visible[index];
      const kind = entry.status.kind;
      if (kind === 'running' || entry.summary.running === true) running += 1;
      if (kind === 'pending') pending += 1;
      if (entry.summary.blank !== true) recent.push(entry);
    }
    recent.sort((left, right) => {
      const a = typeof left.summary.updatedAt === 'number' ? left.summary.updatedAt : 0;
      const b = typeof right.summary.updatedAt === 'number' ? right.summary.updatedAt : 0;
      if (b !== a) return b - a;
      return String(left.summary.id) < String(right.summary.id) ? -1 : 1;
    });

    const items = workspaceSnapshot !== undefined
      && workspaceSnapshot !== null
      && Array.isArray(workspaceSnapshot.items)
      ? workspaceSnapshot.items
      : [];

    return {
      phase: sessions !== undefined && sessions !== null && typeof sessions.phase === 'string' ? sessions.phase : 'ready',
      total: visible.length,
      running,
      pending,
      items,
      workspaceCount: items.length,
      recent: recent.slice(0, WB_MAX_RECENT),
      recentTotal: recent.length,
    };
  }

  /** Choose a real selector-hook seat, or a constant fallback snapshot. */
  function WB_selectorHook(candidate, fallbackSnapshot) {
    if (typeof candidate === 'function') return candidate;
    return () => fallbackSnapshot;
  }

  // ---------------------------------------------------------------------
  // Artwork + glyphs
  // ---------------------------------------------------------------------

  /** Compact Aurora mark: four rounded tiles, teal-to-violet gradient. */
  function WB_Mark({ size }) {
    const dimension = typeof size === 'number' && size > 0 ? size : 36;
    const gradientId = 'aurora-wb-mark-gradient-' + String(dimension);
    return h('svg', {
      className: 'aurora-wb-marksvg',
      width: dimension,
      height: dimension,
      viewBox: '0 0 32 32',
      fill: 'none',
      'aria-hidden': true,
      focusable: false,
    },
      h('defs', null,
        h('linearGradient', {
          id: gradientId,
          gradientUnits: 'userSpaceOnUse',
          x1: '3',
          y1: '3',
          x2: '29',
          y2: '29',
        },
          h('stop', { offset: '0', stopColor: WB_ART_STOPS.start }),
          h('stop', { offset: '0.55', stopColor: WB_ART_STOPS.mid }),
          h('stop', { offset: '1', stopColor: WB_ART_STOPS.end }))),
      h('rect', { x: 3, y: 3, width: 12, height: 12, rx: 3.5, fill: 'url(#' + gradientId + ')' }),
      h('rect', { x: 17, y: 3, width: 12, height: 12, rx: 3.5, fill: 'url(#' + gradientId + ')', opacity: 0.42 }),
      h('rect', { x: 3, y: 17, width: 12, height: 12, rx: 3.5, fill: 'url(#' + gradientId + ')', opacity: 0.42 }),
      h('rect', { x: 17, y: 17, width: 12, height: 12, rx: 3.5, fill: 'url(#' + gradientId + ')' }));
  }

  /** Tiny line glyphs; always currentColor so they inherit the token color. */
  function WB_Glyph({ name, size }) {
    const dimension = typeof size === 'number' && size > 0 ? size : 14;
    const base = {
      width: dimension,
      height: dimension,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.7,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      focusable: false,
    };
    if (name === 'plus') return h('svg', base, h('path', { d: 'M12 5v14M5 12h14' }));
    if (name === 'monitor') {
      return h('svg', base,
        h('rect', { x: 3, y: 4.5, width: 18, height: 12.5, rx: 2.4 }),
        h('path', { d: 'M9 20.5h6M12 17v3.5' }));
    }
    if (name === 'settings') {
      return h('svg', base,
        h('circle', { cx: 12, cy: 12, r: 3.1 }),
        h('path', { d: 'M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M5.8 5.8l1.7 1.7M16.5 16.5l1.7 1.7M18.2 5.8l-1.7 1.7M7.5 16.5l-1.7 1.7' }));
    }
    if (name === 'sessions') return h('svg', base, h('path', { d: 'M4 7h16M4 12h16M4 17h9' }));
    if (name === 'running') return h('svg', base, h('path', { d: 'M8.5 5.5v13l10-6.5z' }));
    if (name === 'pending') {
      return h('svg', base,
        h('path', { d: 'M12 4.2a5 5 0 0 0-5 5v3l-1.6 2.9h13.2L17 12.2v-3a5 5 0 0 0-5-5z' }),
        h('path', { d: 'M10 18.2a2 2 0 0 0 4 0' }));
    }
    if (name === 'workspaces') {
      return h('svg', base, h('path', { d: 'M3.5 7.6a2 2 0 0 1 2-2h3.8l2 2h7.2a2 2 0 0 1 2 2v7.2a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z' }));
    }
    if (name === 'arrow') return h('svg', base, h('path', { d: 'M5 12h13M12.5 6l6 6-6 6' }));
    if (name === 'bolt') return h('svg', base, h('path', { d: 'M13.2 3 6 13.4h4.6L10 21l7.2-10.4h-4.6z' }));
    return h('svg', base, h('circle', { cx: 12, cy: 12, r: 7 }));
  }

  // ---------------------------------------------------------------------
  // Presentational pieces
  // ---------------------------------------------------------------------

  function WB_Button({ variant, glyph, label, onClick }) {
    const variantName = variant === undefined ? 'secondary' : variant;
    return h('button', {
      type: 'button',
      className: auroraClsx('aurora-wb-btn', 'aurora-wb-btn--' + variantName),
      onClick: () => {
        WB_invoke(onClick);
      },
    },
      glyph === undefined ? null : h(WB_Glyph, { name: glyph, size: 15 }),
      h('span', { className: 'aurora-wb-btnlabel' }, label));
  }

  function WB_KpiCard({ label, value, hint, tone, glyph }) {
    return h('div', { className: 'aurora-wb-kpi', style: { '--aurora-wb-tone': tone } },
      h('div', { className: 'aurora-wb-kpilabel' },
        h(WB_Glyph, { name: glyph, size: 13 }),
        h('span', null, label)),
      h('div', { className: 'aurora-wb-kpivalue' }, String(value)),
      h('div', { className: 'aurora-wb-kpihint' }, hint));
  }

  function WB_SessionRow({ entry, meta, t, onOpen }) {
    const summary = entry.summary;
    const status = entry.status;
    const tone = WB_statusTone(status.kind);
    const statusLabel = t(WB_statusLabelKey(status));
    const updatedAt = typeof summary.updatedAt === 'number' && Number.isFinite(summary.updatedAt)
      ? summary.updatedAt
      : undefined;
    const title = auroraSessionTitle(summary);
    const isRunning = status.kind === 'running';
    return h('li', { className: 'aurora-wb-item' },
      h('button', {
        type: 'button',
        className: 'aurora-wb-row',
        onClick: () => {
          WB_invoke(onOpen, summary.id);
        },
        title: updatedAt === undefined ? title : title + ' \u00b7 ' + auroraFormatClock(updatedAt),
      },
        h('span', {
          className: auroraClsx('aurora-wb-dot', isRunning ? 'aurora-wb-dot--running' : undefined),
          style: { '--aurora-wb-dot': tone },
          role: 'img',
          'aria-label': statusLabel,
        }),
        h('span', { className: 'aurora-wb-rowmain' },
          h('span', { className: 'aurora-wb-rowtitle' }, title),
          h('span', { className: 'aurora-wb-rowsublabel' }, meta)),
        status.kind === 'pending'
          ? h('span', { className: 'aurora-wb-pill', style: { '--aurora-wb-tone': tone } }, statusLabel)
          : null,
        updatedAt === undefined
          ? null
          : h('time', { className: 'aurora-wb-rowtime', dateTime: WB_isoTime(updatedAt) }, auroraFormatRelative(updatedAt))));
  }

  function WB_WorkspaceRow({ item, t, onOpen }) {
    const count = Array.isArray(item.sessionIds) ? item.sessionIds.length : 0;
    const label = WB_workspaceLabel(item, t);
    const path = typeof item.path === 'string' ? item.path : '';
    return h('li', { className: 'aurora-wb-item' },
      h('button', {
        type: 'button',
        className: 'aurora-wb-row',
        onClick: () => {
          WB_invoke(onOpen, item.workspaceId);
        },
        title: path !== '' ? path : label,
      },
        h('span', { className: 'aurora-wb-rowglyph' }, h(WB_Glyph, { name: 'workspaces', size: 13 })),
        h('span', { className: 'aurora-wb-rowmain' },
          h('span', { className: 'aurora-wb-rowtitle' }, label),
          path === '' ? null : h('span', { className: 'aurora-wb-rowsublabel' }, path)),
        h('span', { className: 'aurora-wb-count' }, String(count))));
  }

  function WB_EmptyHero({ t, onNewSession }) {
    return h('div', { className: 'aurora-wb-empty' },
      h('div', { className: 'aurora-wb-emptyglow' }, h(WB_Mark, { size: 56 })),
      h('h3', { className: 'aurora-wb-emptytitle' }, t('workbench.emptyTitle')),
      h('p', { className: 'aurora-wb-emptybody' }, t('workbench.emptyBody')),
      h('div', { className: 'aurora-wb-emptyactions' },
        h(WB_Button, { variant: 'primary', glyph: 'plus', label: t('workbench.action.newSession'), onClick: onNewSession })));
  }

  function WB_EmptyNote({ t, onNewSession }) {
    return h('div', { className: 'aurora-wb-empty aurora-wb-empty--compact' },
      h('div', { className: 'aurora-wb-emptyglow aurora-wb-emptyglow--small' }, h(WB_Mark, { size: 28 })),
      h('h3', { className: 'aurora-wb-emptytitle' }, t('workbench.recent.emptyTitle')),
      h('p', { className: 'aurora-wb-emptybody' }, t('workbench.recent.emptyBody')),
      h('div', { className: 'aurora-wb-emptyactions' },
        h(WB_Button, { variant: 'secondary', glyph: 'plus', label: t('workbench.action.newSession'), onClick: onNewSession })));
  }

  // ---------------------------------------------------------------------
  // The panel
  // ---------------------------------------------------------------------

  function WorkbenchPanel(props) {
    const safeProps = props !== undefined && props !== null ? props : {};
    const t = typeof safeProps.t === 'function'
      ? safeProps.t
      : (key) => key;
    const openSession = safeProps.openSession;
    const openPanel = safeProps.openPanel;
    const newSession = safeProps.newSession;
    const openWorkspace = safeProps.openWorkspace;

    // Selector hooks only: no whole-store subscriptions, no extra providers.
    const useSessions = WB_selectorHook(safeProps.useSessions, WB_EMPTY_SESSIONS);
    const useSessionStatus = WB_selectorHook(safeProps.useSessionStatus, WB_EMPTY_STATUS);
    const useWorkspaces = WB_selectorHook(safeProps.useWorkspaces, WB_EMPTY_WORKSPACES);
    const sessions = useSessions((state) => state);
    const statusMap = useSessionStatus((state) => state);
    const workspaceSnapshot = useWorkspaces((state) => state);

    // Relative timestamps refresh themselves while the panel stays mounted.
    const now = auroraUseNow(WB_NOW_INTERVAL_MS);
    const model = useMemo(
      () => WB_buildModel(sessions, statusMap, workspaceSnapshot),
      [sessions, statusMap, workspaceSnapshot],
    );

    const requestNewSession = () => {
      WB_invoke(newSession);
    };
    const requestMonitor = () => {
      WB_invoke(openPanel, 'monitor');
    };
    const requestPlugins = () => {
      WB_invoke(openPanel, 'plugins');
    };

    // ---- Brand band ----------------------------------------------------
    const brandBand = h('header', { className: 'aurora-wb-brand' },
      h('div', { className: 'aurora-wb-brandmain' },
        h('span', { className: 'aurora-wb-mark' }, h(WB_Mark, { size: 40 })),
        h('div', { className: 'aurora-wb-brandtext' },
          h('span', { className: 'aurora-wb-eyebrow' }, t('workbench.eyebrow')),
          h('h1', { className: 'aurora-wb-title' }, t('workbench.title')),
          h('p', { className: 'aurora-wb-tagline' }, t('workbench.tagline')))),
      h('div', { className: 'aurora-wb-brandside' },
        h('div', { className: 'aurora-wb-brandmeta' },
          h('span', { className: 'aurora-wb-brandmeta-dot', 'aria-hidden': true }),
          h('span', null, t('workbench.clock')),
          h('span', null, auroraFormatClock(now))),
        h('div', { className: 'aurora-wb-actions' },
          h(WB_Button, { variant: 'primary', glyph: 'plus', label: t('workbench.action.newSession'), onClick: requestNewSession }),
          h(WB_Button, { variant: 'secondary', glyph: 'monitor', label: t('workbench.action.openMonitor'), onClick: requestMonitor }))));

    // ---- KPI strip -----------------------------------------------------
    const kpiCards = [
      { key: 'total', glyph: 'sessions', tone: 'var(--dsw-alias-brand-primary)', label: t('workbench.kpi.total'), hint: t('workbench.kpi.totalHint'), value: model.total },
      { key: 'running', glyph: 'running', tone: 'var(--dsw-alias-state-success-primary)', label: t('workbench.kpi.running'), hint: t('workbench.kpi.runningHint'), value: model.running },
      { key: 'pending', glyph: 'pending', tone: 'var(--dsw-alias-state-warn-primary)', label: t('workbench.kpi.pending'), hint: t('workbench.kpi.pendingHint'), value: model.pending },
      { key: 'workspaces', glyph: 'workspaces', tone: 'var(--dsw-alias-state-idle-primary)', label: t('workbench.kpi.workspaces'), hint: t('workbench.kpi.workspacesHint'), value: model.workspaceCount },
    ];
    const kpiStrip = h('div', { className: 'aurora-wb-kpis' },
      kpiCards.map((card) => h(WB_KpiCard, {
        key: card.key,
        label: card.label,
        value: card.value,
        hint: card.hint,
        tone: card.tone,
        glyph: card.glyph,
      })));

    // ---- Recent sessions ----------------------------------------------
    let recentBody;
    if (model.total === 0) {
      recentBody = model.phase !== 'ready'
        ? h('div', { className: 'aurora-wb-cardempty' }, t('workbench.loading'))
        : h(WB_EmptyHero, { t, onNewSession: requestNewSession });
    } else if (model.recent.length === 0) {
      recentBody = h(WB_EmptyNote, { t, onNewSession: requestNewSession });
    } else {
      recentBody = h('ul', { className: 'aurora-wb-list' },
        model.recent.map((entry) => h(WB_SessionRow, {
          key: entry.summary.id,
          entry,
          meta: WB_sessionMeta(entry.summary, workspaceSnapshot, t),
          t,
          onOpen: openSession,
        })));
    }

    const recentCard = h('section', { className: 'aurora-wb-card' },
      h('div', { className: 'aurora-wb-cardhead' },
        h('h2', { className: 'aurora-wb-cardtitle' },
          h(WB_Glyph, { name: 'sessions', size: 14 }),
          t('workbench.recent.title')),
        h('span', { className: 'aurora-wb-cardsub' }, t('workbench.recent.hint'))),
      recentBody,
      model.recent.length === 0
        ? null
        : h('div', { className: 'aurora-wb-cardfoot' },
          h('button', { type: 'button', className: 'aurora-wb-link', onClick: requestMonitor },
            h('span', null, t('workbench.action.viewAll')),
            h(WB_Glyph, { name: 'arrow', size: 13 }))));

    // ---- Monitor promo -------------------------------------------------
    const promoCard = h('section', { className: 'aurora-wb-card aurora-wb-promo' },
      h('div', { className: 'aurora-wb-promohead' },
        h('span', { className: 'aurora-wb-promoicon' }, h(WB_Glyph, { name: 'monitor', size: 18 })),
        h('h2', { className: 'aurora-wb-cardtitle' }, t('workbench.monitor.title'))),
      h('p', { className: 'aurora-wb-promobody' }, t('workbench.monitor.body')),
      h('div', { className: 'aurora-wb-promoactions' },
        h(WB_Button, { variant: 'secondary', glyph: 'arrow', label: t('workbench.monitor.cta'), onClick: requestMonitor })));

    // ---- Workspaces ----------------------------------------------------
    const workspacesCard = h('section', { className: 'aurora-wb-card' },
      h('div', { className: 'aurora-wb-cardhead' },
        h('h2', { className: 'aurora-wb-cardtitle' },
          h(WB_Glyph, { name: 'workspaces', size: 14 }),
          t('workbench.workspaces.title')),
        h('span', { className: 'aurora-wb-cardsub' }, String(model.workspaceCount))),
      model.items.length === 0
        ? h('div', { className: 'aurora-wb-cardempty' }, t('workbench.workspaces.empty'))
        : h('ul', { className: 'aurora-wb-list' },
          model.items.map((item, index) => h(WB_WorkspaceRow, {
            key: (item.workspaceId !== undefined && item.workspaceId !== null ? String(item.workspaceId) : String(item.path)) + '#' + String(index),
            item,
            t,
            onOpen: openWorkspace,
          }))));

    // ---- Quick actions -------------------------------------------------
    const quickCard = h('section', { className: 'aurora-wb-card' },
      h('div', { className: 'aurora-wb-cardhead' },
        h('h2', { className: 'aurora-wb-cardtitle' },
          h(WB_Glyph, { name: 'bolt', size: 14 }),
          t('workbench.quick.title'))),
      h('div', { className: 'aurora-wb-quick' },
        h(WB_Button, { variant: 'primary', glyph: 'plus', label: t('workbench.action.newSession'), onClick: requestNewSession }),
        h(WB_Button, { variant: 'secondary', glyph: 'settings', label: t('workbench.action.openPlugins'), onClick: requestPlugins })));

    return h('section', { className: 'aurora-wb-root' },
      h('style', null, WB_CSS),
      h('div', { className: 'aurora-wb-shell' },
        brandBand,
        kpiStrip,
        h('div', { className: 'aurora-wb-columns' },
          h('div', { className: 'aurora-wb-col' }, recentCard),
          h('aside', { className: 'aurora-wb-col' },
            promoCard,
            workspacesCard,
            quickCard))));
  }

  // ---------------------------------------------------------------------
  // Locale. zh / en must expose exactly the same key set.
  // ---------------------------------------------------------------------
  return {
    WorkbenchPanel,
    zh: {
      'nav.workbench': '工作台',
      'workbench.eyebrow': 'AURORA',
      'workbench.title': 'Aurora 工作台',
      'workbench.tagline': '多会话并行的工作台 —— 一眼看清正在发生的事。',
      'workbench.clock': '本地时间',
      'workbench.loading': '正在读取会话…',
      'workbench.action.newSession': '新建会话',
      'workbench.action.openMonitor': '监控大屏',
      'workbench.action.openPlugins': '插件设置',
      'workbench.action.viewAll': '在监控大屏中查看全部',
      'workbench.kpi.total': '会话总数',
      'workbench.kpi.running': '运行中',
      'workbench.kpi.pending': '待处理',
      'workbench.kpi.workspaces': '工作区数',
      'workbench.kpi.totalHint': '未归档的会话',
      'workbench.kpi.runningHint': '正在输出中',
      'workbench.kpi.pendingHint': '等待你的决定',
      'workbench.kpi.workspacesHint': '已登记的工作区',
      'workbench.recent.title': '最近会话',
      'workbench.recent.hint': '按最近活动排序',
      'workbench.recent.emptyTitle': '暂无最近会话',
      'workbench.recent.emptyBody': '新建一个会话，或到监控大屏里看看全部会话。',
      'workbench.emptyTitle': '从一句话开始',
      'workbench.emptyBody': '这里是 Aurora 工作台。发出第一条消息后，会话会像极光卡片一样铺在这里。',
      'workbench.status.running': '运行中',
      'workbench.status.pending': '待处理',
      'workbench.status.done': '已完成',
      'workbench.status.idle': '空闲',
      'workbench.status.approval': '待审批',
      'workbench.status.planReview': '待审查计划',
      'workbench.status.question': '待回答',
      'workbench.session.noWorkspace': '未关联工作区',
      'workbench.monitor.title': '监控大屏',
      'workbench.monitor.body': '把所有会话铺在一张大屏上，持续盯住运行状态与待处理事项。',
      'workbench.monitor.cta': '打开监控大屏',
      'workbench.workspaces.title': '工作区',
      'workbench.workspaces.empty': '还没有登记工作区',
      'workbench.workspaces.unknown': '未命名工作区',
      'workbench.quick.title': '快捷操作',
    },
    en: {
      'nav.workbench': 'Workbench',
      'workbench.eyebrow': 'AURORA',
      'workbench.title': 'Aurora Workbench',
      'workbench.tagline': 'A multi-session workbench — see everything that is happening at a glance.',
      'workbench.clock': 'Local time',
      'workbench.loading': 'Loading sessions…',
      'workbench.action.newSession': 'New session',
      'workbench.action.openMonitor': 'Monitor',
      'workbench.action.openPlugins': 'Plugin settings',
      'workbench.action.viewAll': 'View all on the monitor',
      'workbench.kpi.total': 'Sessions',
      'workbench.kpi.running': 'Running',
      'workbench.kpi.pending': 'Pending',
      'workbench.kpi.workspaces': 'Workspaces',
      'workbench.kpi.totalHint': 'Not archived',
      'workbench.kpi.runningHint': 'Currently generating',
      'workbench.kpi.pendingHint': 'Waiting for your call',
      'workbench.kpi.workspacesHint': 'Registered folders',
      'workbench.recent.title': 'Recent sessions',
      'workbench.recent.hint': 'Sorted by last activity',
      'workbench.recent.emptyTitle': 'Nothing recent yet',
      'workbench.recent.emptyBody': 'Start a new session, or open the monitor to browse every session.',
      'workbench.emptyTitle': 'Start with one sentence',
      'workbench.emptyBody': 'This is the Aurora workbench. After your first message, sessions appear here as aurora cards.',
      'workbench.status.running': 'Running',
      'workbench.status.pending': 'Pending',
      'workbench.status.done': 'Finished',
      'workbench.status.idle': 'Idle',
      'workbench.status.approval': 'Approval',
      'workbench.status.planReview': 'Plan review',
      'workbench.status.question': 'Question',
      'workbench.session.noWorkspace': 'No workspace',
      'workbench.monitor.title': 'Monitor',
      'workbench.monitor.body': 'Lay every session out on one big board and keep an eye on running work and pending decisions.',
      'workbench.monitor.cta': 'Open monitor',
      'workbench.workspaces.title': 'Workspaces',
      'workbench.workspaces.empty': 'No workspaces yet',
      'workbench.workspaces.unknown': 'Untitled workspace',
      'workbench.quick.title': 'Quick actions',
    },
  };
})();
