// Offline smoke test: evaluate the generated client bundle with a tiny React
// shim, run the plugin's apply() against fake client services, then render every
// registered component with representative props. Catches top-level ReferenceErrors,
// missing exports, and render-time crashes before installing into the real GUI.
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
let definition;
const tree = [];
const fakeDocument = {
  documentElement: { lang: 'zh-CN' },
  querySelector: () => null,
  createElement: () => ({ dataset: {}, style: {}, set textContent(v) {}, get textContent() { return ''; } }),
  head: { appendChild() {} },
};

globalThis.window = { __ModuleLoader__: { load(def) { definition = def; } } };
globalThis.document = fakeDocument;

const React = {
  Component: class Component {
    constructor(props) {
      this.props = props;
    }

    setState() {}
  },
  createElement(type, props, ...children) {
    const element = { type, props: props ?? {}, children };
    tree.push(element);
    return element;
  },
  useState(init) {
    const value = typeof init === 'function' ? init() : init;
    return [value, () => {}];
  },
  useEffect() {},
  useMemo(fn) { return fn(); },
  useRef(value) { return { current: value }; },
  useCallback(fn) { return fn; },
};

(0, eval)(source);

if (definition === undefined) throw new Error('client bundle never called window.__ModuleLoader__.load');
const mod = definition.factory((id) => {
  if (id === 'react') return React;
  throw new Error('unexpected external module: ' + id);
});

if (typeof mod.apply !== 'function') throw new Error('client module does not export apply()');
if (!Array.isArray(mod.inject)) throw new Error('client module does not export inject[]');

// ---- Fake client services -------------------------------------------------
const registrations = [];
const injections = [];
const localeDicts = [];
const themeLayers = [];
const ctx = {
  effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {}; },
  on() {},
  get() { return undefined; },
  slots: {
    inject(key, callback) {
      injections.push(key);
      const effect = callback();
      return typeof effect === 'function' ? effect : () => {};
    },
    register(options, Component) {
      registrations.push({ options, Component });
      return () => {};
    },
  },
  locale: {
    register(ns, dicts) { localeDicts.push({ ns, dicts }); return () => {}; },
    bind(ns) { return (key) => key; },
    getLocale() { return { active: 'zh' }; },
    getSnapshot() { return { active: 'zh' }; },
  },
  theme: {
    overrideTokens(source, tokens) { themeLayers.push({ source, tokens }); return () => {}; },
  },
  uiWorkspace: { openSession() {}, startSession() {}, openWorkspace: async () => {} },
  layout: { selectPanel() {} },
  sessions: {
    retain() {
      return { release() {} };
    },
  },
};

mod.apply(ctx);

const failures = [];
const checks = [];

// ---- Assertions -----------------------------------------------------------
checks.push(['inject services', mod.inject.join(',')]);
checks.push(['locale namespaces', localeDicts.map((entry) => entry.ns).join(',')]);
checks.push(['theme token layers', themeLayers.map((entry) => Object.keys(entry.tokens).join('+')).join(',')]);
checks.push(['slot registrations', registrations.map((entry) => `${entry.options.name}:${entry.options.key ?? entry.options.id ?? '-'}`).join(' ')]);

if (localeDicts.length === 0) failures.push('no locale dictionaries registered');
else {
  const { dicts } = localeDicts[0];
  const zhKeys = Object.keys(dicts.zh ?? {}).sort();
  const enKeys = Object.keys(dicts.en ?? {}).sort();
  if (zhKeys.length === 0) failures.push('empty zh dictionary');
  if (zhKeys.join('|') !== enKeys.join('|')) {
    failures.push(`locale key mismatch zh=${zhKeys.length} en=${enKeys.length}`);
  }
  checks.push(['locale keys', `${zhKeys.length} zh / ${enKeys.length} en`]);
}

for (const layer of themeLayers) {
  for (const [token, value] of Object.entries(layer.tokens)) {
    if (!token.startsWith('--dsw-')) failures.push(`theme token outside --dsw-*: ${token}`);
    if (typeof value.light !== 'string' || typeof value.dark !== 'string') {
      failures.push(`theme token ${token} is not a {light,dark} pair`);
    }
  }
}

// ---- Render every registered component ------------------------------------
const sessions = {
  phase: 'ready',
  ids: ['s1', 's2', 's3'],
  byId: {
    s1: { id: 's1', title: '会话一', blank: false, cwd: 'C:/work/a', running: true, updatedAt: Date.now() - 60_000, retainedBy: {} },
    s2: { id: 's2', title: '会话二', blank: false, cwd: 'C:/work/b', running: false, updatedAt: Date.now() - 3_600_000, retainedBy: {} },
    s3: { id: 's3', title: '', blank: true, running: false, updatedAt: Date.now(), retainedBy: {} },
  },
  projectionsBySession: {},
};
const statuses = new Map([
  ['s1', { running: true }],
  ['s2', { pendingInteraction: { kind: 'approval' } }],
]);
const workspaces = {
  phase: 'ready',
  state: 'ready',
  items: [
    { workspaceId: 'w1', path: 'C:/work/a', title: '工作区 A', sessionIds: ['s1', 's2'], createdAt: new Date().toISOString() },
    { workspaceId: 'w2', path: 'C:/work/b', title: '工作区 B', sessionIds: [], createdAt: new Date().toISOString() },
  ],
  archivedSessionIds: [],
  pinnedSessionIds: [],
};

function selectorHook(snapshot) {
  return (selector) => (typeof selector === 'function' ? selector(snapshot) : snapshot);
}

function renderComponent(entry) {
  const standard = {
    useSessions: selectorHook(sessions),
    useSessionStatus: selectorHook(statuses),
    useWorkspaces: selectorHook(workspaces),
    usePanelInfo: selectorHook({ activePanelId: entry.options.key ?? entry.options.id ?? null }),
    useSessionRetainInfo: () => undefined,
    useRemoteAccess: () => true,
    useResource: () => undefined,
    useSessionAccess: () => true,
    useWorkspaceAccess: () => true,
  };
  const t = (key) => key;
  const injected = {
    t,
    brand: { name: 'AURORA', nameZh: '极光', taglineZh: 'x', taglineEn: 'x' },
    openSession() {},
    openPanel() {},
    newSession() {},
    openWorkspace() {},
    retainSession() { return { release() {} }; },
    // Embedded-conversation seams: the real kit supplies these when the owning
    // entry declares a session-scoped child; here they only need to render.
    SessionProvider: (props) => React.createElement('div', null, props.children ?? null),
    renderSlot: () => React.createElement('div', { 'data-slot': 'stub' }),
    renderFactorySlot: () => React.createElement('div', { 'data-factory': 'stub' }),
    size: 18,
    active: true,
    className: '',
  };
  try {
    const element = entry.Component({ ...standard, ...injected });
    if (element === undefined || element === null) failures.push(`${entry.options.name}: rendered null`);
  } catch (error) {
    failures.push(`${entry.options.name}: ${error.stack ?? error}`);
  }
}

for (const entry of registrations) {
  const before = tree.length;
  renderComponent(entry);
  const name = entry.options.name + ':' + (entry.options.key ?? entry.options.id ?? '-');
  if (tree.length - before === 0) failures.push(`${name}: rendered no elements`);
  checks.push(['render ' + name, String(tree.length - before) + ' elements']);
}

for (const [label, value] of checks) console.log(`- ${label}: ${value}`);
if (tree.length === 0) failures.push('no elements created during render');

if (failures.length > 0) {
  console.error('\nSMOKE FAILED');
  for (const failure of failures) console.error('  * ' + failure);
  process.exit(1);
}
console.log('\nSMOKE OK: ' + registrations.length + ' registrations, ' + tree.length + ' elements created');
