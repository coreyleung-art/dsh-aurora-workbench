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
