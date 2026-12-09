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
