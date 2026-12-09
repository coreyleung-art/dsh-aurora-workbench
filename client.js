window.__ModuleLoader__.load({
  id: 'dsh-aurora-workbench',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useMemo, useRef, useCallback } = React;
    const NS = 'aurora';
    const PARTS = {};

    /** Join truthy class names. */
    function auroraClsx(...values) {
      return values.filter((value) => typeof value === 'string' && value !== '').join(' ');
    }

    /**
     * Shared state for the aggregated-input design: the Monitor panel owns one
     * composer, so live cells suppress their own composer through a
     * `conversation.composer` chain election, and the dock borrows each cell's
     * session-scoped `inputActions` to submit text into the selected session.
     */
    const auroraMonitor = {
      /** Session ids currently displayed as transcript-only cells. */
      live: new Set(),
      /** sessionId → inputActions captured by its embedded cell. */
      inputs: new Map(),
      /** Panel-level callback invoked when a cell asks to become the input target. */
      selectListener: null,
      setLive(ids) {
        this.live.clear();
        for (const id of ids) this.live.add(id);
      },
      setInput(sessionId, actions) {
        this.inputs.set(sessionId, actions);
      },
      clearInput(sessionId, actions) {
        if (this.inputs.get(sessionId) === actions) this.inputs.delete(sessionId);
      },
      getInput(sessionId) {
        return this.inputs.get(sessionId);
      },
      select(sessionId) {
        if (typeof this.selectListener === 'function') this.selectListener(sessionId);
      },
      onSelect(listener) {
        this.selectListener = listener;
        return () => {
          if (this.selectListener === listener) this.selectListener = null;
        };
      },
    };

    /** Active browser locale for Intl formatting. */
    function auroraLocale() {
      const language = typeof document !== 'undefined' ? document.documentElement.lang : '';
      return language !== '' ? language : 'zh-CN';
    }

    /** Human relative time for session timestamps. */
    function auroraFormatRelative(ms) {
      if (!Number.isFinite(ms)) return '';
      const delta = ms - Date.now();
      const abs = Math.abs(delta);
      const units = [
        ['second', 60 * 1000],
        ['minute', 60 * 60 * 1000],
        ['hour', 24 * 60 * 60 * 1000],
        ['day', 30 * 24 * 60 * 60 * 1000],
        ['month', 12 * 30 * 24 * 60 * 60 * 1000],
        ['year', Number.POSITIVE_INFINITY],
      ];
      const format = new Intl.RelativeTimeFormat(auroraLocale(), { numeric: 'auto' });
      if (abs < 45 * 1000) return format.format(0, 'second');
      let previous = 1;
      for (const [unit, limit] of units) {
        const amount = Math.round(delta / previous);
        if (Math.abs(amount) < limit / previous || unit === 'year') {
          return format.format(amount, unit);
        }
        previous = limit;
      }
      return format.format(0, 'second');
    }

    /** Local wall clock text. */
    function auroraFormatClock(ms, withSeconds) {
      const date = new Date(ms);
      return date.toLocaleTimeString(auroraLocale(), {
        hour: '2-digit',
        minute: '2-digit',
        ...(withSeconds === true ? { second: '2-digit' } : {}),
      });
    }

    /** Re-render periodically; used for relative timestamps and the clock. */
    function auroraUseNow(intervalMs) {
      const [now, setNow] = useState(() => Date.now());
      useEffect(() => {
        const timer = setInterval(() => {
          setNow(Date.now());
        }, intervalMs);
        return () => {
          clearInterval(timer);
        };
      }, [intervalMs]);
      return now;
    }

    /** Normalize the per-session status map entry into a small presentation value. */
    function auroraSessionStatus(statusMap, sessionId) {
      const status = statusMap === undefined ? undefined : statusMap.get(sessionId);
      const pendingKind = status === undefined ? undefined : status.pendingInteraction === undefined ? undefined : status.pendingInteraction.kind;
      if (pendingKind === 'approval' || pendingKind === 'plan-review' || pendingKind === 'question') {
        return { kind: 'pending', pendingKind };
      }
      if (status !== undefined && status.running === true) return { kind: 'running' };
      if (status !== undefined && status.completionUnread === true) return { kind: 'done' };
      return { kind: 'idle' };
    }

    /** The workspace item owning one session, when the snapshot is ready. */
    function auroraWorkspaceOf(workspaceSnapshot, sessionId) {
      if (workspaceSnapshot === undefined || workspaceSnapshot.items === undefined) return undefined;
      return workspaceSnapshot.items.find((item) => Array.isArray(item.sessionIds) && item.sessionIds.includes(sessionId));
    }

    /** Title fallback shared by both panels. */
    function auroraSessionTitle(summary) {
      if (summary === undefined) return '';
      const title = summary.displayTitle !== undefined && summary.displayTitle !== '' ? summary.displayTitle : summary.title;
      return title === undefined || title === '' ? summary.id.slice(0, 8) : title;
    }

PARTS.brand = (() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Aurora placeholder brand, first pass.
  //
  // The mark is an original "orbit grid": four rounded panes in a 2x2 layout
  // (the parallel sessions of the workbench) framed by one tilted elliptical
  // orbit (the command deck), with two aurora sparks on the major axis. The
  // canvas is 32x32 and every stroke weight is calibrated to stay legible at
  // 16px: panes >= 4.8 units, gaps >= 3.2 units, ring 1.7 units.
  //
  // Artwork colours are the only fixed colours here. UI surfaces and labels
  // always use the --dsw-alias-* theme tokens. The gradient's teal end is the
  // --dsw-alias-brand-primary token itself, so the mark follows the light/dark
  // palette automatically; the violet end is placeholder artwork.
  // ---------------------------------------------------------------------------

  const BR_VIOLET = '#7c5cff';
  const BR_BRAND = 'var(--dsw-alias-brand-primary)';
  const BR_VIEWBOX = '0 0 32 32';
  const BR_GRAD_ID = 'aurora-br-mark-grad';
  const BR_HERO_GRAD_ID = 'aurora-br-hero-grad';
  const BR_HALO_ID = 'aurora-br-hero-halo';

  const BR_ORBIT = { cx: 16, cy: 16, rx: 15.8, ry: 10.6, rotate: -33 };
  const BR_TILE_SIZE = 9.6;
  const BR_TILE_RADIUS = 2.8;
  const BR_TILES = [
    [4.8, 4.8],
    [17.6, 4.8],
    [4.8, 17.6],
    [17.6, 17.6],
  ];
  // Major-axis ends of the orbit above/below the panes (already rotated).
  const BR_SPARK_BRAND = { cx: 29.2, cy: 7.4, r: 1.8 };
  const BR_SPARK_VIOLET = { cx: 2.8, cy: 24.6, r: 1.15 };

  const brand = {
    name: 'AURORA',
    nameZh: '极光',
    taglineZh: '多会话并行指挥台',
    taglineEn: 'A multi-session command deck',
  };

  // Only tokens from CONTRACT.md's allowed alias list. Both keys are required
  // by the brand contract; the values are tuned to stay quiet behind the
  // official surfaces while still reading as Aurora.
  const palette = {
    '--dsw-alias-brand-primary': { light: '#0e7c6b', dark: '#5eead4' },
    '--dsw-specific-sidebar-fill': { light: '#f6faf9', dark: '#161d1f' },
  };

  /** Shared gradient definition (teal end = brand token, violet end = artwork). */
  function BRAuroraGradient(id) {
    return h('linearGradient', {
      id,
      gradientUnits: 'userSpaceOnUse',
      x1: '4.8',
      y1: '26.4',
      x2: '27.4',
      y2: '5.4',
    }, h('stop', { offset: '0', style: { stopColor: BR_BRAND } }),
      h('stop', { offset: '1', style: { stopColor: BR_VIOLET } }));
  }

  /** Shared geometry so the sidebar mark, hero mark, and SVG assets stay twins. */
  function BRMarkArt(hero) {
    const gradientId = hero ? BR_HERO_GRAD_ID : BR_GRAD_ID;
    return [
      h('defs', { key: 'defs' },
        BRAuroraGradient(gradientId),
        hero === true ? h('radialGradient', {
          id: BR_HALO_ID,
          cx: '50%',
          cy: '50%',
          r: '50%',
        },
          h('stop', { offset: '0', style: { stopColor: BR_BRAND, stopOpacity: 0.3 } }),
          h('stop', { offset: '0.62', style: { stopColor: BR_BRAND, stopOpacity: 0.1 } }),
          h('stop', { offset: '1', style: { stopColor: BR_BRAND, stopOpacity: 0 } })) : null),
      hero === true ? h('circle', {
        key: 'halo',
        cx: 16,
        cy: 16,
        r: 15.6,
        fill: 'url(#' + BR_HALO_ID + ')',
      }) : null,
      h('ellipse', {
        key: 'orbit',
        cx: BR_ORBIT.cx,
        cy: BR_ORBIT.cy,
        rx: BR_ORBIT.rx,
        ry: BR_ORBIT.ry,
        transform: 'rotate(' + BR_ORBIT.rotate + ' ' + BR_ORBIT.cx + ' ' + BR_ORBIT.cy + ')',
        fill: 'none',
        stroke: 'url(#' + gradientId + ')',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        opacity: 0.92,
      }),
      ...BR_TILES.map((tile, index) => h('rect', {
        key: 'pane-' + index,
        x: tile[0],
        y: tile[1],
        width: BR_TILE_SIZE,
        height: BR_TILE_SIZE,
        rx: BR_TILE_RADIUS,
        fill: 'url(#' + gradientId + ')',
      })),
      h('circle', {
        key: 'spark-brand',
        cx: BR_SPARK_BRAND.cx,
        cy: BR_SPARK_BRAND.cy,
        r: BR_SPARK_BRAND.r,
        style: { fill: BR_BRAND },
      }),
      h('circle', {
        key: 'spark-violet',
        cx: BR_SPARK_VIOLET.cx,
        cy: BR_SPARK_VIOLET.cy,
        r: BR_SPARK_VIOLET.r,
        style: { fill: BR_VIOLET },
      }),
    ];
  }

  /** One renderer for both marks; `hero` adds the aurora halo behind the panes. */
  function BRMark({ size, className, hero }) {
    const px = typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : 24;
    return h('svg', {
      width: px,
      height: px,
      viewBox: BR_VIEWBOX,
      className: auroraClsx('aurora-br-mark', hero === true ? 'aurora-br-mark-hero' : null, className),
      'aria-hidden': 'true',
      focusable: 'false',
    }, ...BRMarkArt(hero === true));
  }

  /** Sidebar logo and rail mark: `renderSlot('sidebar.brand.mark', { size: 24 })`. */
  function AuroraMark(props) {
    const args = props === undefined || props === null ? {} : props;
    return h(BRMark, { size: args.size, className: args.className, hero: false });
  }

  /** Blank-session hero mark: `renderSlot('conversation.hero.brand.mark', { size: 34, className })`. */
  function AuroraHeroMark(props) {
    const args = props === undefined || props === null ? {} : props;
    return h(BRMark, { size: args.size, className: args.className, hero: true });
  }

  /**
   * Sidebar wordmark. The shell renders it inside `.brandName` (inline-flex,
   * 24px tall), so the wordmark is a compact two-row lockup: tracked AURORA
   * plus a 2px aurora underline. No external fonts: it inherits the UI stack.
   */
  function AuroraWordmark(props) {
    const args = props === undefined || props === null ? {} : props;
    const px = typeof args.size === 'number' && Number.isFinite(args.size) && args.size > 0 ? args.size : 16;
    const barHeight = Math.max(1.5, Math.round(px * 0.13 * 10) / 10);
    return h('span', {
      className: auroraClsx('aurora-br-wordmark', args.className),
      style: {
        display: 'inline-flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: '2px',
        minWidth: 0,
        maxWidth: '100%',
        color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        verticalAlign: 'middle',
      },
    }, h('span', {
      className: 'aurora-br-wordmark-text',
      style: {
        display: 'block',
        fontSize: px + 'px',
        fontWeight: 600,
        letterSpacing: '0.17em',
        lineHeight: Math.round(px * 1.12) + 'px',
      },
    }, brand.name), h('span', {
      className: 'aurora-br-wordmark-tick',
      'aria-hidden': 'true',
      style: {
        display: 'block',
        width: Math.round(px * 1.3) + 'px',
        height: barHeight + 'px',
        borderRadius: barHeight + 'px',
        background: 'linear-gradient(90deg, var(--dsw-alias-brand-primary), ' + BR_VIOLET + ')',
      },
    }));
  }

  /** Sidebar "workbench" glyph: a layout with a rail and two content rows. */
  function IconWorkbench(props) {
    const args = props === undefined || props === null ? {} : props;
    const px = typeof args.size === 'number' && Number.isFinite(args.size) && args.size > 0 ? args.size : 18;
    const active = args.active === true;
    return h('svg', {
      width: px,
      height: px,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.6,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      style: active ? { color: 'var(--dsw-alias-brand-primary)' } : undefined,
      'aria-hidden': 'true',
      focusable: 'false',
      className: auroraClsx('aurora-br-icon', args.className),
    }, h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3 }),
      h('path', { d: 'M9.2 4v16' }),
      h('path', { d: 'M12.8 9.3h5M12.8 13h3.4' }),
      active ? h('circle', { cx: 6.1, cy: 12, r: 1.15, fill: 'currentColor', stroke: 'none' }) : null);
  }

  /** Sidebar "monitor" glyph: a screen with an aurora pulse and a stand. */
  function IconMonitor(props) {
    const args = props === undefined || props === null ? {} : props;
    const px = typeof args.size === 'number' && Number.isFinite(args.size) && args.size > 0 ? args.size : 18;
    const active = args.active === true;
    return h('svg', {
      width: px,
      height: px,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.6,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      style: active ? { color: 'var(--dsw-alias-brand-primary)' } : undefined,
      'aria-hidden': 'true',
      focusable: 'false',
      className: auroraClsx('aurora-br-icon', args.className),
    }, h('rect', { x: 3, y: 4, width: 18, height: 13, rx: 2.6 }),
      h('path', { d: 'M6.6 11.9h2.1l1.5-3.4 2.1 6.2 1.5-2.8h2.6' }),
      h('path', { d: 'M9.2 21h5.6' }),
      h('path', { d: 'M12 17v4' }),
      active ? h('circle', { cx: 17.4, cy: 7.1, r: 1.05, fill: 'currentColor', stroke: 'none' }) : null);
  }

  return {
    brand,
    palette,
    AuroraMark,
    AuroraWordmark,
    AuroraHeroMark,
    IconWorkbench,
    IconMonitor,
    zh: { 'brand.tagline': brand.taglineZh },
    en: { 'brand.tagline': brand.taglineEn },
  };
})();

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

PARTS.monitor = (() => {
  'use strict';
  // Multi-session monitor board: one "window" per session, all visible at once.
  // v1 is a status-grid skeleton; the in-cell conversation mirror is a deliberate
  // placeholder for the next phase (see docs/monitor-plan.md).

  // ---- monitor-only constants (MON_ prefix, per fragment contract) ---------
  const MON_CLOCK_MS = 1000;
  const MON_RELATIVE_MS = 30000;
  const MON_FILTERS = ['all', 'running', 'pending'];
  const MON_DENSITIES = ['comfortable', 'compact'];
  const MON_COLUMNS = [2, 3, 4];
  const MON_LIVE_COLUMNS = 2;
  const MON_OVERVIEW_COLUMNS = 4;
  // Interactive cells mount a full Conversation (transcript + composer), so the
  // live set stays bounded; the rest of the board keeps the cheap status card.
  const MON_LIVE_LIMIT = 4;
  const MON_STATUS_RANK = { running: 0, pending: 1, done: 2, idle: 2 };
  const MON_PENDING_KEYS = {
    approval: 'monitor.status.approval',
    'plan-review': 'monitor.status.planReview',
    question: 'monitor.status.question',
  };

  const MON_STYLES = [
    '.aurora-mon{display:flex;flex-direction:column;height:100%;min-height:0;position:relative;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:1.5}',
    '.aurora-mon,.aurora-mon *{box-sizing:border-box}',
    '.aurora-mon-toolbar{display:flex;flex-direction:column;gap:10px;padding:14px 20px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}',
    '.aurora-mon-toolbar-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.aurora-mon-toolbar-bottom{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.aurora-mon-brand{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-brand-primary);font-size:10px;font-weight:600;letter-spacing:.12em}',
    '.aurora-mon-title{margin:0;font-size:16px;font-weight:600;letter-spacing:.01em}',
    '.aurora-mon-summary{font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-spacer{flex:1 1 auto}',
    '.aurora-mon-clock{font-size:13px;font-variant-numeric:tabular-nums;letter-spacing:.02em;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-group{display:inline-flex;align-items:center;gap:6px}',
    '.aurora-mon-chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:1;cursor:pointer}',
    '.aurora-mon-chip:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}',
    '.aurora-mon-chip[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
    '.aurora-mon-chip-count{font-size:10px;color:var(--dsw-alias-label-secondary);opacity:.8}',
    '.aurora-mon-chip[aria-pressed="true"] .aurora-mon-chip-count{color:var(--dsw-alias-brand-primary);opacity:1}',
    '.aurora-mon-seg{gap:0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}',
    '.aurora-mon-seg-btn{height:26px;padding:0 10px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:1;cursor:pointer}',
    '.aurora-mon-seg-btn:hover{color:var(--dsw-alias-label-primary)}',
    '.aurora-mon-seg-btn[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary)}',
    '.aurora-mon-chip:focus-visible,.aurora-mon-seg-btn:focus-visible,.aurora-mon-open:focus-visible,.aurora-mon-primary:focus-visible,.aurora-mon-secondary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
    '.aurora-mon-hint{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;border:1px dashed var(--dsw-alias-border-l1);font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.9}',
    '.aurora-mon-hint-dot{flex:none;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary)}',
    '.aurora-mon-body{flex:1 1 auto;min-height:0;overflow:auto;padding:16px 20px 22px}',
    '.aurora-mon-grid{display:grid;grid-auto-rows:252px;gap:14px;margin:0;padding:0}',
    '.aurora-mon-grid[data-cols="2"]{grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.aurora-mon-grid[data-cols="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}',
    '.aurora-mon-grid[data-cols="4"]{grid-template-columns:repeat(4,minmax(0,1fr))}',
    '@media (max-width: 1240px){.aurora-mon-grid[data-cols="4"]{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@media (max-width: 900px){.aurora-mon-grid[data-cols="2"],.aurora-mon-grid[data-cols="3"],.aurora-mon-grid[data-cols="4"]{grid-template-columns:minmax(0,1fr)}}',
    '.aurora-mon-cell{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;transition:border-color .15s ease,background-color .15s ease}',
    '.aurora-mon-cell::before{content:"";position:absolute;left:14px;right:14px;top:0;height:2px;border-radius:0 0 2px 2px;background:transparent}',
    '.aurora-mon-cell[data-status="running"]::before{background:var(--dsw-alias-state-success-primary)}',
    '.aurora-mon-cell[data-status="pending"]::before{background:var(--dsw-alias-state-warn-primary)}',
    '.aurora-mon-cell:hover{border-color:var(--dsw-alias-border-l2)}',
    '.aurora-mon-cell:focus-within{border-color:var(--dsw-alias-border-l2)}',
    '.aurora-mon-cell-head{display:flex;align-items:center;gap:8px;min-width:0}',
    '.aurora-mon-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}',
    '.aurora-mon-dot[data-status="running"]{background:var(--dsw-alias-state-success-primary)}',
    '.aurora-mon-dot[data-status="pending"]{background:var(--dsw-alias-state-warn-primary)}',
    '.aurora-mon-dot[data-status="done"]{background:var(--dsw-alias-brand-primary)}',
    '.aurora-mon-cell-title{flex:1 1 auto;min-width:0;margin:0;font-size:13px;font-weight:600;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.aurora-mon-cell-status{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-cell-status[data-status="running"]{color:var(--dsw-alias-state-success-primary)}',
    '.aurora-mon-cell-status[data-status="pending"]{color:var(--dsw-alias-state-warn-primary)}',
    '.aurora-mon-cell-status[data-status="done"]{color:var(--dsw-alias-brand-primary)}',
    '.aurora-mon-cell-meta{display:flex;align-items:center;gap:8px;margin-top:4px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-ws{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.aurora-mon-updated{flex:none;margin-left:auto}',
    '.aurora-mon-stage{position:relative;display:flex;align-items:flex-end;justify-content:center;flex:1 1 auto;min-height:0;margin:10px 0;padding:8px 10px;border:1px dashed var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}',
    '.aurora-mon-stage::before{content:"";position:absolute;left:50%;top:44%;width:6px;height:6px;margin-left:-3px;border-radius:2px;background:var(--dsw-alias-label-secondary);opacity:.25;box-shadow:11px 0 0 0 var(--dsw-alias-label-secondary),0 11px 0 0 var(--dsw-alias-label-secondary),11px 11px 0 0 var(--dsw-alias-label-secondary)}',
    '.aurora-mon-stage-note{position:relative;font-size:11px;line-height:1.4;text-align:center;color:var(--dsw-alias-label-secondary);opacity:.75}',
    '.aurora-mon-cell-foot{display:flex;align-items:center;gap:8px;min-height:26px}',
    '.aurora-mon-sid{flex:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;color:var(--dsw-alias-label-secondary);opacity:.7}',
    '.aurora-mon-open{margin-left:auto;height:26px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;line-height:1;white-space:nowrap;cursor:pointer}',
    '.aurora-mon-open:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary)}',
    '.aurora-mon-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:100%;padding:24px 16px;text-align:center;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-empty::before{content:"";width:9px;height:9px;margin-bottom:14px;border-radius:3px;background:var(--dsw-alias-brand-primary);opacity:.5;box-shadow:13px 0 0 0 var(--dsw-alias-brand-primary),0 13px 0 0 var(--dsw-alias-brand-primary),13px 13px 0 0 var(--dsw-alias-brand-primary)}',
    '.aurora-mon-empty h2{margin:0;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary)}',
    '.aurora-mon-empty p{max-width:360px;margin:0;font-size:12px;line-height:1.6}',
    '.aurora-mon-empty-actions{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:10px}',
    '.aurora-mon-primary{height:30px;padding:0 14px;border-radius:8px;border:1px solid var(--dsw-alias-brand-primary);background:transparent;color:var(--dsw-alias-brand-primary);font-family:inherit;font-size:12px;cursor:pointer}',
    '.aurora-mon-primary:hover{background:var(--dsw-alias-bg-layer-2)}',
    '.aurora-mon-secondary{height:30px;padding:0 14px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:12px;cursor:pointer}',
    '.aurora-mon-secondary:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}',
    '.aurora-mon[data-density="compact"] .aurora-mon-body{padding:12px 16px 18px}',
    '.aurora-mon[data-density="compact"] .aurora-mon-grid{grid-auto-rows:220px;gap:10px}',
    '.aurora-mon[data-density="compact"] .aurora-mon-cell{padding:10px 12px;border-radius:10px}',
    '.aurora-mon[data-density="compact"] .aurora-mon-cell-title{font-size:12px}',
    '.aurora-mon[data-density="compact"] .aurora-mon-stage{margin:6px 0;padding:6px 8px}',
    // ---- Live (interactive) cells -------------------------------------
    '.aurora-mon[data-mode="live"] .aurora-mon-grid{grid-auto-rows:340px}',
    '.aurora-mon[data-mode="live"][data-density="compact"] .aurora-mon-grid{grid-auto-rows:310px}',
    '.aurora-mon[data-mode="live"] .aurora-mon-cell{padding:10px 12px}',
    '.aurora-mon-chat{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;margin:8px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-base)}',
    '.aurora-mon-chat>*{flex:1 1 auto;min-height:0}',
    // ---- Aggregated input: one composer for the whole board ------------
    // Cells keep only the transcript: hide the default composer inside our own
    // cell wrapper. Composer takeovers (approval / plan / question) render as a
    // sibling of this fallback anchor, so they stay visible and answerable.
    '.aurora-mon-chat [data-chain-overlay-fallback="conversation.composer"]{display:none !important}',
    '.aurora-mon-cell[data-selected="true"]{border-color:var(--dsw-alias-brand-primary)}',
    '.aurora-mon-cell-target{flex:none;font-size:10px;line-height:1;padding:2px 6px;border-radius:999px;border:1px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
    '.aurora-mon-dock{flex:none;display:flex;flex-direction:column;gap:8px;padding:10px 20px 14px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}',
    '.aurora-mon-dock-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '.aurora-mon-dock-label{font-size:12px;color:var(--dsw-alias-label-secondary);margin-right:2px}',
    '.aurora-mon-dock-empty{font-size:11px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-dock-target{height:24px;padding:0 9px;max-width:220px}',
    '.aurora-mon-dock-target--active{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}',
    '.aurora-mon-dock-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}',
    '.aurora-mon-dock-dot[data-status="running"]{background:var(--dsw-alias-state-success-primary)}',
    '.aurora-mon-dock-dot[data-status="pending"]{background:var(--dsw-alias-state-warn-primary)}',
    '.aurora-mon-dock-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.aurora-mon-dock-open{margin-left:auto;height:24px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:11px;cursor:pointer}',
    '.aurora-mon-dock-open:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}',
    '.aurora-mon-dock-open:focus-visible,.aurora-mon-dock-target:focus-visible,.aurora-mon-dock-send:focus-visible,.aurora-mon-aggregated-pick:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.aurora-mon-dock-input{display:flex;align-items:flex-end;gap:8px}',
    '.aurora-mon-dock-text{flex:1 1 auto;min-height:44px;max-height:120px;resize:vertical;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:1.5}',
    '.aurora-mon-dock-text:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.aurora-mon-dock-send{height:32px;padding:0 16px;border-radius:8px;border:1px solid var(--dsw-alias-brand-primary);background:transparent;color:var(--dsw-alias-brand-primary);font-family:inherit;font-size:12px;cursor:pointer;flex:none}',
    '.aurora-mon-dock-send:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
    '.aurora-mon-dock-send:disabled{opacity:.45;cursor:not-allowed}',
    '.aurora-mon-dock-note{font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.8}',
    '.aurora-mon-dock-actions{display:flex;align-items:center;gap:6px;flex:none}',
    '.aurora-mon-dock-icon{width:32px;height:32px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}',
    '.aurora-mon-dock-icon:hover:not(:disabled){color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}',
    '.aurora-mon-dock-icon:disabled{opacity:.45;cursor:not-allowed}',
    '.aurora-mon-dock-icon:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.aurora-mon-dock-file{display:none}',
    '.aurora-mon-attach-row{display:flex;flex-wrap:wrap;gap:6px}',
    '.aurora-mon-attach-chip{display:inline-flex;align-items:center;gap:6px;height:24px;max-width:220px;padding:0 6px 0 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-size:11px;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-attach-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.aurora-mon-attach-remove{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:13px;line-height:1;cursor:pointer;padding:0 2px}',
    '.aurora-mon-attach-remove:hover{color:var(--dsw-alias-state-error-primary)}',
    '.aurora-mon-dock-error{font-size:11px;color:var(--dsw-alias-state-error-primary)}',
    '.aurora-mon-composer-body{display:flex;flex-direction:column;gap:8px;min-width:0}',
    '.aurora-mon-composer-targets{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    // Floating composer + minimised ball.
    '.aurora-mon-float{position:absolute;z-index:40;display:flex;flex-direction:column;gap:8px;width:min(440px,calc(100% - 16px));padding:10px 12px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-overlay);box-shadow:0 12px 32px color-mix(in srgb, var(--dsw-alias-label-secondary) 22%, transparent)}',
    '.aurora-mon-float-head{display:flex;align-items:center;gap:6px;cursor:grab;touch-action:none;user-select:none;min-width:0}',
    '.aurora-mon-float-head:active{cursor:grabbing}',
    '.aurora-mon-float-grip{flex:none;font-size:10px;letter-spacing:-2px;color:var(--dsw-alias-label-secondary);opacity:.7}',
    '.aurora-mon-float-title{flex:none;font-size:11px;font-weight:600;letter-spacing:.02em;color:var(--dsw-alias-label-secondary)}',
    '.aurora-mon-float-action{flex:none;height:22px;padding:0 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:11px;cursor:pointer}',
    '.aurora-mon-float-action:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}',
    '.aurora-mon-float-action:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.aurora-mon-float .aurora-mon-dock-text{background:var(--dsw-alias-bg-base)}',
    '.aurora-mon-ball{position:absolute;z-index:41;width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);cursor:grab;touch-action:none;box-shadow:0 8px 20px color-mix(in srgb, var(--dsw-alias-label-secondary) 22%, transparent)}',
    '.aurora-mon-ball:active{cursor:grabbing}',
    '.aurora-mon-ball:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
    '.aurora-mon-ball-dot{position:absolute;top:7px;right:7px;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);border:1px solid var(--dsw-alias-bg-overlay)}',
    '.aurora-mon-ball-dot[data-status="running"]{background:var(--dsw-alias-state-success-primary)}',
    '.aurora-mon-ball-dot[data-status="pending"]{background:var(--dsw-alias-state-warn-primary)}',
  ].join('');

  // ---- small pure helpers ------------------------------------------------
  function monWorkspaceLabel(workspace, t) {
    if (workspace !== undefined && workspace !== null) {
      if (typeof workspace.title === 'string' && workspace.title !== '') return workspace.title;
      if (typeof workspace.path === 'string' && workspace.path !== '') {
        const parts = workspace.path.split(/[\\/]+/).filter((part) => part !== '');
        if (parts.length > 0) return parts[parts.length - 1];
      }
    }
    return t('monitor.noWorkspace');
  }

  function monStatusKey(status) {
    if (status.kind === 'pending') {
      const pendingKey = MON_PENDING_KEYS[status.pendingKind];
      if (pendingKey !== undefined) return pendingKey;
    }
    return 'monitor.status.' + status.kind;
  }

  function monUpdatedAt(summary) {
    return Number.isFinite(summary.updatedAt) ? summary.updatedAt : 0;
  }

  function monShortId(sessionId) {
    return typeof sessionId === 'string' ? sessionId.slice(0, 8) : '';
  }

  function monEmptySessions() {
    return { ids: [], byId: {} };
  }

  function monEmptyStatuses() {
    return new Map();
  }

  function monEmptyWorkspaces() {
    return { items: [], archivedSessionIds: [] };
  }

  // ---- components ---------------------------------------------------------
  /** The clock ticks on its own so the whole board does not re-render every second. */
  function MonitorClock({ t }) {
    const now = auroraUseNow(MON_CLOCK_MS);
    return h('span', { className: 'aurora-mon-clock', 'aria-label': t('monitor.clockAria') }, auroraFormatClock(now));
  }

  /** Keep a failing embedded occurrence inside its own cell. */
  class MonitorChatBoundary extends React.Component {
    constructor(props) {
      super(props);
      this.state = { failed: false };
    }

    static getDerivedStateFromError() {
      return { failed: true };
    }

    render() {
      if (this.state.failed) {
        return h('div', { className: 'aurora-mon-stage' },
          h('span', { className: 'aurora-mon-stage-note' }, this.props.fallback));
      }
      return this.props.children;
    }
  }

  /**
   * Interactive cell body: retain the Session, bind its scope, and render the
   * shared Conversation factory in its embedded occurrence (the same supported
   * embedding the Subagent sidebar chat uses: real transcript + composer, no
   * duplicated main header). The reference is released when the cell unmounts.
   */
  function MonitorChatStage({ t, sessionId, retainSession, SessionProvider, renderSlot }) {
    const [reference, setReference] = useState(null);
    const [state, setState] = useState('loading');

    useEffect(() => {
      let disposed = false;
      let retained;
      try {
        retained = typeof retainSession === 'function' ? retainSession(sessionId) : undefined;
      } catch (_error) {
        retained = undefined;
      }
      if (retained === undefined || retained === null) {
        setState('failed');
        return undefined;
      }
      if (disposed) {
        try {
          retained.release();
        } catch (_error) {
          // Already gone.
        }
        return undefined;
      }
      setReference(retained);
      setState('ready');
      return () => {
        disposed = true;
        try {
          retained.release();
        } catch (_error) {
          // Already released by the Host.
        }
      };
    }, [sessionId, retainSession]);

    if (state === 'failed') {
      return h('div', { className: 'aurora-mon-stage' },
        h('span', { className: 'aurora-mon-stage-note' }, t('monitor.cell.failed')));
    }
    if (reference === null) {
      return h('div', { className: 'aurora-mon-stage' },
        h('span', { className: 'aurora-mon-stage-note' }, t('monitor.cell.loading')));
    }
    return h('div', { className: 'aurora-mon-chat' },
      h(MonitorChatBoundary, { fallback: t('monitor.cell.failed') },
        h(SessionProvider, { session: reference }, renderSlot('aurora.monitor.chat', {}))));
  }

  /**
   * One embedded Conversation occurrence for a cell's Session. The per-cell
   * composer is suppressed by the plugin's `conversation.composer` chain entry;
   * this wrapper only captures the session's input facade for the shared dock.
   */
  function MonitorCellChat(props) {
    const sessionId = props.sessionId;
    const inputActions = props.inputActions;
    useEffect(() => {
      if (typeof sessionId !== 'string' || inputActions === undefined || inputActions === null) return undefined;
      auroraMonitor.setInput(sessionId, inputActions);
      return () => {
        auroraMonitor.clearInput(sessionId, inputActions);
      };
    }, [sessionId, inputActions]);
    return props.renderFactorySlot('conversation.content', {
      variant: 'embedded',
      phase: 'active',
      hero: false,
    }, { slots: { views: MonitorFixedChat } });
  }

  /** Pin the embedded occurrence to the durable Chat transcript. */
  function MonitorFixedChat(props) {
    return props.renderSlot('conversation.session', { view: 'chat' });
  }

  /**
   * The single aggregated composer. It borrows the selected live cell's official
   * `inputActions` (setDraft + submit) so the message goes through the same
   * Session input path as the normal composer.
   *
   * Two presentations share the same state:
   * - `dock` (default): a bar at the bottom of the board;
   * - `floating`: a draggable card anywhere in the panel, collapsible to a ball.
   */
  function MonitorComposer(props) {
    const { t, targets, selectedId, onSelect, onOpen } = props;
    const composerBridge = props.composerBridge === undefined || props.composerBridge === null ? {} : props.composerBridge;
    const mode = props.mode === 'floating' ? 'floating' : 'dock';
    const minimized = mode === 'floating' && props.minimized === true;
    const position = props.position;
    const rootRef = props.rootRef;
    const [value, setValue] = useState('');
    const [attached, setAttached] = useState([]);
    const [busy, setBusy] = useState(false);
    const [errorText, setErrorText] = useState('');
    const dragRef = useRef(null);
    const cardRef = useRef(null);
    const ballRef = useRef(null);
    const fileRef = useRef(null);
    const attachedRef = useRef([]);
    attachedRef.current = attached;
    const selected = targets.find((target) => target.id === selectedId);
    const title = selected === undefined ? '' : selected.title;
    const canSend = selectedId !== null
      && (value.trim() !== '' || attached.length > 0)
      && auroraMonitor.getInput(selectedId) !== undefined
      && busy !== true;

    const clearAttachments = (sessionId) => {
      const list = attachedRef.current;
      if (sessionId === null || list.length === 0) {
        setAttached([]);
        return;
      }
      const actions = auroraMonitor.getInput(sessionId);
      for (const item of list) {
        try {
          if (actions !== undefined) actions.removeAttachment(item.id);
        } catch (_error) {
          // The draft was already replaced; releasing the runtime copy is enough.
        }
        try {
          if (typeof composerBridge.release === 'function') composerBridge.release(item.id);
        } catch (_error) {
          // Already released.
        }
      }
      setAttached([]);
    };

    const switchTarget = (sessionId) => {
      clearAttachments(selectedId);
      setErrorText('');
      onSelect(sessionId);
    };

    const attachFiles = (files) => {
      if (selectedId === null || files.length === 0) return;
      if (typeof composerBridge.attach !== 'function') {
        setErrorText(t('monitor.dock.attachUnavailable'));
        return;
      }
      const actions = auroraMonitor.getInput(selectedId);
      if (actions === undefined) return;
      try {
        const created = composerBridge.attach(selectedId, files);
        if (created.length === 0) return;
        actions.addAttachments(created.map((item) => item.id));
        setAttached((current) => [...current, ...created]);
        setErrorText('');
      } catch (_error) {
        setErrorText(t('monitor.dock.attachUnavailable'));
      }
    };

    const submit = () => {
      if (!canSend) return;
      const actions = auroraMonitor.getInput(selectedId);
      if (actions === undefined) return;
      const attachments = attachedRef.current;
      const send = () => {
        try {
          if (value.trim() !== '') actions.setDraft(value);
          actions.submit();
          setValue('');
          setAttached([]);
          setErrorText('');
        } catch (_error) {
          setErrorText(t('monitor.dock.sendFailed'));
        }
      };
      if (attachments.length > 0 && typeof composerBridge.wait === 'function') {
        setBusy(true);
        Promise.resolve(composerBridge.wait(attachments)).then((ready) => {
          setBusy(false);
          if (ready === false) {
            setErrorText(t('monitor.dock.uploadFailed'));
            return;
          }
          send();
        }, () => {
          setBusy(false);
          setErrorText(t('monitor.dock.uploadFailed'));
        });
        return;
      }
      send();
    };

    // Place a freshly detached composer near the bottom-right of the board.
    useEffect(() => {
      if (mode !== 'floating' || position !== null) return undefined;
      const root = rootRef === undefined || rootRef === null ? null : rootRef.current;
      if (root === null || root === undefined) return undefined;
      const width = minimized ? 52 : Math.min(460, Math.max(280, root.clientWidth - 16));
      props.onPositionChange({
        x: Math.max(8, root.clientWidth - width - 20),
        y: Math.max(8, root.clientHeight - 280),
      });
      return undefined;
    }, [mode, position, minimized, rootRef]);

    const pointerDown = (event) => {
      if (event.button !== 0 || position === null) return;
      const element = minimized ? ballRef.current : cardRef.current;
      const root = rootRef === undefined || rootRef === null ? null : rootRef.current;
      if (element === null || root === null || root === undefined) return;
      const rect = element.getBoundingClientRect();
      const panel = root.getBoundingClientRect();
      event.preventDefault();
      if (typeof event.currentTarget.setPointerCapture === 'function') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch (_error) {
          // Pointer capture is best-effort across embedded shells.
        }
      }
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: position.x,
        originY: position.y,
        width: rect.width,
        height: rect.height,
        panelWidth: panel.width,
        panelHeight: panel.height,
        moved: 0,
        minimized,
      };
    };

    const pointerMove = (event) => {
      const drag = dragRef.current;
      if (drag === null || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      drag.moved = Math.abs(dx) + Math.abs(dy);
      const maxX = Math.max(8, drag.panelWidth - drag.width - 8);
      const maxY = Math.max(8, drag.panelHeight - drag.height - 8);
      props.onPositionChange({
        x: Math.min(Math.max(8, drag.originX + dx), maxX),
        y: Math.min(Math.max(8, drag.originY + dy), maxY),
      });
    };

    const pointerUp = (event) => {
      const drag = dragRef.current;
      if (drag === null || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      if (drag.minimized && drag.moved < 4) props.onMinimizedChange(false);
    };

    const removeAttachment = (id) => {
      const actions = auroraMonitor.getInput(selectedId);
      try {
        if (actions !== undefined) actions.removeAttachment(id);
      } catch (_error) {
        // The draft no longer holds it.
      }
      try {
        if (typeof composerBridge.release === 'function') composerBridge.release(id);
      } catch (_error) {
        // Already released.
      }
      setAttached((current) => current.filter((item) => item.id !== id));
    };

    const inputBody = () => h('div', { className: 'aurora-mon-composer-body' },
      h('div', { className: 'aurora-mon-composer-targets' },
        targets.length === 0
          ? h('span', { className: 'aurora-mon-dock-empty' }, t('monitor.dock.noTarget'))
          : targets.map((target) => h('button', {
            key: target.id,
            type: 'button',
            className: auroraClsx('aurora-mon-chip', 'aurora-mon-dock-target', selectedId === target.id ? 'aurora-mon-dock-target--active' : undefined),
            'aria-pressed': selectedId === target.id,
            title: target.title,
            onPointerDown: (event) => {
              event.stopPropagation();
            },
            onClick: () => {
              switchTarget(target.id);
            },
          },
            h('span', { className: 'aurora-mon-dock-dot', 'data-status': target.statusKind, 'aria-hidden': true }),
            h('span', { className: 'aurora-mon-dock-name' }, target.title)))),
      attached.length === 0
        ? null
        : h('div', { className: 'aurora-mon-attach-row' },
          attached.map((item) => h('span', { key: item.id, className: 'aurora-mon-attach-chip' },
            h('span', { className: 'aurora-mon-attach-name', title: item.name }, item.name === '' ? t('monitor.dock.attachmentFallback') : item.name),
            h('button', {
              type: 'button',
              className: 'aurora-mon-attach-remove',
              'aria-label': t('monitor.dock.removeAttachment'),
              onPointerDown: (event) => {
                event.stopPropagation();
              },
              onClick: () => {
                removeAttachment(item.id);
              },
            }, '×')))),
      h('div', { className: 'aurora-mon-dock-input' },
        h('textarea', {
          className: 'aurora-mon-dock-text',
          rows: 2,
          value,
          placeholder: selected === undefined ? t('monitor.dock.noTarget') : t('monitor.dock.placeholder', { title }),
          'aria-label': t('monitor.dock.aria'),
          onChange: (event) => {
            setValue(event.target.value);
          },
          onDragOver: (event) => {
            event.preventDefault();
            event.stopPropagation();
          },
          onDrop: (event) => {
            event.preventDefault();
            event.stopPropagation();
            const files = event.dataTransfer !== undefined && event.dataTransfer !== null && event.dataTransfer.files !== undefined
              ? Array.from(event.dataTransfer.files)
              : [];
            attachFiles(files);
          },
          onPaste: (event) => {
            const files = event.clipboardData !== undefined && event.clipboardData !== null && event.clipboardData.files !== undefined
              ? Array.from(event.clipboardData.files)
              : [];
            if (files.length === 0) return;
            event.preventDefault();
            attachFiles(files);
          },
          onKeyDown: (event) => {
            if (event.nativeEvent !== undefined && event.nativeEvent.isComposing === true) return;
            if (event.key !== 'Enter' || event.shiftKey === true) return;
            event.preventDefault();
            submit();
          },
        }),
        h('div', { className: 'aurora-mon-dock-actions' },
          h('button', {
            type: 'button',
            className: 'aurora-mon-dock-icon',
            title: t('monitor.dock.attach'),
            'aria-label': t('monitor.dock.attach'),
            disabled: selectedId === null,
            onClick: () => {
              if (fileRef.current !== null && fileRef.current !== undefined) fileRef.current.click();
            },
          },
            h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true },
              h('path', { d: 'M20 11.5 12.6 19a4.4 4.4 0 0 1-6.2-6.2l7.4-7.4a3 3 0 0 1 4.2 4.2l-7.4 7.4a1.6 1.6 0 0 1-2.2-2.2l6.8-6.8' }))),
          h('button', {
            type: 'button',
            className: 'aurora-mon-dock-send',
            disabled: !canSend,
            onClick: submit,
          }, busy === true ? t('monitor.dock.uploading') : t('monitor.dock.send')))),
      h('input', {
        ref: fileRef,
        type: 'file',
        multiple: true,
        className: 'aurora-mon-dock-file',
        onChange: (event) => {
          const files = event.target.files === undefined || event.target.files === null ? [] : Array.from(event.target.files);
          event.target.value = '';
          attachFiles(files);
        },
      }),
      errorText === ''
        ? null
        : h('div', { className: 'aurora-mon-dock-error', role: 'alert' }, errorText),
      h('div', { className: 'aurora-mon-dock-note' },
        selected === undefined
          ? t('monitor.dock.noTarget')
          : t('monitor.dock.note', { title })));

    if (mode === 'dock') {
      return h('div', { className: 'aurora-mon-dock', 'aria-label': t('monitor.dock.aria') },
        h('div', { className: 'aurora-mon-dock-head' },
          h('span', { className: 'aurora-mon-dock-label' }, t('monitor.dock.targetLabel')),
          h('span', { className: 'aurora-mon-spacer' }),
          selected === undefined
            ? null
            : h('button', {
              type: 'button',
              className: 'aurora-mon-dock-open',
              onClick: () => {
                onOpen(selectedId);
              },
            }, t('monitor.dock.open')),
          h('button', {
            type: 'button',
            className: 'aurora-mon-dock-open',
            onClick: () => {
              props.onModeChange('floating');
            },
          }, t('monitor.dock.float'))),
        inputBody());
    }

    if (minimized) {
      return h('button', {
        ref: ballRef,
        type: 'button',
        className: 'aurora-mon-ball',
        style: { left: position === null ? 24 : position.x + 'px', top: position === null ? 24 : position.y + 'px' },
        'aria-label': t('monitor.dock.expand'),
        title: t('monitor.dock.expand'),
        onPointerDown: pointerDown,
        onPointerMove: pointerMove,
        onPointerUp: pointerUp,
        onPointerCancel: pointerUp,
        onClick: () => {
          if (dragRef.current === null) return;
        },
      },
        h('span', { className: 'aurora-mon-ball-dot', 'data-status': selected === undefined ? 'idle' : selected.statusKind, 'aria-hidden': true }),
        h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true },
          h('path', { d: 'M4 6.5h16v9H9.5L5 19v-3.5H4z' })));
    }

    return h('div', {
      ref: cardRef,
      className: 'aurora-mon-float',
      style: { left: position === null ? 24 : position.x + 'px', top: position === null ? 24 : position.y + 'px' },
      role: 'dialog',
      'aria-label': t('monitor.dock.aria'),
    },
      h('div', {
        className: 'aurora-mon-float-head',
        onPointerDown: pointerDown,
        onPointerMove: pointerMove,
        onPointerUp: pointerUp,
        onPointerCancel: pointerUp,
      },
        h('span', { className: 'aurora-mon-float-grip', 'aria-hidden': true }, '⣿'),
        h('span', { className: 'aurora-mon-float-title' }, t('monitor.float.title')),
        h('span', { className: 'aurora-mon-spacer' }),
        h('button', {
          type: 'button',
          className: 'aurora-mon-float-action',
          onPointerDown: (event) => {
            event.stopPropagation();
          },
          onClick: () => {
            props.onMinimizedChange(true);
          },
        }, t('monitor.dock.minimize')),
        h('button', {
          type: 'button',
          className: 'aurora-mon-float-action',
          onPointerDown: (event) => {
            event.stopPropagation();
          },
          onClick: () => {
            props.onModeChange('dock');
            props.onMinimizedChange(false);
          },
        }, t('monitor.dock.dock'))),
      inputBody());
  }

  /** One session window. Live mode embeds the real Conversation; overview keeps the status card. */
  function MonitorWindow({ t, summary, status, workspace, openSession, live, capped, selected, onSelect, retainSession, SessionProvider, renderSlot }) {
    const title = auroraSessionTitle(summary);
    const statusKey = monStatusKey(status);
    const workspaceLabel = monWorkspaceLabel(workspace, t);
    const workspacePath = workspace !== undefined && workspace !== null && typeof workspace.path === 'string' ? workspace.path : '';
    const interactive = live === true
      && typeof SessionProvider === 'function'
      && typeof renderSlot === 'function';
    return h('article', {
      className: 'aurora-mon-cell',
      role: 'listitem',
      'data-status': status.kind,
      'data-live': interactive ? 'true' : 'false',
      'data-selected': selected === true ? 'true' : undefined,
      title: interactive && selected !== true ? t('monitor.cell.selectHint') : undefined,
      onClick: () => {
        if (interactive && typeof onSelect === 'function') onSelect(summary.id);
      },
    },
      h('div', { className: 'aurora-mon-cell-head' },
        h('span', { className: 'aurora-mon-dot', 'data-status': status.kind, 'aria-hidden': true }),
        h('h2', { className: 'aurora-mon-cell-title', title: title }, title),
        selected === true ? h('span', { className: 'aurora-mon-cell-target' }, t('monitor.cell.target')) : null,
        h('span', { className: 'aurora-mon-cell-status', 'data-status': status.kind }, t(statusKey))),
      h('div', { className: 'aurora-mon-cell-meta' },
        h('span', { className: 'aurora-mon-ws', title: workspacePath !== '' ? workspacePath : workspaceLabel }, workspaceLabel),
        h('span', { className: 'aurora-mon-updated' }, auroraFormatRelative(summary.updatedAt))),
      interactive
        ? h(MonitorChatStage, {
          t,
          sessionId: summary.id,
          retainSession,
          SessionProvider,
          renderSlot,
        })
        : h('div', { className: 'aurora-mon-stage' },
          h('span', { className: 'aurora-mon-stage-note' }, t(capped === true ? 'monitor.cell.capped' : 'monitor.cell.placeholder'))),
      h('div', { className: 'aurora-mon-cell-foot' },
        h('code', { className: 'aurora-mon-sid', title: summary.id }, '#' + monShortId(summary.id)),
        h('button', {
          type: 'button',
          className: 'aurora-mon-open',
          'aria-label': t('monitor.openAria', { title: title }),
          onClick: () => openSession(summary.id),
        }, t('monitor.open'))));
  }

  function MonitorPanel(props) {
    const t = props.t;
    const brand = props.brand;
    const openSession = typeof props.openSession === 'function' ? props.openSession : () => {};
    const newSession = typeof props.newSession === 'function' ? props.newSession : () => {};
    const retainSession = props.retainSession;
    const composerBridge = props.composerBridge;
    const SessionProvider = props.SessionProvider;
    const renderSlot = props.renderSlot;
    const useSessions = typeof props.useSessions === 'function' ? props.useSessions : monEmptySessions;
    const useSessionStatus = typeof props.useSessionStatus === 'function' ? props.useSessionStatus : monEmptyStatuses;
    const useWorkspaces = typeof props.useWorkspaces === 'function' ? props.useWorkspaces : monEmptyWorkspaces;

    const [filter, setFilter] = useState('all');
    const [density, setDensity] = useState('comfortable');
    const [columns, setColumns] = useState(MON_LIVE_COLUMNS);
    const [mode, setMode] = useState('live');
    const [requestedTarget, setRequestedTarget] = useState(null);
    const [composerMode, setComposerMode] = useState('dock');
    const [composerMin, setComposerMin] = useState(false);
    const [composerPos, setComposerPos] = useState(null);
    const rootRef = useRef(null);

    // Live embedding needs the session-scope provider and slot renderer from the
    // owning main entry; without them the board silently stays in overview mode.
    const canEmbed = typeof SessionProvider === 'function'
      && typeof renderSlot === 'function'
      && typeof retainSession === 'function';
    const live = mode === 'live' && canEmbed;

    const switchMode = (next) => {
      if (next === mode) return;
      setMode(next);
      if (next === 'live' && columns > 2) setColumns(2);
      if (next === 'overview' && columns < 3) setColumns(4);
    };

    const sessionsSnapshot = useSessions((state) => state);
    const statusMap = useSessionStatus((state) => state);
    const workspacesSnapshot = useWorkspaces((state) => state);

    // Slow tick only refreshes the relative timestamps; the clock is a separate component.
    auroraUseNow(MON_RELATIVE_MS);

    const archivedIds = useMemo(() => {
      const archived = workspacesSnapshot !== undefined && workspacesSnapshot !== null && Array.isArray(workspacesSnapshot.archivedSessionIds)
        ? workspacesSnapshot.archivedSessionIds
        : [];
      return new Set(archived);
    }, [workspacesSnapshot]);

    // Visible-by-default session set: drop blank and archived sessions.
    const rows = useMemo(() => {
      const ids = sessionsSnapshot !== undefined && sessionsSnapshot !== null && Array.isArray(sessionsSnapshot.ids)
        ? sessionsSnapshot.ids
        : [];
      const byId = sessionsSnapshot !== undefined && sessionsSnapshot !== null && sessionsSnapshot.byId !== undefined
        ? sessionsSnapshot.byId
        : {};
      const result = [];
      for (const id of ids) {
        const summary = byId[id];
        if (summary === undefined || summary === null) continue;
        if (summary.blank === true) continue;
        if (archivedIds.has(id)) continue;
        result.push({ id: id, summary: summary });
      }
      return result;
    }, [sessionsSnapshot, archivedIds]);

    const counts = useMemo(() => {
      const result = { all: rows.length, running: 0, pending: 0 };
      for (const row of rows) {
        const status = auroraSessionStatus(statusMap, row.id);
        if (status.kind === 'running') result.running += 1;
        else if (status.kind === 'pending') result.pending += 1;
      }
      return result;
    }, [rows, statusMap]);

    // running -> pending -> rest, then most recently updated first.
    const visible = useMemo(() => {
      const result = [];
      for (const row of rows) {
        const status = auroraSessionStatus(statusMap, row.id);
        if (filter !== 'all' && status.kind !== filter) continue;
        result.push({ id: row.id, summary: row.summary, status: status });
      }
      result.sort((left, right) => {
        const leftRank = MON_STATUS_RANK[left.status.kind] === undefined ? 2 : MON_STATUS_RANK[left.status.kind];
        const rightRank = MON_STATUS_RANK[right.status.kind] === undefined ? 2 : MON_STATUS_RANK[right.status.kind];
        if (leftRank !== rightRank) return leftRank - rightRank;
        return monUpdatedAt(right.summary) - monUpdatedAt(left.summary);
      });
      return result;
    }, [rows, statusMap, filter]);

    const hasSessions = rows.length > 0;

    // Bound the live set: each live cell mounts a full Conversation, so only the
    // first N visible rows embed; the rest keep the cheap status card.
    const liveIds = useMemo(() => {
      if (!live) return new Set();
      return new Set(visible.slice(0, MON_LIVE_LIMIT).map((row) => row.id));
    }, [live, visible]);

    const liveRows = useMemo(
      () => visible.filter((row) => liveIds.has(row.id)),
      [visible, liveIds],
    );
    const targetId = requestedTarget !== null && liveIds.has(requestedTarget)
      ? requestedTarget
      : (liveRows.length === 0 ? null : liveRows[0].id);

    // Share the live set with the composer-chain election and the cell strips,
    // then let cells ask the dock to become the input target.
    auroraMonitor.setLive(liveIds);
    auroraMonitor.selected = targetId;
    const onSelectTarget = (sessionId) => {
      setRequestedTarget(sessionId);
    };
    useEffect(() => auroraMonitor.onSelect(onSelectTarget), []);
    useEffect(() => () => {
      auroraMonitor.setLive([]);
      auroraMonitor.selected = null;
    }, []);

    const filterChip = (value) => h('button', {
      key: value,
      type: 'button',
      className: 'aurora-mon-chip',
      'aria-pressed': filter === value,
      onClick: () => {
        setFilter(value);
      },
    }, t('monitor.filter.' + value), h('span', { className: 'aurora-mon-chip-count' }, String(counts[value])));

    const densityButton = (value) => h('button', {
      key: value,
      type: 'button',
      className: 'aurora-mon-seg-btn',
      'aria-pressed': density === value,
      onClick: () => {
        setDensity(value);
      },
    }, t('monitor.density.' + value));

    const columnButton = (value) => h('button', {
      key: String(value),
      type: 'button',
      className: 'aurora-mon-seg-btn',
      'aria-pressed': columns === value,
      'aria-label': t('monitor.columnsValue', { count: value }),
      onClick: () => {
        setColumns(value);
      },
    }, String(value));

    const modeButton = (value) => h('button', {
      key: value,
      type: 'button',
      className: 'aurora-mon-seg-btn',
      'aria-pressed': mode === value,
      onClick: () => {
        switchMode(value);
      },
    }, t('monitor.mode.' + value));

    let body;
    if (visible.length === 0) {
      const emptyActions = [
        h('button', {
          key: 'new',
          type: 'button',
          className: 'aurora-mon-primary',
          onClick: newSession,
        }, t('monitor.empty.action')),
      ];
      if (hasSessions) {
        emptyActions.push(h('button', {
          key: 'reset',
          type: 'button',
          className: 'aurora-mon-secondary',
          onClick: () => {
            setFilter('all');
          },
        }, t('monitor.emptyFiltered.action')));
      }
      body = h('div', { className: 'aurora-mon-empty' },
        h('h2', null, t(hasSessions ? 'monitor.emptyFiltered.title' : 'monitor.empty.title')),
        h('p', null, t(hasSessions ? 'monitor.emptyFiltered.body' : 'monitor.empty.body')),
        h('div', { className: 'aurora-mon-empty-actions' }, emptyActions));
    } else {
      body = h('div', {
        className: 'aurora-mon-grid',
        role: 'list',
        'data-cols': String(columns),
        'data-mode': live ? 'live' : 'overview',
        'aria-label': t('monitor.gridAria'),
      }, visible.map((row) => h(MonitorWindow, {
        key: row.id,
        t: t,
        summary: row.summary,
        status: row.status,
        workspace: auroraWorkspaceOf(workspacesSnapshot, row.id),
        openSession: openSession,
        live: live && liveIds.has(row.id),
        capped: live && !liveIds.has(row.id),
        selected: targetId === row.id,
        onSelect: onSelectTarget,
        retainSession: retainSession,
        SessionProvider: SessionProvider,
        renderSlot: renderSlot,
      })));
    }

    const targets = liveRows.map((row) => ({
      id: row.id,
      title: auroraSessionTitle(row.summary),
      statusKind: row.status.kind,
    }));
    const composer = live && targets.length > 0
      ? h(MonitorComposer, {
        t,
        targets,
        selectedId: targetId,
        onSelect: onSelectTarget,
        onOpen: openSession,
        mode: composerMode,
        minimized: composerMin,
        position: composerPos,
        onModeChange: (nextMode) => {
          setComposerMode(nextMode);
          if (nextMode === 'dock') setComposerMin(false);
          if (nextMode === 'floating') setComposerPos(null);
        },
        onMinimizedChange: setComposerMin,
        onPositionChange: setComposerPos,
        composerBridge,
        rootRef,
      })
      : null;

    return h('section', {
      ref: rootRef,
      className: 'aurora-mon',
      'data-density': density,
      'data-mode': live ? 'live' : 'overview',
      'data-composer': live ? composerMode : 'none',
      'aria-label': t('monitor.title'),
    },
      h('style', null, MON_STYLES),
      h('header', { className: 'aurora-mon-toolbar' },
        h('div', { className: 'aurora-mon-toolbar-top' },
          brand !== undefined && brand !== null && typeof brand.name === 'string' && brand.name !== ''
            ? h('span', { className: 'aurora-mon-brand', 'aria-hidden': true }, brand.name)
            : null,
          h('h1', { className: 'aurora-mon-title' }, t('monitor.title')),
          h('span', { className: 'aurora-mon-summary' }, t('monitor.summary', { count: rows.length, running: counts.running })),
          h('span', { className: 'aurora-mon-spacer' }),
          h(MonitorClock, { t: t })),
        h('div', { className: 'aurora-mon-toolbar-bottom' },
          h('div', { className: 'aurora-mon-group aurora-mon-seg', role: 'group', 'aria-label': t('monitor.modeAria') }, ['live', 'overview'].map(modeButton)),
          h('div', { className: 'aurora-mon-group', role: 'group', 'aria-label': t('monitor.filterAria') }, MON_FILTERS.map(filterChip)),
          h('div', { className: 'aurora-mon-group aurora-mon-seg', role: 'group', 'aria-label': t('monitor.densityAria') }, MON_DENSITIES.map(densityButton)),
          h('div', { className: 'aurora-mon-group aurora-mon-seg', role: 'group', 'aria-label': t('monitor.columnsAria') }, MON_COLUMNS.map(columnButton)),
          h('span', { className: 'aurora-mon-spacer' }),
          h('span', { className: 'aurora-mon-hint' },
            h('span', { className: 'aurora-mon-hint-dot', 'aria-hidden': true }),
            t(live ? 'monitor.liveHint' : canEmbed ? 'monitor.mirrorHint' : 'monitor.embedUnavailable', live ? { limit: MON_LIVE_LIMIT } : undefined)))),
      h('div', { className: 'aurora-mon-body' }, body),
      composer);
  }

  return {
    MonitorPanel,
    MonitorCellChat,
    MonitorFixedChat,
    zh: {
      'nav.monitor': '监控大屏',
      'monitor.title': '监控大屏',
      'monitor.summary': '{count} 个会话 · {running} 个运行中',
      'monitor.clockAria': '当前时间',
      'monitor.mode.live': '交互',
      'monitor.mode.overview': '概览',
      'monitor.modeAria': '格子模式',
      'monitor.liveHint': '交互模式：最多同时嵌入 {limit} 个会话，可直接输入',
      'monitor.embedUnavailable': '当前环境不支持格内会话，已退回概览',
      'monitor.mirrorHint': '概览模式：只显示状态，切到「交互」查看对话',
      'monitor.filterAria': '筛选会话',
      'monitor.filter.all': '全部',
      'monitor.filter.running': '运行中',
      'monitor.filter.pending': '待处理',
      'monitor.densityAria': '显示密度',
      'monitor.density.comfortable': '舒适',
      'monitor.density.compact': '紧凑',
      'monitor.columnsAria': '列数',
      'monitor.columnsValue': '{count} 列',
      'monitor.gridAria': '会话网格',
      'monitor.open': '在会话中打开 →',
      'monitor.openAria': '在会话中打开「{title}」',
      'monitor.cell.placeholder': '概览模式不展开对话',
      'monitor.cell.loading': '正在打开会话…',
      'monitor.cell.failed': '该会话暂时无法嵌入',
      'monitor.cell.capped': '超出交互上限，用「在会话中打开」继续',
      'monitor.cell.target': '输入目标',
      'monitor.cell.selectHint': '点击该格，把下方输入发到它会话',
      'monitor.dock.aria': '聚合输入',
      'monitor.dock.targetLabel': '发送到',
      'monitor.dock.noTarget': '先选择一个交互格作为输入目标',
      'monitor.dock.placeholder': '输入消息，Enter 发送到「{title}」',
      'monitor.dock.send': '发送',
      'monitor.dock.open': '打开会话',
      'monitor.dock.float': '浮窗',
      'monitor.dock.dock': '停靠',
      'monitor.dock.minimize': '收起',
      'monitor.dock.expand': '展开输入',
      'monitor.float.title': '输入到会话',
      'monitor.dock.attach': '添加附件',
      'monitor.dock.removeAttachment': '移除附件',
      'monitor.dock.attachmentFallback': '附件',
      'monitor.dock.uploading': '上传中…',
      'monitor.dock.uploadFailed': '附件上传失败，请重试',
      'monitor.dock.attachUnavailable': '当前环境不支持附件',
      'monitor.dock.sendFailed': '发送失败，请重试',
      'monitor.dock.note': '支持纯文本、附件与 /斜杠命令；发送到「{title}」。',
      'monitor.status.running': '运行中',
      'monitor.status.approval': '等待审批',
      'monitor.status.planReview': '计划审阅',
      'monitor.status.question': '待回答',
      'monitor.status.done': '刚完成',
      'monitor.status.idle': '空闲',
      'monitor.noWorkspace': '未归属工作区',
      'monitor.empty.title': '大屏还没有会话',
      'monitor.empty.body': '新建一个会话后，它会自动出现在这里，与其它会话并列显示。',
      'monitor.empty.action': '新建会话',
      'monitor.emptyFiltered.title': '当前筛选没有会话',
      'monitor.emptyFiltered.body': '切换筛选条件，或回到全部查看所有正在监控的会话。',
      'monitor.emptyFiltered.action': '显示全部',
    },
    en: {
      'nav.monitor': 'Monitor',
      'monitor.title': 'Monitor',
      'monitor.summary': '{count} sessions · {running} running',
      'monitor.clockAria': 'Current time',
      'monitor.mode.live': 'Interactive',
      'monitor.mode.overview': 'Overview',
      'monitor.modeAria': 'Cell mode',
      'monitor.liveHint': 'Interactive: up to {limit} live cells; type right in the cell',
      'monitor.embedUnavailable': 'Embedded sessions unavailable here — showing overview',
      'monitor.mirrorHint': 'Overview: status only — switch to Interactive for the conversation',
      'monitor.filterAria': 'Filter sessions',
      'monitor.filter.all': 'All',
      'monitor.filter.running': 'Running',
      'monitor.filter.pending': 'Pending',
      'monitor.densityAria': 'Display density',
      'monitor.density.comfortable': 'Comfortable',
      'monitor.density.compact': 'Compact',
      'monitor.columnsAria': 'Columns',
      'monitor.columnsValue': '{count} columns',
      'monitor.gridAria': 'Session grid',
      'monitor.open': 'Open in session →',
      'monitor.openAria': 'Open “{title}” in its session',
      'monitor.cell.placeholder': 'Overview mode keeps the conversation collapsed',
      'monitor.cell.loading': 'Opening session…',
      'monitor.cell.failed': 'This session cannot be embedded right now',
      'monitor.cell.capped': 'Beyond the live limit — use “Open in session”',
      'monitor.cell.target': 'Input target',
      'monitor.cell.selectHint': 'Click this cell to send the dock input to its session',
      'monitor.dock.aria': 'Aggregated composer',
      'monitor.dock.targetLabel': 'Send to',
      'monitor.dock.noTarget': 'Pick an interactive cell as the input target first',
      'monitor.dock.placeholder': 'Type a message, Enter sends to “{title}”',
      'monitor.dock.send': 'Send',
      'monitor.dock.open': 'Open session',
      'monitor.dock.float': 'Float',
      'monitor.dock.dock': 'Dock',
      'monitor.dock.minimize': 'Collapse',
      'monitor.dock.expand': 'Expand composer',
      'monitor.float.title': 'Send to session',
      'monitor.dock.attach': 'Attach files',
      'monitor.dock.removeAttachment': 'Remove attachment',
      'monitor.dock.attachmentFallback': 'Attachment',
      'monitor.dock.uploading': 'Uploading…',
      'monitor.dock.uploadFailed': 'Attachment upload failed; try again',
      'monitor.dock.attachUnavailable': 'Attachments are unavailable in this environment',
      'monitor.dock.sendFailed': 'Send failed; try again',
      'monitor.dock.note': 'Plain text, attachments and /slash commands go to “{title}”.',
      'monitor.status.running': 'Running',
      'monitor.status.approval': 'Awaiting approval',
      'monitor.status.planReview': 'Plan review',
      'monitor.status.question': 'Awaiting answer',
      'monitor.status.done': 'Just finished',
      'monitor.status.idle': 'Idle',
      'monitor.noWorkspace': 'No workspace',
      'monitor.empty.title': 'No sessions on the board yet',
      'monitor.empty.body': 'Create a session and it will show up here, side by side with the others.',
      'monitor.empty.action': 'New session',
      'monitor.emptyFiltered.title': 'No sessions match this filter',
      'monitor.emptyFiltered.body': 'Change the filter, or switch back to All to see every monitored session.',
      'monitor.emptyFiltered.action': 'Show all',
    },
  };
})();

    // ---- Locale dictionaries contributed by the fragments ------------------
    const auroraZh = {};
    const auroraEn = {};
    for (const part of Object.values(PARTS)) {
      if (part === undefined || part === null) continue;
      if (part.zh !== undefined) Object.assign(auroraZh, part.zh);
      if (part.en !== undefined) Object.assign(auroraEn, part.en);
    }
    Object.assign(auroraZh, {
      'hero.monitor': '监控大屏',
      'hero.workbench': '工作台',
    });
    Object.assign(auroraEn, {
      'hero.monitor': 'Monitor',
      'hero.workbench': 'Workbench',
    });

    const brand = PARTS.brand !== undefined && PARTS.brand.brand !== undefined
      ? PARTS.brand.brand
      : { name: 'AURORA', nameZh: '极光', taglineZh: '多会话并行工作台', taglineEn: 'A multi-session workbench' };

    /** Neutral sidebar glyph used when a fragment does not supply one. */
    function AuroraFallbackIcon({ size }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        'aria-hidden': true,
      }, h('rect', { x: 3.5, y: 3.5, width: 7, height: 7, rx: 2 }),
        h('rect', { x: 13.5, y: 3.5, width: 7, height: 7, rx: 2 }),
        h('rect', { x: 3.5, y: 13.5, width: 7, height: 7, rx: 2 }),
        h('rect', { x: 13.5, y: 13.5, width: 7, height: 7, rx: 2 }));
    }

    /**
     * Compact entry buttons shown in the New Session hero row, so the branded
     * first screen also reaches the two Aurora surfaces without a sidebar hunt.
     */
    function AuroraHeroActions({ t, openPanel }) {
      const styles = [
        '.aurora-hero-actions{display:inline-flex;align-items:center;gap:4px}',
        '.aurora-hero-actions button{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1;cursor:pointer;font-family:inherit}',
        '.aurora-hero-actions button:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}',
        '.aurora-hero-actions button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
        '.aurora-hero-actions svg{display:block;flex:none}',
      ].join('');
      const item = (panelId, icon, label) => h('button', {
        type: 'button',
        onClick: () => {
          openPanel(panelId);
        },
        children: [icon, h('span', null, label)],
      });
      return h('div', { className: 'aurora-hero-actions' },
        h('style', null, styles),
        item('monitor', h('svg', {
          width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true,
        }, h('rect', { x: 3, y: 4, width: 18, height: 14, rx: 2.5 }),
          h('path', { d: 'M9 21h6M12 18v3' })),
        t('hero.monitor')),
        item('workbench', h('svg', {
          width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.7, 'aria-hidden': true,
        }, h('rect', { x: 3.5, y: 3.5, width: 7, height: 7, rx: 2 }),
          h('rect', { x: 13.5, y: 3.5, width: 7, height: 7, rx: 2 }),
          h('rect', { x: 3.5, y: 13.5, width: 7, height: 7, rx: 2 }),
          h('rect', { x: 13.5, y: 13.5, width: 7, height: 7, rx: 2 })),
        t('hero.workbench')));
    }

    /** Wrap an action so a Host refusal never turns into an unhandled rejection. */
    function auroraSafeAction(action) {
      return (...args) => {
        try {
          const result = action(...args);
          if (result !== undefined && result !== null && typeof result.catch === 'function') {
            result.catch(() => {});
          }
          return result;
        } catch (_error) {
          return undefined;
        }
      };
    }

    function apply(ctx) {
      // Each contribution is isolated: one failing step must not take the brand,
      // the panels, or the navigation down with it. Failures collect here and
      // surface as one small footer warning instead of a blank plugin.
      const problems = [];
      const attempt = (step, run) => {
        try {
          return run();
        } catch (error) {
          const message = error !== null && error !== undefined && error.message !== undefined ? String(error.message) : String(error);
          problems.push(step + ': ' + message);
          return undefined;
        }
      };

      attempt('locale', () => ctx.effect(
        () => ctx.locale.register(NS, { zh: auroraZh, en: auroraEn }),
        'aurora-workbench: dictionaries',
      ));
      const t = attempt('locale-bind', () => ctx.locale.bind(NS)) || ((key) => key);

      if (PARTS.brand !== undefined && PARTS.brand.palette !== undefined) {
        attempt('theme', () => ctx.effect(
          () => ctx.theme.overrideTokens('aurora-workbench', PARTS.brand.palette),
          'aurora-workbench: theme tokens',
        ));
      }

      const openSession = auroraSafeAction((sessionId) => {
        ctx.uiWorkspace.openSession(sessionId);
      });
      const openPanel = auroraSafeAction((panelId) => {
        ctx.layout.selectPanel(panelId);
      });
      const newSession = auroraSafeAction(() => {
        ctx.uiWorkspace.startSession();
      });
      const openWorkspace = auroraSafeAction((workspaceId) => ctx.uiWorkspace.openWorkspace(workspaceId));

      // Embedded interactive cells retain one SessionReference per grid cell. The
      // reference is owned by the cell component and released on unmount.
      const retainSession = (sessionId) => ctx.sessions.retain(sessionId, { source: 'auroraMonitor' });

      // Attachments for the aggregated composer: reuse the Conversation service's
      // draft pipeline (image drafts + background file uploads) instead of
      // re-implementing uploads. All members are optional and probed at runtime.
      const conversation = typeof ctx.get === 'function' ? ctx.get('conversation') : undefined;
      const composerBridge = (() => {
        const bridge = { canAttach: false, attach: undefined, wait: undefined, release: undefined };
        if (conversation === undefined || conversation === null || typeof conversation.createDrafts !== 'function') return bridge;
        bridge.canAttach = true;
        bridge.attach = (sessionId, files) => conversation.createDrafts(sessionId, files).map((draft) => ({
          id: draft.id,
          kind: draft.kind,
          name: draft.file !== undefined && draft.file !== null && typeof draft.file.name === 'string' ? draft.file.name : '',
        }));
        bridge.wait = (attachments) => new Promise((resolve) => {
          const fileIds = attachments.filter((item) => item.kind === 'file').map((item) => item.id);
          if (fileIds.length === 0) {
            resolve(true);
            return;
          }
          const started = Date.now();
          const tick = () => {
            let pending = false;
            let failed = false;
            try {
              const snapshot = conversation.fileUploads.getSnapshot();
              for (const id of fileIds) {
                const status = snapshot[id] === undefined ? undefined : snapshot[id].status;
                if (status === 'error') failed = true;
                else if (status !== 'ready') pending = true;
              }
            } catch (_error) {
              resolve(false);
              return;
            }
            if (failed) {
              resolve(false);
              return;
            }
            if (!pending) {
              resolve(true);
              return;
            }
            if (Date.now() - started > 60000) {
              resolve(false);
              return;
            }
            setTimeout(tick, 150);
          };
          tick();
        });
        bridge.release = (id) => {
          try {
            conversation.releaseDraftAttachment(id);
          } catch (_error) {
            // Already released or not a draft attachment.
          }
        };
        return bridge;
      })();

      // ---- Brand surfaces: sidebar mark, sidebar name, blank-session hero ----
      // The shipped official brand package owns both sidebar slots at the default
      // priority 0; single slots render the lowest priority, so -1 shadows it.
      const BRAND_PRIORITY = -1;
      if (PARTS.brand !== undefined) {
        attempt('brand-mark', () => ctx.slots.inject('sidebar.brand.mark', () => ctx.slots.register({
          name: 'sidebar.brand.mark',
          priority: BRAND_PRIORITY,
        }, PARTS.brand.AuroraMark)));
        attempt('brand-name', () => ctx.slots.inject('sidebar.brand.name', () => ctx.slots.register({
          name: 'sidebar.brand.name',
          priority: BRAND_PRIORITY,
        }, PARTS.brand.AuroraWordmark)));
        attempt('hero-mark', () => ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
          name: 'conversation.hero.brand.mark',
          priority: BRAND_PRIORITY,
        }, PARTS.brand.AuroraHeroMark)));
      }

      // ---- Blank-session hero quick entries ---------------------------------
      attempt('hero-actions', () => ctx.slots.inject('conversation.hero.options', () => ctx.slots.register({
        name: 'conversation.hero.options',
        id: 'aurora-hero-actions',
        order: 5,
        locale: NS,
        inject: () => ({ openPanel }),
      }, AuroraHeroActions)));

      // ---- Custom main panels: Workbench and Monitor dashboard --------------
      const registerPanel = (id, Component, icon, options) => {
        if (typeof Component !== 'function') {
          problems.push(id + ': component missing');
          return;
        }
        const Icon = typeof icon === 'function' ? icon : AuroraFallbackIcon;
        const extra = options === undefined ? {} : options;
        attempt(id + '-panel', () => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: id,
          locale: NS,
          ...(extra.children === undefined ? {} : { children: extra.children }),
          inject: () => ({
            brand,
            openSession,
            openPanel,
            newSession,
            openWorkspace,
            ...(extra.inject === undefined ? {} : extra.inject),
          }),
        }, Component)));
        attempt(id + '-nav', () => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id,
          order: id === 'workbench' ? 20 : 30,
          locale: NS,
          label: () => t('nav.' + id),
        }, Icon)));
      };

      registerPanel(
        'workbench',
        PARTS.workbench === undefined ? undefined : PARTS.workbench.WorkbenchPanel,
        PARTS.brand === undefined ? undefined : PARTS.brand.IconWorkbench,
      );
      registerPanel(
        'monitor',
        PARTS.monitor === undefined ? undefined : PARTS.monitor.MonitorPanel,
        PARTS.brand === undefined ? undefined : PARTS.brand.IconMonitor,
        {
          // Session-scoped child slot: declaring it gives the panel the
          // SessionProvider + renderSlot pair needed to mount one embedded
          // Conversation occurrence per grid cell.
          children: {
            'aurora.monitor.chat': { kind: 'single', scope: 'session' },
          },
          inject: { retainSession, composerBridge },
        },
      );

      if (PARTS.monitor !== undefined && typeof PARTS.monitor.MonitorCellChat === 'function') {
        attempt('monitor-chat-slot', () => ctx.slots.inject('aurora.monitor.chat', () => ctx.slots.register({
          name: 'aurora.monitor.chat',
        }, PARTS.monitor.MonitorCellChat)));
      }

      // ---- Right-sidebar file open from a custom main panel -----------------
      // DSH opens files in the right sidebar, whose controller only works while
      // the Conversation occupies the main column (`activePanelId === null`).
      // From a custom main panel such as the monitor, every file open throws
      // "sidebarRight: no session surface is mounted". Catch that path: jump back
      // to the owning Session (parsed from the resource address) and replay the
      // open once its surface exists, so file chips keep working from the board.
      attempt('sidebar-right-fallback', () => {
        const sidebarRight = typeof ctx.get === 'function' ? ctx.get('sidebarRight') : undefined;
        if (sidebarRight === undefined || sidebarRight === null) return;
        const original = sidebarRight.openResource;
        if (typeof original !== 'function') return;
        const timers = new Set();
        const panelInfo = ctx.layout === undefined ? undefined : ctx.layout.panelInfo;
        const sessionIdOf = (address) => {
          if (typeof address !== 'string') return undefined;
          const match = /(?:^|\/)session\/([^/?#]+)/.exec(address);
          if (match === null) return undefined;
          try {
            return decodeURIComponent(match[1]);
          } catch (_error) {
            return undefined;
          }
        };
        const schedule = (run, delay) => {
          const id = setTimeout(() => {
            timers.delete(id);
            run();
          }, delay);
          timers.add(id);
        };
        sidebarRight.openResource = function auroraOpenResource(address, options) {
          const activePanelId = panelInfo === undefined || panelInfo === null
            ? null
            : panelInfo.getSnapshot().activePanelId;
          if (activePanelId === null) return original.call(this, address, options);
          const sessionId = sessionIdOf(address);
          if (sessionId === undefined) return original.call(this, address, options);
          const open = () => {
            try {
              original.call(sidebarRight, address, options);
              return true;
            } catch (_error) {
              return false;
            }
          };
          try {
            ctx.uiWorkspace.openSession(sessionId);
          } catch (_error) {
            // Fall through: the retry loop below still waits for the surface.
          }
          let attempts = 0;
          const retry = () => {
            attempts += 1;
            const nowActive = panelInfo === undefined || panelInfo === null
              ? null
              : panelInfo.getSnapshot().activePanelId;
            if (nowActive === null && open()) return;
            if (attempts < 40) schedule(retry, 50);
          };
          schedule(retry, 0);
          return undefined;
        };
        const dispose = ctx.effect(() => () => {
          if (sidebarRight.openResource !== original) sidebarRight.openResource = original;
          for (const id of timers) clearTimeout(id);
          timers.clear();
        }, 'aurora: sidebar-right file fallback');
        return dispose;
      });

      // ---- Diagnostics: a failed step leaves one visible footer note ---------
      // Each failed step gets its own footer entry, with the step encoded in the
      // registration id so a live slot inspection can name the culprit.
      const failedSteps = problems.slice();
      for (let index = 0; index < failedSteps.length; index += 1) {
        const problem = failedSteps[index];
        const step = problem.includes(':') ? problem.slice(0, problem.indexOf(':')) : 'unknown';
        const message = problem.includes(':') ? problem.slice(problem.indexOf(':') + 1).trim() : '';
        const encoded = message.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 110);
        const registrationId = 'aurora-diag-' + step.toLowerCase().replace(/[^a-z0-9]+/g, '-') + (encoded === '' ? '' : '-' + encoded);
        try {
          ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
            name: 'sidebar.footer.action',
            id: registrationId,
            order: 90 + index,
          }, function AuroraDiagnostics() {
            return h('span', {
              title: problem,
              style: {
                color: 'var(--dsw-alias-state-error-primary)',
                fontSize: '11px',
                whiteSpace: 'nowrap',
              },
            }, 'Aurora init failed: ' + step);
          }));
        } catch (_error) {
          // Nothing left to report with.
        }
      }
    }

    return {
      inject: ['slots', 'locale', 'theme', 'uiWorkspace', 'layout', 'sessions'],
      apply,
    };
  },
});
