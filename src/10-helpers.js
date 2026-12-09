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
