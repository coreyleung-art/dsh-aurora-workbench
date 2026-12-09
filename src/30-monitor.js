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
