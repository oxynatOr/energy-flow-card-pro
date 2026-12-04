import { sizeCss } from '../helpers/cardSize';
import { entityStateText, modeBadge } from '../helpers/entityState';
import type { Point } from '../layout/AutoLayout';
import { ConfigError, ResolvedConfig, normalizeConfig } from '../config/CardConfig';
import { demoReadings } from '../demo/DemoEngine';
import { computeDiagnostics, highestSeverity, visibleDiagnosticSeverity, type DiagnosticItem, type DiagnosticReport } from '../helpers/diagnosticsHelper';
import {
  NodeReading,
  computeFlows,
  applyBackupReadings,
  computeHomeReading,
  readNode,
} from '../helpers/flowHelper';
import { HistoryPoint, bucketize, fetchSeriesBatch } from '../helpers/historyHelper';
import { nearestHistoryPoint, replayRange } from '../helpers/replayHelper';
import { advanceReplay, areaShape, clampToRange, detectEvents, historyBuckets, PLAY_SPEEDS, SERIES_SHORTCUTS, sumSeries, type BarEvent } from '../helpers/historyBar';
import { buildMobileFocusGraph, countFocusableDescendants, isExpandable } from '../helpers/mobileFocusHelper';
import { documentLanguage, hassLanguage, t } from '../helpers/i18n';
import { deriveL1History, deriveL1Power } from '../helpers/phaseHelper';
import { currentGridRate, fetchTodayGridFinancials, formatCurrency, formatPrice, readPrices } from '../helpers/pricingHelper';
import { cheapestWindow, forecastWindow, parsePriceForecast } from '../helpers/priceForecastHelper';
import { demoEnergyStats, fetchEnergyStats, type EnergyStats, type EnergyStatsPeriod } from '../helpers/energyStatsHelper';
import { applyGroupReadings, buildDisplayGraph, expandGroup } from '../helpers/groupHelper';
import { formatNumber, formatPower, parsePower } from '../helpers/stateHelper';
import { HOME_RADIUS, NODE_RADIUS, computeLayout } from '../layout/AutoLayout';
import type { Connection } from '../models/Connection';
import { EnergyNode, advancedFieldsFor, fieldLabelKey } from '../models/Node';
import { ConnectionElement, FlowContext, createConnectionElement, nearestRowGaps, stackConnections } from '../renderer/ConnectionRenderer';
import { NodeElement, NodeView, createNodeElement, describeNode, displayNameOf, formatDuration } from '../renderer/NodeRenderer';
import { drawSankey, layoutSankey } from '../renderer/SankeyRenderer';
import { HistoryState, Popup, PopupModel, PopupRow, type PriceForecastModel } from '../renderer/PopupRenderer';
import { html, setText, svg } from '../renderer/dom';
import type { Hass } from '../types/hass';
import { EntityStatus } from '../types/EntityStatus';
import { styles } from './styles';

const HISTORY_TTL_MS = 5 * 60_000;
const HISTORY_PRELOAD_DELAY_MS = 0;
const HISTORY_SESSION_PREFIX = 'efc-history-v2:';
/** In demo-modus begint de tijd op 300 s, zodat er al "geschiedenis" bestaat voor de grafiek. */
const DEMO_OFFSET_S = 300;

interface Computed {
  readings: Map<string, NodeReading>;
  flows: Map<string, number | null>;
  diagnostics: DiagnosticReport;
}

export class EnergyFlowCard extends HTMLElement {
  private config?: ResolvedConfig;
  private rawConfig?: unknown;
  private _hass?: Hass;
  private nodeEls = new Map<string, NodeElement>();
  private displayNodes: EnergyNode[] = [];
  private displayConnections: Connection[] = [];
  private groupNodes = new Map<string, EnergyNode>();
  private connEls: { conn: Connection; el: ConnectionElement }[] = [];
  private popup = new Popup(() => this.closePopup());
  private openNodeId?: string;
  private computed?: Computed;
  private history = new Map<string, { state: HistoryState; fetchedAt: number }>();
  private phaseHistory = new Map<string, HistoryState>();
  private phaseGraphEnabled = new Set<string>();
  private historyBundleInFlight?: Promise<void>;
  private historyBundleFetchedAt = 0;
  private preloadTimer?: number;
  private todayGridBalance?: { value: number | null; fetchedAt: number };
  private todayGridBalanceInFlight?: Promise<void>;
  private energyStatsPeriod: EnergyStatsPeriod = 'today';
  private energyStats = new Map<EnergyStatsPeriod, { value: EnergyStats | null; fetchedAt: number }>();
  private energyStatsInFlight = new Map<EnergyStatsPeriod, Promise<void>>();
  private timer?: number;
  private updateFrame?: number;
  private replayActive = false;
  private replayTimestamp?: number;
  private replayControls?: HTMLElement;
  /** Series chosen with the chip on the bar; undefined = the one from the configuration. */
  private barSeries?: string;
  private playSeconds?: number;
  private playTimer?: number;
  private playLast = 0;
  private pickerOpen = false;
  private barKey = '';
  private sunKeyBuilt = 'none';
  private sunRebuiltAt = 0;
  private sunRebuildPending = false;
  private sankey?: { root: SVGSVGElement; key: string; width: number; height: number; hover: boolean };
  /** State of charge history of the batteries, for the "battery full / empty" events. */
  private socHistory = new Map<string, HistoryPoint[]>();
  private demoStart = 0;
  private reducedMotion = false;
  private compactMobile = false;
  private mobileFocusId?: string;
  private resizeObserver?: ResizeObserver;
  private motionQuery?: MediaQueryList;
  private readonly onMotionChange = (ev: MediaQueryListEvent): void => {
    this.reducedMotion = ev.matches;
    this.update();
  };

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  // ----- Home Assistant-contract -----------------------------------------------------------

  /** Wordt door Home Assistant aangeroepen bij elke wijziging van de YAML. Gooit een ConfigError bij fouten. */
  setConfig(raw: unknown): void {
    this.config = normalizeConfig(raw, this.language ?? documentLanguage()); // throws on invalid config; HA then shows an error card
    this.rawConfig = raw;
    this.closePopup();
    this.history.clear();
    this.phaseHistory.clear();
    this.phaseGraphEnabled.clear();
    this.historyBundleInFlight = undefined;
    this.historyBundleFetchedAt = 0;
    this.cancelHistoryPreload();
    this.todayGridBalance = undefined;
    this.todayGridBalanceInFlight = undefined;
    this.energyStatsPeriod = 'today';
    this.energyStats.clear();
    this.energyStatsInFlight.clear();
    this.stopPlay();
    this.replayActive = false;
    this.replayTimestamp = undefined;
    this.replayControls = undefined;
    this.barSeries = undefined;
    this.playSeconds = undefined;
    this.pickerOpen = false;
    this.barKey = '';
    this.socHistory.clear();
    this.mobileFocusId = undefined;
    this.buildStructure();
    this.syncTimer();
    this.update();
  }

  set hass(hass: Hass) {
    const previousLanguage = this.language;
    this._hass = hass;
    // setConfig runs before hass, so fixed texts have to be rebuilt when the language changes.
    if (this.config && this.language !== previousLanguage) {
      if (this.config.demo) {
        this.setConfig(this.rawConfig); // the demo node names are translated too
      } else {
        this.closePopup();
        this.buildStructure();
        this.update();
      }
    }
    if (!this.config?.demo) {
      this.scheduleUpdate();
      this.scheduleHistoryPreload();
      void this.ensureTodayGridBalance();
      if (this.openNodeId === 'home') void this.ensureEnergyStats(this.energyStatsPeriod);
      if (this.config?.nodes.some((n) => n.type === 'gas')) void this.ensureEnergyStats('today');
    }
  }

  get hass(): Hass | undefined {
    return this._hass;
  }

  getCardSize(): number {
    return 5;
  }

  getGridOptions(): Record<string, number> {
    return { columns: 12, rows: 6, min_columns: 6, min_rows: 4 };
  }

  static getStubConfig(): Record<string, unknown> {
    return { demo: true };
  }

  static getConfigElement(): HTMLElement {
    return document.createElement('energy-flow-card-pro-editor');
  }

  connectedCallback(): void {
    this.motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (this.motionQuery) {
      this.reducedMotion = this.motionQuery.matches;
      this.motionQuery.addEventListener('change', this.onMotionChange);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width ?? 0;
        if (width <= 0) return;
        const compact = width < 700;
        if (compact === this.compactMobile) return;
        this.compactMobile = compact;
        if (!compact && !this.config?.focusHierarchy) this.mobileFocusId = undefined;
        this.closePopup();
        this.buildStructure();
        this.update();
      });
      this.resizeObserver.observe(this);
    } else {
      this.compactMobile = globalThis.innerWidth < 700;
    }
    this.syncTimer();
    if (this.config) {
      this.update();
      if (this.config.demo) this.loadDemoHistoryBundle();
      else this.scheduleHistoryPreload();
      void this.ensureTodayGridBalance();
    }
  }

  disconnectedCallback(): void {
    this.stopPlay();
    this.motionQuery?.removeEventListener('change', this.onMotionChange);
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.cancelHistoryPreload();
    if (this.updateFrame !== undefined) {
      window.cancelAnimationFrame(this.updateFrame);
      this.updateFrame = undefined;
    }
    this.stopTimer();
  }

  // ----- Opbouw -----------------------------------------------------------------------------

  private get language(): string | undefined {
    return hassLanguage(this._hass);
  }

  private buildStructure(): void {
    const cfg = this.config;
    const root = this.shadowRoot!;
    this.nodeEls.clear();
    this.connEls = [];
    this.sankey = undefined;
    const display = cfg ? buildDisplayGraph(cfg) : undefined;
    this.displayNodes = display?.nodes ?? [];
    this.displayConnections = display?.connections ?? [];
    this.groupNodes = display?.groupNodes ?? new Map();
    // An opened group needs its members, which the grouped graph leaves out.
    const openGroup = cfg && this.focusing(cfg) && this.mobileFocusId ? this.groupNodes.get(this.mobileFocusId) : undefined;
    if (cfg && display && openGroup) {
      const open = expandGroup(display, openGroup, cfg.nodes);
      this.displayNodes = open.nodes;
      this.displayConnections = open.connections;
    }

    const card = html('ha-card', { class: customElements.get('ha-card') ? '' : 'fallback' });
    if (cfg) {
      const colorVars: Record<string, string | undefined> = {
        '--efc-solar': cfg.colors.solar,
        '--efc-grid': cfg.colors.grid,
        '--efc-battery': cfg.colors.battery,
        '--efc-home': cfg.colors.home,
        '--efc-consumer': cfg.colors.consumer,
        '--efc-ev': cfg.colors.ev,
        '--efc-backup': cfg.colors.backup,
        '--efc-generator': cfg.colors.generator,
        '--efc-producer': cfg.colors.producer,
        '--efc-gas': cfg.colors.gas,
      };
      for (const [name, value] of Object.entries(colorVars)) if (value) card.style.setProperty(name, value);
    }
    const header = cfg ? this.buildHeader(cfg) : undefined;
    if (header) card.append(header);

    const stage = html('div', { class: 'stage' });
    card.append(stage);

    if (!cfg || cfg.nodes.length <= 1) {
      stage.append(
        html('div', { class: 'empty' }, html('strong', {}, t('empty_title', this.language)), html('span', {}, t('empty_hint', this.language))),
      );
    } else {
      if (cfg.demo) stage.append(html('div', { class: 'badge' }, t('demo_badge', this.language)));
      stage.append(this.buildFlowSvg(cfg));
      if (cfg.showHistoryBar) {
        const replay = this.buildReplayControls();
        this.replayControls = replay;
        card.append(replay);
      } else {
        this.replayControls = undefined;
      }
    }

    card.append(this.popup.el);
    root.replaceChildren(html('style', {}, `${styles}\n${sizeCss(cfg?.width, cfg?.height, cfg?.autoSize)}`), card);
  }

  /** Whether only one level of the hierarchy is shown: always on narrow cards, optionally on wide ones. */
  private focusing(cfg: ResolvedConfig): boolean {
    return this.compactMobile || cfg.focusHierarchy;
  }

  /** One row for the title (or the path inside a branch) and the prices; omitted when there is nothing to show. */
  private buildHeader(cfg: ResolvedConfig): HTMLElement | undefined {
    const hasGraph = cfg.nodes.length > 1;
    const nav = hasGraph && this.focusing(cfg) ? this.buildMobileFocusNav(cfg) : undefined;
    const price = hasGraph && cfg.pricing.mode !== 'none' && (cfg.showImportPrice || cfg.showExportPrice) ? this.buildPriceBadge(cfg) : undefined;
    const title = nav ?? (cfg.title ? html('span', { class: 'heading' }, cfg.title) : undefined);
    if (!title && !price) return undefined;
    const row = html('div', { class: 'header-row' });
    if (title) row.append(title);
    if (price) row.append(price);
    return html('div', { class: 'header' }, row);
  }

  private buildPriceBadge(cfg: ResolvedConfig): HTMLElement {
    const prices = readPrices(cfg.pricing, cfg.demo ? undefined : this._hass);
    const currency = cfg.pricing.currency;
    const importText = prices.importPrice === null ? '?' : formatCurrency(prices.importPrice, currency, this.language, 2);
    const exportText = prices.exportPrice === null ? '?' : formatCurrency(prices.exportPrice, currency, this.language, 2);
    const el = html('div', { class: 'price-panel', 'aria-label': t('energy_prices', this.language) });
    if (cfg.showImportPrice) {
      el.append(html('div', { class: 'price-item price-import' },
        html('span', { class: 'price-label' }, t('price_card_import', this.language)),
        html('span', { class: 'price-value', 'data-price-import': '' }, `${importText}/kWh`),
      ));
    }
    if (cfg.showImportPrice && cfg.showExportPrice) el.append(html('div', { class: 'price-divider', 'aria-hidden': 'true' }));
    if (cfg.showExportPrice) {
      el.append(html('div', { class: 'price-item price-export' },
        html('span', { class: 'price-label' }, t('price_card_export', this.language)),
        html('span', { class: 'price-value', 'data-price-export': '' }, `${exportText}/kWh`),
      ));
    }
    return el;
  }

  /** Sankey views (B and C): ribbons instead of nodes and lines; drawn again whenever the flows change. */
  private buildSankeySvg(cfg: ResolvedConfig): SVGSVGElement {
    const nodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const leaves = nodes.filter((n) => n.role === 'consumer').length;
    const width = this.compactMobile ? 360 : 680;
    const height = Math.min(560, Math.max(260, 28 * leaves + 80));
    const root = svg('svg', { class: 'flow sankey', viewBox: `0 0 ${width} ${height}`, role: 'group' });
    const sk = { root, key: '', width, height, hover: false };
    this.sankey = sk;
    // Redrawing while the pointer rests on a ribbon makes it flicker: wait until the pointer has left.
    root.addEventListener('pointerenter', () => { sk.hover = true; });
    root.addEventListener('pointerleave', () => { sk.hover = false; this.updateSankey(); });
    return root;
  }

  private updateSankey(): void {
    const cfg = this.config;
    const sk = this.sankey;
    const computed = this.computed;
    if (!cfg || !sk || !computed || sk.hover) return;
    const nodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const connections = this.displayConnections.length ? this.displayConnections : cfg.connections;
    const home = nodes.find((n) => n.role === 'home');
    if (!home) return;
    const lang = this.language;
    const edges = connections.flatMap((conn) => {
      const v = computed.flows.get(conn.id);
      if (!v) return [];
      return v > 0 ? [{ from: conn.from, to: conn.to, value: v }] : [{ from: conn.to, to: conn.from, value: -v }];
    });
    const key = `${this.language}|${edges.map((e) => `${e.from}>${e.to}:${Math.round(e.value / 5)}`).join(',')}`;
    if (key === sk.key) return;
    sk.key = key;
    const layout = layoutSankey(
      nodes.map((n) => ({ id: n.id, name: displayNameOf(n, lang), type: n.type })),
      edges,
      { homeId: home.id, width: sk.width, height: sk.height, labelWidth: this.compactMobile ? 96 : 130, leftLabel: this.compactMobile ? 74 : 96, otherLabel: t('sankey_other', lang) },
    );
    drawSankey(sk.root, layout, {
      formatValue: (watts) => formatPower(watts, cfg.powerFormat, lang),
      onOpen: (id) => this.openPopup(id),
    });
  }

  /** The arc of the sun layout: centered over the producers, ends 78 below their row. */
  private sunGeometry(positions: Map<string, Point>, nodes: readonly EnergyNode[], width: number): { cx: number; cy: number; half: number; y0: number } | undefined {
    const producers = nodes.filter((n) => n.role === 'source').map((n) => positions.get(n.id)).filter((p): p is Point => !!p);
    if (!producers.length) return undefined;
    const cx = producers.reduce((sum, p) => sum + p.x, 0) / producers.length;
    const cy = Math.min(...producers.map((p) => p.y));
    return { cx, cy, half: Math.min(230, cx - 16, width - cx - 16), y0: cy + 78 };
  }

  /** A point on the arc, t = 0 at sunrise and 1 at sunset (a quadratic curve like the drawn path). */
  private arcPoint(g: { cx: number; cy: number; half: number; y0: number }, t: number): Point {
    const x0 = g.cx - g.half;
    const x2 = g.cx + g.half;
    const cy = g.cy - 96;
    const u = 1 - t;
    return { x: u * u * x0 + 2 * u * t * g.cx + t * t * x2, y: u * u * g.y0 + 2 * u * t * cy + t * t * g.y0 };
  }

  /** Where the sun is: above the horizon at fraction t of the day (from sunrise to sunset), or below it. Undefined without sun.sun. */
  private sunState(): { up: boolean; t: number } | undefined {
    const sun = this._hass?.states['sun.sun'];
    if (!sun) return undefined;
    if (sun.state !== 'above_horizon') return { up: false, t: 0.5 };
    const rise = Date.parse(String(sun.attributes.next_rising)) - 86_400_000;
    const set = Date.parse(String(sun.attributes.next_setting));
    let t = Number.isFinite(rise) && Number.isFinite(set) && set > rise ? (Date.now() - rise) / (set - rise) : NaN;
    if (!Number.isFinite(t)) {
      const azimuth = Number(sun.attributes.azimuth);
      t = Number.isFinite(azimuth) ? (azimuth - 90) / 180 : 0.5;
    }
    return { up: true, t: Math.min(0.98, Math.max(0.02, t)) };
  }

  private sunKey(sun: { up: boolean; t: number } | undefined): string {
    return !sun ? 'none' : sun.up ? String(Math.round(sun.t * 60)) : 'night';
  }

  /** The sun moves about every ten minutes; the structure is built again then (not while a popup is open). */
  private checkSun(): void {
    if (this.config?.layout.mode !== 'arc' || this.sunRebuildPending) return;
    if (this.sunKey(this.sunState()) === this.sunKeyBuilt || this.popup.isOpen || performance.now() - this.sunRebuiltAt < 30_000) return;
    this.sunRebuildPending = true;
    window.requestAnimationFrame(() => {
      this.sunRebuildPending = false;
      this.sunRebuiltAt = performance.now();
      this.buildStructure();
      this.update();
    });
  }

  /** Decoration for the sun arc layout: a dashed arc over the producers, with sunrise and sunset when HA knows them. */
  private buildSunArc(geo: { cx: number; cy: number; half: number; y0: number }): SVGGElement {
    const { cx, cy, half, y0 } = geo;
    const g = svg('g', { class: 'sun-arc-layer', 'aria-hidden': 'true' });
    g.append(svg('path', { class: 'sun-arc', d: `M${cx - half} ${y0} Q${cx} ${cy - 96} ${cx + half} ${y0}` }));
    const sun = this._hass?.states['sun.sun']?.attributes;
    const time = (value: unknown) => {
      const d = typeof value === 'string' ? new Date(value) : undefined;
      return d && Number.isFinite(d.getTime()) ? d.toLocaleTimeString(this.language || undefined, { hour: '2-digit', minute: '2-digit' }) : undefined;
    };
    const rise = time(sun?.next_rising);
    const set = time(sun?.next_setting);
    if (rise) { const el = svg('text', { class: 'sun-time', x: String(cx - half), y: String(y0 + 18), 'text-anchor': 'middle' }); el.textContent = rise; g.append(el); }
    if (set) { const el = svg('text', { class: 'sun-time', x: String(cx + half), y: String(y0 + 18), 'text-anchor': 'middle' }); el.textContent = set; g.append(el); }
    return g;
  }

  /** A small moon next to a node, for the night. */
  private buildMoon(at: Point): SVGGElement {
    const g = svg('g', { class: 'moon', transform: `translate(${at.x + 30} ${at.y - 30})`, 'aria-hidden': 'true' });
    g.append(svg('circle', { class: 'moon-bg', r: '12' }), svg('circle', { class: 'moon-disc', r: '7', cx: '-1', cy: '0' }), svg('circle', { class: 'moon-cut', r: '6', cx: '2', cy: '-2' }));
    return g;
  }

  private buildFlowSvg(cfg: ResolvedConfig): SVGSVGElement {
    if (cfg.layout.mode === 'sankey') return this.buildSankeySvg(cfg);
    const allNodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const allConnections = this.displayConnections.length ? this.displayConnections : cfg.connections;
    const focused = this.focusing(cfg) ? buildMobileFocusGraph(allNodes, allConnections, this.mobileFocusId) : undefined;
    const nodes = focused?.nodes ?? allNodes;
    const connections = focused?.connections ?? allConnections;
    const focusId = focused?.focusId;
    const layoutNodes = focusId && focusId !== focused?.homeId
      ? nodes.map((n) => n.id === focusId ? { ...n, role: 'home' as const } : n)
      : nodes;
    const layout = computeLayout(layoutNodes, cfg.layout, connections);
    const straight = layout.mode !== 'circle';
    const byId = new Map(layoutNodes.map((n) => [n.id, n]));
    const homeNode = layoutNodes.find((n) => n.role === 'home');
    const homeY = (homeNode && layout.positions.get(homeNode.id)?.y) ?? layout.height / 2;
    const radiusOf = (n: EnergyNode) => (n.role === 'home' ? HOME_RADIUS : NODE_RADIUS);

    const root = svg('svg', { class: `flow layout-${layout.mode}`, viewBox: `0 0 ${layout.width} ${layout.height}`, role: 'group' });
    const connLayer = svg('g', { class: 'connections' });
    const nodeLayer = svg('g', { class: 'nodes' });
    let moon: SVGGElement | undefined;
    if (cfg.layout.mode === 'arc') {
      const geo = this.sunGeometry(layout.positions, layoutNodes, layout.width);
      const sun = this.sunState();
      this.sunKeyBuilt = this.sunKey(sun);
      if (geo) {
        root.append(this.buildSunArc(geo));
        const solar = layoutNodes.filter((n) => n.type === 'solar');
        if (sun?.up) {
          // Daytime: the producers travel along the arc with the sun (several of them side by side).
          solar.forEach((n, i) => layout.positions.set(n.id, this.arcPoint(geo, Math.min(0.98, Math.max(0.02, sun.t + (i - (solar.length - 1) / 2) * 0.08)))));
        } else if (sun && solar.length) {
          const first = layout.positions.get(solar[0]!.id);
          if (first) moon = this.buildMoon(first);
        }
      }
    }
    root.append(connLayer, nodeLayer);

    // The endpoint with the most connections is the hub; arrows go next to the other one.
    const degree = new Map<string, number>();
    for (const conn of connections) {
      for (const id of [conn.from, conn.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
    }
    const links: [Point, Point][] = [];
    for (const conn of connections) {
      const a = layout.positions.get(conn.from);
      const b = layout.positions.get(conn.to);
      if (a && b) links.push([a, b]);
    }
    const rowGaps = nearestRowGaps(links);

    for (const conn of connections) {
      const from = byId.get(conn.from);
      const to = byId.get(conn.to);
      const a = from && layout.positions.get(from.id);
      const b = to && layout.positions.get(to.id);
      if (!from || !to || !a || !b) continue;

      const curved = !straight && from.role !== 'home' && to.role !== 'home';
      const el = createConnectionElement(
        conn,
        { center: a, radius: radiusOf(from) },
        { center: b, radius: radiusOf(to) },
        curved,
        conn.color,
        straight,
        degree.get(from.id)! <= degree.get(to.id)! ? 'a' : 'b',
        rowGaps.get(a.y < b.y ? a : b),
      );
      if (!el) continue;
      if (!conn.color) {
        // Standaardkleur: die van het apparaat aan de andere kant van Home (bij Home-verbindingen), anders de bron.
        const colorSource = to.role === 'home' ? from : from.role === 'home' ? to : from;
        el.el.classList.add(`type-${colorSource.type}`);
      }
      this.connEls.push({ conn, el });
      connLayer.append(el.el);
    }

    for (const layoutNode of layoutNodes) {
      const originalNode = nodes.find((n) => n.id === layoutNode.id) ?? layoutNode;
      const pos = layout.positions.get(layoutNode.id);
      if (!pos) continue;
      const onOpen = () => {
        if (this.focusing(cfg) && layoutNode.id !== focusId && isExpandable(layoutNode.id, allNodes, allConnections)) {
          this.mobileFocusId = layoutNode.id;
          this.closePopup();
          this.buildStructure();
          this.update();
          return;
        }
        this.openPopup(layoutNode.id);
      };
      const nodeEl = createNodeElement(layoutNode, pos, radiusOf(layoutNode), onOpen, labelPositionFor(layoutNode, pos.y, homeY, straight));
      this.nodeEls.set(originalNode.id, nodeEl);
      nodeLayer.append(nodeEl.el);
    }
    if (moon) root.append(moon);
    return root;
  }


  private buildMobileFocusNav(cfg: ResolvedConfig): HTMLElement | undefined {
    const allNodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const allConnections = this.displayConnections.length ? this.displayConnections : cfg.connections;
    const graph = buildMobileFocusGraph(allNodes, allConnections, this.mobileFocusId);
    if (!graph.focusId || graph.focusId === graph.homeId) return undefined;
    const focus = allNodes.find((n) => n.id === graph.focusId);
    const parent = graph.parentId ? allNodes.find((n) => n.id === graph.parentId) : undefined;
    const home = allNodes.find((n) => n.id === graph.homeId);
    const root = cfg.title || (home?.name ?? t('home', this.language));
    const back = html('button', { class: 'mobile-focus-back', type: 'button', 'aria-label': t('mobile_focus_back', this.language) }, '‹');
    back.addEventListener('click', () => {
      this.mobileFocusId = parent && parent.id !== graph.homeId ? parent.id : undefined;
      this.closePopup();
      this.buildStructure();
      this.update();
    });
    return html(
      'div',
      { class: 'mobile-focus-nav' },
      back,
      html('span', { class: 'mobile-focus-root' }, root),
      html('span', { class: 'mobile-focus-sep', 'aria-hidden': 'true' }, '›'),
      html('span', { class: 'heading mobile-focus-path' }, focus?.name ?? graph.focusId),
    );
  }

  // ----- History bar: area, events, playback and a date and time picker ------------------------------

  private buildReplayControls(): HTMLElement {
    const lang = this.language;
    const button = (name: string, icon: string, label: string) =>
      html('button', { class: 'rp-btn', type: 'button', 'data-rp': name, 'aria-label': label, title: label }, html('ha-icon', { icon }));
    const play = button('play', 'mdi:play', t('replay_play', lang));
    const back = button('back', 'mdi:chevron-left', t('replay_back', lang));
    const forward = button('forward', 'mdi:chevron-right', t('replay_forward', lang));
    const calendar = button('calendar', 'mdi:calendar-clock', t('replay_pick', lang));
    const time = html('span', { class: 'rp-time', 'data-rp': 'time' });
    const speed = html('button', { class: 'rp-chip', type: 'button', 'data-rp': 'speed', title: t('replay_speed', lang) });
    const live = html('button', { class: 'rp-live', type: 'button', 'data-rp': 'live' }, t('replay_live', lang));
    const style = this.config?.historyBar.style ?? 'full';
    const inline = style !== 'full';
    const top = html('div', { class: 'rp-top' });

    const series = html('select', { class: 'rp-series', 'data-rp': 'series', 'aria-label': t('replay_series', lang) });
    const area = svg('svg', { class: 'rp-area', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const dots = html('div', { class: 'rp-dots' });
    const cursor = html('div', { class: 'rp-cursor', 'data-rp': 'cursor' });
    const empty = html('span', { class: 'rp-empty', 'data-rp': 'empty' });
    const slider = html('input', {
      class: 'rp-slider', type: 'range', min: '0', max: '1000', value: '1000', step: '1', disabled: '', 'data-replay-slider': '',
      'aria-label': t('replay_title', lang),
    }) as HTMLInputElement;
    const track = html('div', { class: 'rp-track' }, area, dots, cursor, empty, series, slider);
    const axis = html('div', { class: 'rp-axis', 'data-rp': 'axis' });
    const legend = html('div', { class: 'rp-legend', 'data-rp': 'legend' });
    const picker = html('div', { class: 'rp-pop', 'data-rp': 'picker', hidden: '' });
    if (inline) top.append(play, time, track, calendar, live);
    else top.append(play, back, time, speed, forward, calendar, live);
    const controls = html('div', { class: `replay-controls rp-${style}` }, top, ...(inline ? [axis, legend] : [track, axis, legend]), picker);
    const height = this.config?.historyBar.height;
    if (height !== undefined) controls.style.setProperty('--rp-h', `${height}px`);

    play.addEventListener('click', () => this.togglePlay());
    back.addEventListener('click', () => this.stepReplay(-3_600_000));
    forward.addEventListener('click', () => this.stepReplay(3_600_000));
    live.addEventListener('click', () => this.exitReplay());
    speed.addEventListener('click', () => this.cycleSpeed());
    calendar.addEventListener('click', () => { this.pickerOpen = !this.pickerOpen; this.updateReplayControls(); });
    series.addEventListener('change', () => { this.barSeries = series.value; this.barKey = ''; this.updateReplayControls(); });
    slider.addEventListener('input', () => { this.stopPlay(); this.onReplaySlider(Number(slider.value)); });
    this.barKey = '';
    this.updateReplayControls(controls);
    return controls;
  }

  private exitReplay(): void {
    this.stopPlay();
    this.pickerOpen = false;
    if (!this.replayActive) { this.updateReplayControls(); return; }
    this.replayActive = false;
    this.replayTimestamp = undefined;
    this.updateReplayControls();
    this.update();
  }

  private readyReplaySeries(): HistoryPoint[][] {
    const cfg = this.config;
    if (!cfg) return [];
    const nodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    return nodes.flatMap((node) => {
      const state = this.history.get(node.id)?.state;
      return state?.kind === 'ready' && state.points.length > 1 ? [state.points] : [];
    });
  }

  private replayWindow(): { start: number; end: number } | undefined {
    return replayRange(this.readyReplaySeries());
  }

  private onReplaySlider(value: number): void {
    const range = this.replayWindow();
    if (!range) return;
    this.setReplayTime(range.start + (range.end - range.start) * Math.max(0, Math.min(1000, value)) / 1000);
  }

  /** Jumps to a moment in the history (the whole card then shows that moment). */
  private setReplayTime(timestamp: number): void {
    const range = this.replayWindow();
    if (!range) return;
    this.replayActive = true;
    this.replayTimestamp = clampToRange(timestamp, range);
    this.updateReplayControls();
    this.update();
  }

  private stepReplay(deltaMs: number): void {
    const range = this.replayWindow();
    if (!range) return;
    this.stopPlay();
    const from = this.replayActive && this.replayTimestamp !== undefined ? this.replayTimestamp : range.end;
    if (from + deltaMs >= range.end) this.exitReplay();
    else this.setReplayTime(from + deltaMs);
  }

  private currentPlaySeconds(): number {
    return this.playSeconds ?? this.config?.historyBar.secondsPerHour ?? 5;
  }

  private cycleSpeed(): void {
    const options = [...new Set([...PLAY_SPEEDS, this.config?.historyBar.secondsPerHour ?? 5])].sort((a, b) => a - b);
    const index = options.indexOf(this.currentPlaySeconds());
    this.playSeconds = options[(index + 1) % options.length];
    this.updateReplayControls();
  }

  private togglePlay(): void {
    if (this.playTimer !== undefined) {
      this.stopPlay();
      return;
    }
    const range = this.replayWindow();
    if (!range) return;
    if (!this.replayActive || this.replayTimestamp === undefined || this.replayTimestamp >= range.end - 1000) this.replayTimestamp = range.start;
    this.replayActive = true;
    this.pickerOpen = false;
    this.playLast = performance.now();
    this.playTimer = window.setInterval(() => this.tickPlay(), 200);
    this.updateReplayControls();
    this.update();
  }

  private tickPlay(): void {
    const range = this.replayWindow();
    // Nobody sees it when the tab is in the background or the card is gone: stop instead of running on.
    if (document.hidden || !this.isConnected || !range || this.replayTimestamp === undefined) {
      this.stopPlay();
      return;
    }
    const now = performance.now();
    const next = advanceReplay(this.replayTimestamp, now - this.playLast, this.currentPlaySeconds(), range.end);
    this.playLast = now;
    if (next.finished) {
      this.exitReplay();
      return;
    }
    this.replayTimestamp = next.t;
    this.updateReplayControls();
    this.update();
  }

  private stopPlay(): void {
    if (this.playTimer === undefined) return;
    window.clearInterval(this.playTimer);
    this.playTimer = undefined;
    this.updateReplayControls();
  }

  private formatBarTime(ms: number, withSeconds = false): string {
    return new Date(ms).toLocaleString(this.language || undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit', ...(withSeconds ? { second: '2-digit' } : {}) });
  }

  private readyPoints(node: EnergyNode | undefined): HistoryPoint[] {
    const state = node ? this.history.get(node.id)?.state : undefined;
    return state?.kind === 'ready' ? state.points : [];
  }

  /** Points for the area behind the slider: a shortcut (home, grid, solar, battery) or one device. */
  private barPoints(cfg: ResolvedConfig, id: string): HistoryPoint[] {
    const nodes = cfg.nodes;
    switch (id) {
      case 'home': return this.readyPoints(nodes.find((n) => n.role === 'home'));
      case 'grid': return this.readyPoints(nodes.find((n) => n.type === 'grid'));
      case 'battery': return this.readyPoints(nodes.find((n) => n.type === 'battery'));
      case 'solar': return sumSeries(nodes.filter((n) => n.type === 'solar').map((n) => this.readyPoints(n)));
      default: return this.readyPoints(nodes.find((n) => n.id === id) ?? this.displayNodes.find((n) => n.id === id));
    }
  }

  private barEvents(cfg: ResolvedConfig): BarEvent[] {
    if (!cfg.historyBar.events.length) return [];
    const battery = cfg.nodes.find((n) => n.type === 'battery');
    return detectEvents({
      solar: this.barPoints(cfg, 'solar'),
      grid: this.barPoints(cfg, 'grid'),
      home: this.barPoints(cfg, 'home'),
      soc: battery ? this.socHistory.get(battery.id) : undefined,
      loadLimit: cfg.homeWarningPower,
    }, cfg.historyBar.events);
  }

  private eventLabel(event: BarEvent, cfg: ResolvedConfig): string {
    const lang = this.language;
    switch (event.kind) {
      case 'solar_peak': return t('ev_solar_peak', lang, { value: formatPower(event.value ?? 0, cfg.powerFormat === 'kw' ? 'kw' : 'auto', lang) });
      case 'battery': return t(event.variant === 'empty' ? 'ev_battery_empty' : 'ev_battery_full', lang);
      case 'grid_flip': return t(event.variant === 'export' ? 'ev_grid_export' : 'ev_grid_import', lang);
      default: return t('ev_load_high', lang);
    }
  }

  private updateReplayControls(root: HTMLElement | undefined = this.replayControls): void {
    const cfg = this.config;
    if (!root || !cfg) return;
    const lang = this.language;
    const part = (name: string) => root.querySelector(`[data-rp="${name}"]`) as HTMLElement | null;
    const slider = root.querySelector('[data-replay-slider]') as HTMLInputElement | null;
    const range = this.replayWindow();
    const playing = this.playTimer !== undefined;
    const seriesId = this.barSeries ?? cfg.historyBar.series;
    let points = range ? this.barPoints(cfg, seriesId) : [];
    if (range && points.length < 2) points = this.barPoints(cfg, 'home');

    if (slider) {
      slider.disabled = !range;
      if (range && this.replayTimestamp !== undefined) {
        slider.value = String(Math.round(((this.replayTimestamp - range.start) / (range.end - range.start)) * 1000));
      } else if (!this.replayActive) slider.value = '1000';
    }

    // Controls: icons, speed chip, time and value.
    const buttons = ['play', 'back', 'forward', 'calendar', 'speed'].map(part);
    for (const el of buttons) if (el) (el as HTMLButtonElement).disabled = !range;
    const playIcon = part('play')?.querySelector('ha-icon');
    if (playIcon) playIcon.setAttribute('icon', playing ? 'mdi:pause' : 'mdi:play');
    const playButton = part('play');
    if (playButton) {
      const label = t(playing ? 'replay_pause' : 'replay_play', lang);
      playButton.setAttribute('aria-label', label);
      playButton.title = label;
    }
    const speedChip = part('speed');
    if (speedChip) setText(speedChip, `${this.currentPlaySeconds()} s/h`);
    const timeEl = part('time');
    if (timeEl) {
      const at = this.replayActive && this.replayTimestamp !== undefined ? this.replayTimestamp : undefined;
      const value = range && points.length ? nearestHistoryPoint(points, at ?? range.end)?.v : undefined;
      const label = at !== undefined ? this.formatBarTime(at) : t('replay_now', lang);
      setText(timeEl, value !== undefined ? `${label} · ${formatPower(value, cfg.powerFormat === 'kw' ? 'kw' : 'auto', lang)}` : range ? label : '');
    }
    const live = part('live') as HTMLButtonElement | null;
    if (live) {
      live.disabled = !this.replayActive;
      live.classList.toggle('on', !this.replayActive);
    }

    // Track: area, events, axis and legend are only rebuilt when something they show has changed.
    const empty = part('empty');
    if (empty) {
      setText(empty, range ? '' : this.historyBundleFetchedAt ? t('replay_no_history', lang) : t('replay_loading', lang));
    }
    const events = range ? this.barEvents(cfg) : [];
    const key = `${seriesId}|${this.historyBundleFetchedAt}|${range?.start}|${range?.end}|${points.length}|${events.map((e) => e.t + e.kind).join(',')}`;
    if (key !== this.barKey) {
      this.barKey = key;
      this.drawBar(root, cfg, range, points, events, seriesId);
    }
    const cursor = part('cursor');
    if (cursor) {
      const fraction = range ? (this.replayActive && this.replayTimestamp !== undefined ? (this.replayTimestamp - range.start) / (range.end - range.start) : 1) : 1;
      cursor.style.left = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
      cursor.hidden = !range;
    }
    this.renderPicker(root, range, events);
    root.classList.toggle('active', this.replayActive);
    root.classList.toggle('no-data', !range);
  }

  private drawBar(root: HTMLElement, cfg: ResolvedConfig, range: { start: number; end: number } | undefined, points: HistoryPoint[], events: BarEvent[], seriesId: string): void {
    const lang = this.language;
    const area = root.querySelector('.rp-area') as SVGElement;
    const dots = root.querySelector('.rp-dots') as HTMLElement;
    const axis = root.querySelector('[data-rp="axis"]') as HTMLElement;
    const legend = root.querySelector('[data-rp="legend"]') as HTMLElement;
    const select = root.querySelector('[data-rp="series"]') as HTMLSelectElement;
    area.replaceChildren();
    dots.replaceChildren();
    axis.replaceChildren();
    legend.replaceChildren();

    // Series chip: the four shortcuts that have data, then every single device.
    const options: [string, string][] = [];
    for (const id of SERIES_SHORTCUTS) if (this.barPoints(cfg, id).length > 1) options.push([id, t(`replay_series_${id}`, lang)]);
    const shortcutNodes = new Set([cfg.nodes.find((n) => n.type === 'grid'), cfg.nodes.find((n) => n.type === 'battery')]);
    for (const node of cfg.nodes) if (node.role !== 'home' && !shortcutNodes.has(node) && this.readyPoints(node).length > 1) options.push([node.id, node.name ?? node.id]);
    select.replaceChildren(...options.map(([value, label]) => html('option', { value }, label)));
    select.value = options.some(([value]) => value === seriesId) ? seriesId : 'home';
    select.hidden = options.length < 2;
    if (!range) return;

    const shape = areaShape(points, range.start, range.end);
    if (shape) {
      area.append(svg('path', { class: 'rp-fill', d: shape.fill }), svg('path', { class: 'rp-line', d: shape.line, 'vector-effect': 'non-scaling-stroke' }));
      if (shape.zeroY !== undefined) area.append(svg('path', { class: 'rp-zero', d: `M0 ${shape.zeroY} L100 ${shape.zeroY}`, 'vector-effect': 'non-scaling-stroke' }));
    }
    for (const event of events) {
      const left = ((event.t - range.start) / (range.end - range.start)) * 100;
      const value = nearestHistoryPoint(points, event.t)?.v;
      const top = shape && value !== undefined ? shape.y(value) : 50;
      const label = `${this.eventLabel(event, cfg)} · ${this.formatBarTime(event.t)}`;
      const dot = html('button', {
        class: `rp-ev rp-ev-${event.kind}`, type: 'button', title: label, 'aria-label': label,
        style: `left:${left.toFixed(2)}%;top:${Math.max(6, Math.min(94, top)).toFixed(1)}%`,
      });
      dot.addEventListener('click', () => { this.stopPlay(); this.setReplayTime(event.t); });
      dots.append(dot);
    }
    for (const fraction of [0, 0.5, 1]) axis.append(html('span', {}, this.formatBarTime(range.start + (range.end - range.start) * fraction)));
    const seen = new Set<string>();
    for (const event of events) {
      const id = `${event.kind}:${event.variant ?? ''}`;
      if (seen.has(id)) continue;
      seen.add(id);
      legend.append(html('span', { class: 'rp-key' }, html('i', { class: `rp-ev-${event.kind}` }), this.eventLabel(event, cfg)));
    }
  }

  /** The date and time window: pick a day, drag the time of day, or jump to an event. Built when it opens. */
  private renderPicker(root: HTMLElement, range: { start: number; end: number } | undefined, events: BarEvent[]): void {
    const picker = root.querySelector('[data-rp="picker"]') as HTMLElement | null;
    if (!picker) return;
    const open = this.pickerOpen && !!range;
    picker.hidden = !open;
    if (!open || !range) {
      if (picker.childElementCount) picker.replaceChildren();
      return;
    }
    if (picker.childElementCount) return;
    this.fillPicker(picker, range, events, this.replayActive && this.replayTimestamp !== undefined ? this.replayTimestamp : range.end);
  }

  private fillPicker(picker: HTMLElement, range: { start: number; end: number }, events: BarEvent[], at: number): void {
    const lang = this.language || undefined;
    const cfg = this.config!;
    at = clampToRange(at, range);
    const refill = (next: number) => { picker.replaceChildren(); this.fillPicker(picker, range, events, next); };
    const date = new Date(at);

    const readout = html('div', { class: 'rp-readout' });
    const writeReadout = (ms: number) => setText(readout, new Date(ms).toLocaleString(lang, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }));
    writeReadout(at);

    // One button per day the history covers.
    const days = html('div', { class: 'rp-days' });
    const cursor = new Date(range.start);
    cursor.setHours(0, 0, 0, 0);
    for (; cursor.getTime() <= range.end; cursor.setDate(cursor.getDate() + 1)) {
      const day = new Date(cursor);
      const on = day.toDateString() === date.toDateString();
      const button = html('button', { type: 'button', class: `rp-day${on ? ' on' : ''}`, 'aria-pressed': String(on) },
        html('small', {}, day.toLocaleDateString(lang, { weekday: 'short' })),
        html('b', {}, String(day.getDate())));
      button.addEventListener('click', () => {
        const next = new Date(day);
        next.setHours(date.getHours(), date.getMinutes(), 0, 0);
        refill(clampToRange(next.getTime(), range));
      });
      days.append(button);
    }

    // Time of day.
    const slider = html('input', { type: 'range', class: 'rp-daytime', min: '0', max: '1435', step: '5', 'aria-label': t('replay_pick', lang) }) as HTMLInputElement;
    slider.value = String(Math.min(1435, Math.floor((date.getHours() * 60 + date.getMinutes()) / 5) * 5));
    slider.addEventListener('input', () => {
      const minutes = Number(slider.value);
      const next = new Date(at);
      next.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      at = clampToRange(next.getTime(), range);
      writeReadout(at);
    });
    slider.addEventListener('change', () => refill(at));
    const ticks = html('div', { class: 'rp-ticks' }, ...['00', '06', '12', '18', '24'].map((h) => html('span', {}, h)));

    // Quick choices and events.
    const quick = html('div', { class: 'rp-chips' });
    const addChip = (label: string, ms: number | undefined, kind?: string) => {
      if (ms === undefined || ms < range.start || ms > range.end) return;
      const chip = html('button', { class: 'rp-chip', type: 'button' }, ...(kind ? [html('i', { class: `rp-ev-${kind}` })] : []), label);
      chip.addEventListener('click', () => refill(ms));
      quick.append(chip);
    };
    addChip(t('replay_ago_1h', lang), range.end - 3_600_000);
    addChip(t('replay_ago_6h', lang), range.end - 6 * 3_600_000);
    const yesterday = new Date(range.end);
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(18, 0, 0, 0);
    addChip(t('replay_yesterday', lang), yesterday.getTime());
    const seenKinds = new Set<string>();
    for (const event of events.filter((e) => !seenKinds.has(`${e.kind}${e.variant}`) && !!seenKinds.add(`${e.kind}${e.variant}`)).slice(0, 6)) {
      addChip(`${this.eventLabel(event, cfg)} · ${new Date(event.t).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}`, event.t, event.kind);
    }

    const close = () => { this.pickerOpen = false; picker.replaceChildren(); this.updateReplayControls(); };
    const cancel = html('button', { class: 'rp-chip', type: 'button' }, t('replay_cancel', lang));
    const show = html('button', { class: 'rp-live on', type: 'button' }, t('replay_show', lang));
    cancel.addEventListener('click', close);
    show.addEventListener('click', () => { const target = at; this.stopPlay(); close(); this.setReplayTime(target); });
    picker.onkeydown = (ev) => { if (ev.key === 'Escape') close(); };
    picker.append(
      readout, days, html('div', { class: 'rp-time-pick' }, slider, ticks), quick,
      html('div', { class: 'rp-hint' }, t('replay_range', lang, { time: this.formatBarTime(range.start) })),
      html('div', { class: 'rp-actions' }, cancel, show),
    );
  }

  private computeReplay(): Computed | undefined {
    const cfg = this.config;
    const timestamp = this.replayTimestamp;
    if (!cfg || timestamp === undefined) return undefined;
    const nodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const connections = this.displayConnections.length ? this.displayConnections : cfg.connections;
    const readings = new Map<string, NodeReading>();
    for (const node of nodes) {
      const state = this.history.get(node.id)?.state;
      const point = state?.kind === 'ready' ? nearestHistoryPoint(state.points, timestamp) : undefined;
      const watts = point?.v ?? null;
      readings.set(node.id, {
        status: watts === null ? EntityStatus.Invalid : watts === 0 ? EntityStatus.Zero : EntityStatus.Valid,
        watts,
        charging: node.type === 'battery' ? (watts ?? 0) < 0 : node.type === 'ev_charger' ? (watts ?? 0) > 0 : false,
      });
    }
    const flows = computeFlows(nodes, connections, readings, undefined, { ignoreEntities: true });
    return { readings, flows, diagnostics: { byNode: new Map(), balanceDifferenceWatts: null, unmeteredConsumptionWatts: null } };
  }

  // ----- Live bijwerken -----------------------------------------------------------------------

  private compute(): Computed {
    const cfg = this.config!;
    const readings = new Map<string, NodeReading>();
    let flows: Map<string, number | null>;

    let sourceFlows: Map<string, number | null>;
    if (cfg.demo) {
      const tSeconds = DEMO_OFFSET_S + (performance.now() - this.demoStart) / 1000;
      for (const [id, r] of demoReadings(cfg.nodes, tSeconds)) readings.set(id, r);
      applyBackupReadings(cfg.nodes, cfg.connections, readings, true);
      sourceFlows = computeFlows(cfg.nodes, cfg.connections, readings, undefined, { ignoreEntities: true });
    } else {
      for (const node of cfg.nodes) if (node.role !== 'home') readings.set(node.id, readNode(node, this._hass));
      applyBackupReadings(cfg.nodes, cfg.connections, readings, false);
      sourceFlows = computeFlows(cfg.nodes, cfg.connections, readings, this._hass);
    }

    const home = cfg.nodes.find((n) => n.role === 'home');
    if (home) {
      const measuredHome = !cfg.demo && !!home.config.power_entity;
      readings.set(home.id, measuredHome ? readNode(home, this._hass) : computeHomeReading(home, cfg.nodes, cfg.connections, sourceFlows));
    }

    if (!cfg.demo) this.applyGasDisplay(cfg, readings);
    const diagnostics = computeDiagnostics(cfg.nodes, cfg.connections, readings, sourceFlows, cfg.demo ? undefined : this._hass, { staleMinutes: cfg.staleMinutes });
    applyGroupReadings(cfg.groups, this.groupNodes, readings);
    const displayNodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const displayConnections = this.displayConnections.length ? this.displayConnections : cfg.connections;
    flows = computeFlows(displayNodes, displayConnections, readings, cfg.demo ? undefined : this._hass, { ignoreEntities: cfg.demo });
    return { readings, flows, diagnostics };
  }

  /** Gas zonder debietsensor: toon het verbruik van vandaag uit de statistieken op de node. */
  private applyGasDisplay(cfg: ResolvedConfig, readings: Map<string, NodeReading>): void {
    const today = this.energyStats.get('today')?.value;
    const gasNodes = cfg.nodes.filter((n) => n.type === 'gas' && !n.config.power_entity);
    for (const node of gasNodes) {
      const own = gasNodes.length === 1 ? today?.gasUsage ?? null : null;
      if (own === null || own === undefined) continue;
      readings.set(node.id, {
        status: own === 0 ? EntityStatus.Zero : EntityStatus.Valid,
        watts: null,
        charging: false,
        display: this.formatVolume(own, today?.gasUnit ?? 'm³'),
      });
    }
  }

  private formatVolume(value: number, unit: string): string {
    return `${new Intl.NumberFormat(this.language || undefined, { minimumFractionDigits: value < 10 ? 2 : 1, maximumFractionDigits: value < 10 ? 2 : 1 }).format(value)} ${unit}`;
  }

  private updatePriceBadge(): void {
    const cfg = this.config;
    if (!cfg || cfg.pricing.mode === 'none') return;
    const prices = readPrices(cfg.pricing, cfg.demo ? undefined : this._hass);
    const importEl = this.shadowRoot?.querySelector('[data-price-import]');
    const exportEl = this.shadowRoot?.querySelector('[data-price-export]');
    const importText = prices.importPrice === null ? '?' : formatCurrency(prices.importPrice, cfg.pricing.currency, this.language, 2);
    const exportText = prices.exportPrice === null ? '?' : formatCurrency(prices.exportPrice, cfg.pricing.currency, this.language, 2);
    if (importEl) importEl.textContent = `${importText}/kWh`;
    if (exportEl) exportEl.textContent = `${exportText}/kWh`;
  }

  private flowContext(): FlowContext {
    const cfg = this.config!;
    return {
      maxPower: cfg.maxPower,
      animationSpeed: cfg.animationSpeed,
      animate: cfg.animation && !this.reducedMotion,
    };
  }

  private update(): void {
    const cfg = this.config;
    if (!cfg || (this.nodeEls.size === 0 && !this.sankey)) return;
    if (cfg.demo && document.hidden) return;

    this.computed = this.replayActive ? (this.computeReplay() ?? this.compute()) : this.compute();
    if (this.sankey) this.updateSankey();
    this.checkSun();
    this.updatePriceBadge();
    const ctx = { powerFormat: cfg.powerFormat, language: this.language };
    const visibleDiagnosticNodeIds = new Set(this.nodeEls.keys());
    for (const visibleNode of (this.displayNodes.length ? this.displayNodes : cfg.nodes)) {
      if (this.nodeEls.has(visibleNode.id)) {
        for (const memberId of visibleNode.groupMembers ?? []) visibleDiagnosticNodeIds.add(memberId);
      }
    }

    for (const node of (this.displayNodes.length ? this.displayNodes : cfg.nodes)) {
      const reading = this.computed.readings.get(node.id);
      if (reading) {
        const view = describeNode(node, reading, ctx);
        if (node.type === 'battery' && node.config.mode_entity && !cfg.demo && !this.replayActive) {
          view.mode = modeBadge(this._hass, node.config.mode_entity, node.config.mode_icons);
        }
        if (node.groupMembers?.length) {
          const issues = node.groupMembers.flatMap((id) => this.computed?.diagnostics.byNode.get(id) ?? []);
          view.diagnostic = highestSeverity(issues);
        } else {
          view.diagnostic = visibleDiagnosticSeverity(
            node.id,
            visibleDiagnosticNodeIds,
            cfg.nodes,
            cfg.connections,
            this.computed.diagnostics.byNode,
          );
        }
        view.childCount = this.focusing(cfg) && node.groupMembers?.length ? node.groupMembers.length : countFocusableDescendants(node.id, (this.displayNodes.length ? this.displayNodes : cfg.nodes), (this.displayConnections.length ? this.displayConnections : cfg.connections));
        this.nodeEls.get(node.id)?.update(view);
      }
    }
    const flowCtx = this.flowContext();
    for (const { conn, el } of this.connEls) el.update(this.computed.flows.get(conn.id) ?? null, flowCtx);
    stackConnections(this.connEls.map(({ el }) => el.el));

    if (this.openNodeId && this.popup.isOpen) {
      const model = this.popupModel(this.openNodeId);
      if (model) this.popup.update(model);
    }
  }

  /** Coalesce rapid Home Assistant state updates into a single paint per animation frame. */
  private scheduleUpdate(): void {
    if (this.updateFrame !== undefined) return;
    this.updateFrame = window.requestAnimationFrame(() => {
      this.updateFrame = undefined;
      this.update();
    });
  }

  private syncTimer(): void {
    this.stopTimer();
    if (this.config?.demo && this.isConnected) {
      this.demoStart = performance.now();
      this.timer = window.setInterval(() => this.update(), 1000);
    }
  }

  private stopTimer(): void {
    if (this.timer !== undefined) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  // ----- Detailweergave -----------------------------------------------------------------------

  private openPopup(nodeId: string): void {
    const model = this.popupModel(nodeId);
    if (!model) return;
    this.openNodeId = nodeId;
    this.popup.open(model, this.nodeEls.get(nodeId)?.el);
    void this.ensureHistory(nodeId);
    const sourceNode = this.config?.nodes.find((n) => n.id === nodeId);
    if (sourceNode?.type === 'grid') void this.ensureTodayGridBalance();
    if (sourceNode?.role === 'home') void this.ensureEnergyStats(this.energyStatsPeriod);
  }

  private closePopup(): void {
    if (this.popup.isOpen) this.popup.close();
    this.openNodeId = undefined;
  }

  private formatEntity(entityId: string): string {
    const entity = this._hass?.states[entityId];
    if (!entity) return '?';
    if (entity.state === 'unavailable') return '!';
    if (entity.state === 'unknown') return '?';
    const unit = typeof entity.attributes.unit_of_measurement === 'string' ? ` ${entity.attributes.unit_of_measurement}` : '';
    const n = parsePower(entity.state);
    return `${n !== null ? formatNumber(Math.round(n * 100) / 100, 2, this.language) : entity.state}${unit}`;
  }

  private popupModel(nodeId: string): PopupModel | undefined {
    const cfg = this.config;
    const node = (this.displayNodes.length ? this.displayNodes : cfg?.nodes ?? []).find((n) => n.id === nodeId);
    const reading = this.computed?.readings.get(nodeId);
    if (!cfg || !node || !reading) return undefined;

    const view: NodeView = describeNode(node, reading, { powerFormat: cfg.powerFormat, language: this.language });
    const lang = this.language;
    const rows: PopupRow[] = [];

    if (reading.soc) rows.push({ label: t('soc', lang), value: view.socText ?? '?' });
    if (reading.minutesToTarget !== undefined && reading.watts !== null && !this.replayActive) {
      const at = new Date(Date.now() + reading.minutesToTarget * 60_000).toLocaleTimeString(lang || undefined, { hour: '2-digit', minute: '2-digit' });
      rows.push({ label: t(reading.watts < 0 ? 'time_to_full' : 'time_to_empty', lang), value: `${formatDuration(reading.minutesToTarget, lang)} (${at})` });
    }
    if (node.type === 'gas' && !this.replayActive) rows.push(...this.gasRows());
    if (node.type === 'grid' && cfg.co2Entity && !this.replayActive && !cfg.demo) {
      rows.push({ label: t('co2_intensity', lang), value: this.formatEntity(cfg.co2Entity) });
    }

    if (node.groupMembers?.length && !this.replayActive) {
      for (const memberId of node.groupMembers) {
        const member = cfg.nodes.find((n) => n.id === memberId);
        const memberReading = this.computed?.readings.get(memberId);
        if (!member) continue;
        const value = memberReading?.watts === null || memberReading?.watts === undefined ? '?' : formatPower(memberReading.watts, cfg.powerFormat, lang);
        rows.push({ label: member.name ?? member.id, value });
      }
    }

    if (!cfg.demo && !node.groupMembers?.length && !this.replayActive) {
      for (const field of advancedFieldsFor(node.type)) {
        if (field === 'soc_entity') continue;
        if (field === 'production_entity' && !node.config.power_entity) continue;
        const id = node.config[field];
        if (typeof id === 'string' && id) rows.push({ label: t(fieldLabelKey(field, node.type), lang), value: field === 'mode_entity' ? entityStateText(this._hass, id) ?? '?' : this.formatEntity(id) });
      }
      if (node.type === 'grid' && !node.config.phase_l1_power_entity) {
        const l1 = this.derivedLiveL1(node, reading.watts);
        if (l1 !== null) rows.push({ label: t('phase_l1_power_calculated', lang), value: `${l1 < 0 ? '−' : ''}${formatPower(l1, cfg.powerFormat, lang)}` });
      }
      for (const extra of node.config.entities ?? []) {
        const friendly = this._hass?.states[extra.entity]?.attributes.friendly_name;
        const label = extra.name ?? (typeof friendly === 'string' ? friendly : extra.entity);
        rows.push({ label, value: this.formatEntity(extra.entity) });
      }
    }

    if (node.type === 'grid' && cfg.pricing.mode !== 'none' && !this.replayActive) {
      const prices = readPrices(cfg.pricing, cfg.demo ? undefined : this._hass);
      if (prices.importPrice !== null) rows.push({ label: t('current_import_price', lang), value: formatPrice(prices.importPrice, cfg.pricing.currency, lang) });
      if (prices.exportPrice !== null) rows.push({ label: t('current_export_price', lang), value: formatPrice(prices.exportPrice, cfg.pricing.currency, lang) });
      const rate = currentGridRate(reading.watts, prices);
      if (rate.value !== null && rate.kind !== 'none') {
        rows.push({
          label: t(rate.kind === 'cost' ? 'current_cost_rate' : 'current_revenue_rate', lang),
          value: `${formatCurrency(rate.value, cfg.pricing.currency, lang, 3)} ${t('per_hour', lang)}`,
        });
      }
      if (this.todayGridBalance?.value !== null && this.todayGridBalance?.value !== undefined) {
        rows.push({ label: t('revenue_today', lang), value: formatCurrency(this.todayGridBalance.value, cfg.pricing.currency, lang, 2) });
      }
    }

    const powerEntity = node.config.power_entity ?? node.config.production_entity;
    const computedHome = node.role === 'home' && !node.config.power_entity;
    const history = cfg.demo || powerEntity || computedHome || node.type === 'backup' || !!node.groupMembers?.length
      ? (this.history.get(nodeId)?.state ?? { kind: 'loading' as const })
      : { kind: 'none' as const };

    if (history.kind === 'ready' && history.points.length > 0) {
      const peak = history.points.reduce((best, point) => Math.abs(point.v) > Math.abs(best.v) ? point : best, history.points[0]!);
      const avg = history.points.reduce((sum, point) => sum + point.v, 0) / history.points.length;
      rows.unshift(
        { label: t(node.type === 'gas' ? 'peak_flow' : 'peak_power', lang), value: `${peak.v < 0 ? '−' : ''}${formatPower(peak.v, node.type === 'gas' ? 'gas' : cfg.powerFormat, lang)}` },
        { label: t('peak_time', lang), value: new Date(peak.t).toLocaleTimeString(lang || undefined, { hour: '2-digit', minute: '2-digit' }) },
        { label: t(node.type === 'gas' ? 'average_flow' : 'average_power', lang), value: `${avg < 0 ? '−' : ''}${formatPower(avg, node.type === 'gas' ? 'gas' : cfg.powerFormat, lang)}` },
      );
    }

    const phases = node.type === 'grid' ? this.phasePopupModel(node, history) : undefined;
    const nodeFormat = node.type === 'gas' ? 'gas' as const : cfg.powerFormat;

    return {
      nodeType: node.type,
      title: view.displayName,
      subtitle: this.replayActive && this.replayTimestamp !== undefined ? `${t('replay_title', lang)} · ${new Date(this.replayTimestamp).toLocaleTimeString(lang || undefined, { hour: '2-digit', minute: '2-digit' })}` : view.subtitle ?? (node.type === 'gas' ? t('current_flow', lang) : undefined),
      valueText: view.valueText,
      status: view.status,
      rows,
      history,
      phases,
      energyStats: node.role === 'home' && !this.replayActive ? this.energyStatsPopupModel() : undefined,
      priceForecast: node.type === 'grid' && !this.replayActive ? this.priceForecastModel() : undefined,
      diagnostics: this.diagnosticRows(node),
      note: node.groupMembers?.length ? `${t('group_total_of', lang)} ${node.groupMembers.length}` : node.role === 'home' ? t(computedHome ? 'home_computed' : 'home_measured', lang) : undefined,
      powerFormat: nodeFormat,
      language: lang,
    };
  }

  /** Gas-node: verbruik en kosten van vandaag, plus de gasprijs. */
  private gasRows(): PopupRow[] {
    const cfg = this.config!;
    const lang = this.language;
    const rows: PopupRow[] = [];
    if (cfg.demo) void this.ensureEnergyStats('today');
    const today = this.energyStats.get('today')?.value;
    if (today?.gasUsage !== undefined && today.gasUsage !== null) rows.push({ label: t('gas_used_today', lang), value: this.formatVolume(today.gasUsage, today.gasUnit ?? 'm³') });
    if (today?.gasCost !== undefined && today.gasCost !== null) rows.push({ label: t('gas_cost_today', lang), value: formatCurrency(today.gasCost, cfg.pricing.currency, lang, 2) });
    const price = readPrices(cfg.pricing, cfg.demo ? undefined : this._hass).gasPrice;
    if (price !== undefined && price !== null) rows.push({ label: t('current_gas_price', lang), value: `${formatCurrency(price, cfg.pricing.currency, lang, 2)}/${today?.gasUnit ?? 'm³'}` });
    return rows;
  }

  /** Prijsverloop vandaag/morgen uit de attributen van de prijssensor (dynamisch tarief). */
  private priceForecastModel(): PriceForecastModel | undefined {
    const cfg = this.config!;
    if (cfg.pricing.mode === 'none') return undefined;
    const now = Math.floor(Date.now() / 60_000) * 60_000;
    let points;
    if (cfg.demo) {
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      points = Array.from({ length: 24 }, (_, h) => ({
        t: midnight.getTime() + h * 3_600_000,
        v: Math.round((0.24 + 0.09 * Math.sin(((h - 13) / 24) * 2 * Math.PI) - (h >= 11 && h <= 15 ? 0.1 : 0)) * 1000) / 1000,
      }));
    } else {
      const id = cfg.pricing.forecastEntity ?? cfg.pricing.importPriceEntity;
      if (!id) return undefined;
      points = forecastWindow(parsePriceForecast(this._hass?.states[id], now), now);
    }
    if (points.length < 2) return undefined;
    const cheapest = cheapestWindow(points, 3, now);
    const hint = cheapest
      ? `${t('cheapest_3h', this.language)} ${new Date(cheapest.start).toLocaleString(this.language || undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${formatPrice(cheapest.average, cfg.pricing.currency, this.language)}`
      : undefined;
    return { points, now, currency: cfg.pricing.currency, hint };
  }

  private formatKWh(value: number | null): string {
    if (value === null || !Number.isFinite(value)) return '—';
    return `${new Intl.NumberFormat(this.language || undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)} kWh`;
  }

  private formatPct(value: number | null): string {
    if (value === null || !Number.isFinite(value)) return '—';
    return `${new Intl.NumberFormat(this.language || undefined, { maximumFractionDigits: 0 }).format(value)} %`;
  }

  private energyStatsPopupModel(): PopupModel['energyStats'] {
    const cfg = this.config!;
    const period = this.energyStatsPeriod;
    const cached = this.energyStats.get(period);
    // Cached values stay visible while they are refreshed; only a period without any data counts as loading.
    const loading = !cached && !cfg.demo;
    const stats = cached ? cached.value : loading ? this.placeholderStats(cfg) : null;
    const rows: PopupRow[] = [];
    if (stats) {
      rows.push(
        { label: t('stat_consumption', this.language), value: this.formatKWh(stats.consumptionKWh) },
        { label: t('stat_import', this.language), value: this.formatKWh(stats.importKWh) },
        { label: t('stat_export', this.language), value: this.formatKWh(stats.exportKWh) },
      );
      if (stats.solarKWh !== null && stats.solarKWh > 0) rows.push({ label: t('stat_solar', this.language), value: this.formatKWh(stats.solarKWh) });
      if (cfg.pricing.mode !== 'none') {
        if (stats.importCost !== null) rows.push({ label: t('stat_import_cost', this.language), value: formatCurrency(stats.importCost, cfg.pricing.currency, this.language, 2) });
        if (stats.exportRevenue !== null) rows.push({ label: t('stat_export_revenue', this.language), value: formatCurrency(stats.exportRevenue, cfg.pricing.currency, this.language, 2) });
        if (stats.netCost !== null) rows.push({ label: t('stat_net_cost', this.language), value: formatCurrency(stats.netCost, cfg.pricing.currency, this.language, 2) });
      }
      if (stats.selfConsumptionPct !== null) rows.push({ label: t('stat_self_consumption', this.language), value: this.formatPct(stats.selfConsumptionPct) });
      if (stats.selfSufficiencyPct !== null) rows.push({ label: t('stat_self_sufficiency', this.language), value: this.formatPct(stats.selfSufficiencyPct) });
      if (stats.gasUsage !== undefined) {
        rows.push({ label: t('stat_gas', this.language), value: stats.gasUsage === null ? '—' : this.formatVolume(stats.gasUsage, stats.gasUnit ?? 'm³') });
        if (stats.gasCost !== undefined && stats.gasCost !== null) rows.push({ label: t('stat_gas_cost', this.language), value: formatCurrency(stats.gasCost, cfg.pricing.currency, this.language, 2) });
      }
    }
    if (!cached && !cfg.demo) queueMicrotask(() => void this.ensureEnergyStats(period));
    return {
      selected: period,
      loading,
      rows: loading ? rows.map((row) => ({ label: row.label, value: '…' })) : rows,
      onSelect: (next) => {
        this.energyStatsPeriod = next;
        void this.ensureEnergyStats(next);
        this.refreshOpenPopup('home');
      },
    };
  }

  /** Which rows to expect: another period's result, or a guess from the configured devices. Values are not shown. */
  private placeholderStats(cfg: ResolvedConfig): EnergyStats {
    for (const other of this.energyStats.values()) if (other.value) return other.value;
    const solar = cfg.nodes.some((n) => n.type === 'solar') ? 0 : null;
    const gas = cfg.nodes.some((n) => n.type === 'gas') ? 0 : undefined;
    return {
      consumptionKWh: 0, importKWh: 0, exportKWh: 0, solarKWh: solar === null ? null : 1,
      importCost: 0, exportRevenue: 0, netCost: 0, selfConsumptionPct: solar, selfSufficiencyPct: 0,
      gasUsage: gas, gasCost: gas,
    } as EnergyStats;
  }

  private async ensureEnergyStats(period: EnergyStatsPeriod): Promise<void> {
    const cfg = this.config;
    if (!cfg) return;
    const cached = this.energyStats.get(period);
    if (cached && Date.now() - cached.fetchedAt < HISTORY_TTL_MS) return;
    const existing = this.energyStatsInFlight.get(period);
    if (existing) return existing;

    const task = (async () => {
      const value = cfg.demo ? demoEnergyStats(period) : this._hass ? await fetchEnergyStats(this._hass, cfg, period, cfg.pricing) : null;
      if (this.config !== cfg) return; // reconfigured in the meantime
      this.energyStats.set(period, { value, fetchedAt: Date.now() });
      this.refreshOpenPopup('home');
      if (period === 'today' && cfg.nodes.some((n) => n.type === 'gas')) {
        for (const gas of cfg.nodes.filter((n) => n.type === 'gas')) this.refreshOpenPopup(gas.id);
        this.scheduleUpdate();
      }
    })();
    this.energyStatsInFlight.set(period, task);
    try { await task; } finally {
      if (this.energyStatsInFlight.get(period) === task) this.energyStatsInFlight.delete(period);
    }
  }

  private diagnosticRows(node: EnergyNode): PopupModel['diagnostics'] | undefined {
    const report = this.computed?.diagnostics;
    if (!report) return undefined;
    const lang = this.language;
    const issues: DiagnosticItem[] = node.groupMembers?.length
      ? node.groupMembers.flatMap((id) => report.byNode.get(id) ?? [])
      : [...(report.byNode.get(node.id) ?? [])];
    const rows: PopupRow[] = issues.map((item) => ({
      label: t(item.labelKey, lang),
      value: item.descendantIds?.length
        ? (() => {
            const names = item.descendantIds.map((id) => (this.displayNodes.length ? this.displayNodes : this.config!.nodes).find((n) => n.id === id)?.name ?? id);
            return names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} +${names.length - 3}`;
          })()
        : item.minutes !== undefined
          ? `${Math.round(item.minutes)} ${t('minutes_short', lang)}`
          : item.watts !== undefined
            ? `${item.watts < 0 ? '−' : ''}${formatPower(item.watts, this.config!.powerFormat, lang)}`
            : item.detail ?? t('diag_attention', lang),
    }));

    if (node.role === 'home' && report.unmeteredConsumptionWatts !== null) {
      const watts = report.unmeteredConsumptionWatts;
      rows.push({
        label: t(watts >= 0 ? 'diag_unmetered_consumption' : 'diag_consumers_over_home', lang),
        value: `${watts < 0 ? '−' : ''}${formatPower(watts, this.config!.powerFormat, lang)}`,
      });
    }

    const severity = highestSeverity(issues);
    if (rows.length === 0) {
      return { severity: 'ok', rows: [], message: t('diag_no_issues', lang) };
    }
    return { severity: severity ?? 'info', rows };
  }

  private derivedL1Key(node: EnergyNode): string {
    return `__derived_l1__${node.id}`;
  }

  /** Live L1 fallback for meters (notably HomeWizard P1) that expose total + L2 + L3 only. */
  private derivedLiveL1(node: EnergyNode, totalWatts: number | null): number | null {
    if (node.type !== 'grid' || node.config.phase_l1_power_entity) return null;
    const l2Id = node.config.phase_l2_power_entity;
    const l3Id = node.config.phase_l3_power_entity;
    if (!l2Id || !l3Id || !this._hass) return null;
    const read = (id: string): number | null => {
      const entity = this._hass?.states[id];
      if (!entity || entity.state === 'unknown' || entity.state === 'unavailable') return null;
      const value = parsePower(entity.state, entity.attributes?.unit_of_measurement);
      if (value === null) return null;
      return node.invert ? -value : value;
    };
    return deriveL1Power(totalWatts, read(l2Id), read(l3Id));
  }

  private phasePopupModel(node: EnergyNode, totalHistory: HistoryState): PopupModel['phases'] | undefined {
    const cfg = this.config;
    if (!cfg || node.type !== 'grid') return undefined;

    const ids = [
      node.config.phase_l1_power_entity,
      node.config.phase_l2_power_entity,
      node.config.phase_l3_power_entity,
    ];
    const hasConfiguredPhases = ids.some(Boolean);
    if (!cfg.demo && !hasConfiguredPhases) return undefined;

    const labels = ['L1', 'L2', 'L3'] as const;
    const classes = ['phase-l1', 'phase-l2', 'phase-l3'] as const;
    const demoSeries = cfg.demo && totalHistory.kind === 'ready'
      ? this.demoPhaseHistory(totalHistory)
      : undefined;
    const series = labels.map((label, index) => {
      const key = ids[index] ?? (index === 0 && ids[1] && ids[2] ? this.derivedL1Key(node) : undefined);
      return {
        label,
        cssClass: classes[index]!,
        history: demoSeries?.[index] ?? (key ? (this.phaseHistory.get(key) ?? { kind: 'loading' as const }) : { kind: 'none' as const }),
      };
    });

    return {
      enabled: this.phaseGraphEnabled.has(node.id),
      series,
      onToggle: (enabled: boolean) => {
        if (enabled) this.phaseGraphEnabled.add(node.id);
        else this.phaseGraphEnabled.delete(node.id);
        if (enabled && !cfg.demo) void this.ensureHistoryBundle();
        this.refreshOpenPopup(node.id);
      },
    };
  }

  /** Demo-fasen zijn bewust niet exact gelijk verdeeld, zodat de 3-lijnsgrafiek zichtbaar te testen is. */
  private demoPhaseHistory(total: Extract<HistoryState, { kind: 'ready' }>): HistoryState[] {
    const factors = [0.38, 0.33, 0.29];
    return factors.map((factor, phase) => ({
      kind: 'ready' as const,
      start: total.start,
      end: total.end,
      points: total.points.map((point, index) => ({
        t: point.t,
        v: point.v * factor * (1 + 0.12 * Math.sin(index / 7 + phase * 1.9)),
      })),
    }));
  }

  private async ensureTodayGridBalance(): Promise<void> {
    const cfg = this.config;
    if (!cfg || cfg.pricing.mode === 'none') return;
    if (this.todayGridBalance && Date.now() - this.todayGridBalance.fetchedAt < HISTORY_TTL_MS) return;
    if (this.todayGridBalanceInFlight) return this.todayGridBalanceInFlight;

    const grid = cfg.nodes.find((n) => n.type === 'grid');
    if (!grid) return;
    const importEnergyEntity = grid.config.energy_import_entity;
    const exportEnergyEntity = grid.config.energy_export_entity;
    if (!cfg.demo && !importEnergyEntity && !exportEnergyEntity) return;

    const task = (async () => {
      let balance: number | null = null;
      if (cfg.demo) balance = -2.18;
      else if (this._hass) {
        // Zelfde bron als "vandaag" in de Woning-popup (statistieken, T1/T2), met de oude berekening als terugval.
        await this.ensureEnergyStats('today');
        const today = this.energyStats.get('today')?.value;
        if (today?.netCost !== null && today?.netCost !== undefined) balance = -today.netCost;
        else balance = (await fetchTodayGridFinancials(this._hass, importEnergyEntity, exportEnergyEntity, cfg.pricing))?.balance ?? null;
      }
      if (this.config !== cfg) return;
      this.todayGridBalance = { value: balance, fetchedAt: Date.now() };
      this.refreshOpenPopup(grid.id);
    })();
    this.todayGridBalanceInFlight = task;
    try { await task; } finally {
      if (this.todayGridBalanceInFlight === task) this.todayGridBalanceInFlight = undefined;
    }
  }

  private async ensureHistory(nodeId: string): Promise<void> {
    const cfg = this.config;
    const node = (this.displayNodes.length ? this.displayNodes : cfg?.nodes ?? []).find((n) => n.id === nodeId);
    if (!cfg || !node) return;

    const cached = this.history.get(nodeId);
    if (cached && Date.now() - cached.fetchedAt < HISTORY_TTL_MS) return;

    if (cfg.demo) {
      this.loadDemoHistoryBundle();
      return;
    }

    // Een sessie-cache kan een popup onmiddellijk vullen, ook na navigeren/refreshen.
    const restored = this.readHistorySession(node);
    if (restored) {
      this.history.set(node.id, restored);
      this.refreshOpenPopup(node.id);
      return;
    }

    await this.ensureHistoryBundle();
  }

  /**
   * Eén gezamenlijke history-call voor alle vermogenssensoren van de kaart. Daarna worden
   * alle nodes op dezelfde 96 tijdstippen opnieuw berekend met exact dezelfde flowlogica als live.
   * Daardoor krijgt ook een berekende Woning-node een echte 24-uursgrafiek.
   */
  private async ensureHistoryBundle(): Promise<void> {
    const cfg = this.config;
    if (!cfg || cfg.demo || !this._hass?.callApi) return;
    if (this.historyBundleFetchedAt && Date.now() - this.historyBundleFetchedAt < HISTORY_TTL_MS) return;
    if (this.historyBundleInFlight) return this.historyBundleInFlight;

    const task = this.loadHistoryBundle();
    this.historyBundleInFlight = task;
    try {
      await task;
    } finally {
      if (this.historyBundleInFlight === task) this.historyBundleInFlight = undefined;
    }
  }

  private historyEntityIds(): string[] {
    const cfg = this.config;
    if (!cfg) return [];
    const ids = new Set<string>();
    for (const node of cfg.nodes) {
      const c = node.config;
      for (const id of [
        c.power_entity,
        c.production_entity,
        c.charge_power_entity,
        c.discharge_power_entity,
        c.phase_l1_power_entity,
        c.phase_l2_power_entity,
        c.phase_l3_power_entity,
        c.soc_entity,
      ]) {
        if (typeof id === 'string' && id) ids.add(id);
      }
    }
    for (const conn of cfg.connections) if (conn.entity) ids.add(conn.entity);
    return [...ids];
  }

  private async loadHistoryBundle(): Promise<void> {
    const cfg = this.config;
    const hass = this._hass;
    if (!cfg || !hass?.callApi) return;

    const entityIds = this.historyEntityIds();
    if (entityIds.length === 0) {
      for (const node of (this.displayNodes.length ? this.displayNodes : cfg.nodes)) this.storeHistory(node, { kind: 'none' });
      this.historyBundleFetchedAt = Date.now();
      return;
    }

    try {
      const end = Date.now();
      const hours = cfg.historyBar.hours;
      const buckets = historyBuckets(hours);
      const start = end - hours * 3_600_000;
      const raw = await fetchSeriesBatch(hass, entityIds, hours, end);
      if (this.config !== cfg) return;
      const series = new Map<string, Map<number, number>>();
      const timeline = Array.from({ length: buckets }, (_, i) => start + ((end - start) * i) / (buckets - 1));

      for (const id of entityIds) {
        const points = bucketize(raw.get(id) ?? [], start, end, buckets);
        series.set(id, new Map(points.map((p) => [p.t, p.v])));
      }

      // Bewaar de drie netfasen apart. De normale node-history blijft het totale netvermogen tonen;
      // de popup kan optioneel naar deze drie losse reeksen omschakelen.
      const grid = cfg.nodes.find((n) => n.type === 'grid');
      if (grid) {
        for (const id of [grid.config.phase_l1_power_entity, grid.config.phase_l2_power_entity, grid.config.phase_l3_power_entity]) {
          if (!id) continue;
          let points = bucketize(raw.get(id) ?? [], start, end, buckets);
          if (grid.invert) points = points.map((point) => ({ ...point, v: -point.v }));
          this.phaseHistory.set(id, points.length >= 2 ? { kind: 'ready', points, start, end } : { kind: 'none' });
        }
      }

      const historyNodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
      const perNode = new Map<string, HistoryPoint[]>(historyNodes.map((n) => [n.id, []]));
      for (const time of timeline) {
        const states: Hass['states'] = {};
        for (const id of entityIds) {
          const value = series.get(id)?.get(time);
          if (value === undefined) continue;
          states[id] = { state: String(value), attributes: { unit_of_measurement: 'W' } };
        }
        const historicalHass: Hass = { states, language: hass.language, locale: hass.locale };
        const readings = new Map<string, NodeReading>();
        for (const node of cfg.nodes) if (node.role !== 'home') readings.set(node.id, readNode(node, historicalHass));
        applyBackupReadings(cfg.nodes, cfg.connections, readings, false);
        const flows = computeFlows(cfg.nodes, cfg.connections, readings, historicalHass);
        const home = cfg.nodes.find((n) => n.role === 'home');
        if (home) {
          const measured = !!home.config.power_entity;
          readings.set(home.id, measured ? readNode(home, historicalHass) : computeHomeReading(home, cfg.nodes, cfg.connections, flows));
        }
        applyGroupReadings(cfg.groups, this.groupNodes, readings);
        for (const node of historyNodes) {
          const watts = readings.get(node.id)?.watts;
          if (typeof watts === 'number') perNode.get(node.id)?.push({ t: time, v: watts });
        }
      }

      this.socHistory.clear();
      for (const node of cfg.nodes) {
        const socId = node.config.soc_entity;
        if (node.type !== 'battery' || !socId) continue;
        const socPoints = bucketize(raw.get(socId) ?? [], start, end, buckets);
        if (socPoints.length >= 2) this.socHistory.set(node.id, socPoints);
      }

      const fetchedAt = Date.now();
      for (const node of historyNodes) {
        const points = perNode.get(node.id) ?? [];
        this.storeHistory(node, points.length >= 2 ? { kind: 'ready', points, start, end } : { kind: 'none' }, fetchedAt);
      }

      // Sommige meters (o.a. HomeWizard P1) publiceren totaal + L2 + L3, maar geen losse L1.
      // Leid L1 dan historisch af als totaal − L2 − L3, zodat de driefasegrafiek toch compleet is.
      if (grid && !grid.config.phase_l1_power_entity && grid.config.phase_l2_power_entity && grid.config.phase_l3_power_entity) {
        const total = this.history.get(grid.id)?.state;
        const l2 = this.phaseHistory.get(grid.config.phase_l2_power_entity);
        const l3 = this.phaseHistory.get(grid.config.phase_l3_power_entity);
        if (total?.kind === 'ready' && l2?.kind === 'ready' && l3?.kind === 'ready') {
          const points = deriveL1History(total.points, l2.points, l3.points);
          this.phaseHistory.set(this.derivedL1Key(grid), points.length >= 2 ? { kind: 'ready', points, start, end } : { kind: 'none' });
        } else {
          this.phaseHistory.set(this.derivedL1Key(grid), { kind: 'none' });
        }
      }
      this.historyBundleFetchedAt = fetchedAt;
    } catch {
      if (this.config !== cfg) return;
      const fetchedAt = Date.now();
      for (const node of cfg.nodes) if (!this.history.has(node.id)) this.storeHistory(node, { kind: 'none' }, fetchedAt);
      const grid = cfg.nodes.find((n) => n.type === 'grid');
      if (grid) for (const id of [grid.config.phase_l1_power_entity, grid.config.phase_l2_power_entity, grid.config.phase_l3_power_entity]) {
        if (id) this.phaseHistory.set(id, { kind: 'none' });
      }
      if (grid && !grid.config.phase_l1_power_entity && grid.config.phase_l2_power_entity && grid.config.phase_l3_power_entity) this.phaseHistory.set(this.derivedL1Key(grid), { kind: 'none' });
      this.historyBundleFetchedAt = fetchedAt;
      if (grid) this.refreshOpenPopup(grid.id);
    }
  }

  private storeHistory(node: EnergyNode, state: HistoryState, fetchedAt: number = Date.now()): void {
    this.history.set(node.id, { state, fetchedAt });
    this.writeHistorySession(node, state, fetchedAt);
    this.updateReplayControls();
    this.refreshOpenPopup(node.id);
  }

  private refreshOpenPopup(nodeId: string): void {
    if (this.openNodeId !== nodeId || !this.popup.isOpen) return;
    const model = this.popupModel(nodeId);
    if (model) this.popup.update(model);
  }

  /**
   * Start de gezamenlijke historie direct op de achtergrond zodra de kaart zichtbaar is.
   * Home Assistant zet `hass` zeer vaak opnieuw (bij iedere state-update). Daarom mag een
   * geplande preload hier niet telkens worden geannuleerd en opnieuw gestart: bij snel
   * wijzigende vermogenssensoren zou de history-call anders eindeloos uitgesteld worden.
   */
  private scheduleHistoryPreload(): void {
    const cfg = this.config;
    if (!cfg || cfg.demo || !this.isConnected || !this._hass?.callApi || document.hidden) return;
    if (this.preloadTimer !== undefined || this.historyBundleInFlight) return;
    if (this.historyBundleFetchedAt && Date.now() - this.historyBundleFetchedAt < HISTORY_TTL_MS) return;

    // Vul eerst alle nog geldige sessiecaches terug. Daardoor zijn popups na een dashboard-
    // navigatie of refresh direct bruikbaar, terwijl een eventuele netwerkrefresh parallel volgt.
    this.restoreHistorySessionCache();

    this.preloadTimer = window.setTimeout(() => {
      this.preloadTimer = undefined;
      void this.ensureHistoryBundle();
    }, HISTORY_PRELOAD_DELAY_MS);
  }

  /** Herstelt in één keer de bestaande 5-minuten-cache voor alle nodes. */
  private restoreHistorySessionCache(): void {
    const cfg = this.config;
    if (!cfg) return;
    const nodes = [...cfg.nodes, ...this.groupNodes.values()];
    for (const node of nodes) {
      const current = this.history.get(node.id);
      if (current && Date.now() - current.fetchedAt < HISTORY_TTL_MS) continue;
      const restored = this.readHistorySession(node);
      if (restored) this.history.set(node.id, restored);
    }
  }

  private cancelHistoryPreload(): void {
    if (this.preloadTimer !== undefined) {
      window.clearTimeout(this.preloadTimer);
      this.preloadTimer = undefined;
    }
  }

  private historySessionKey(node: EnergyNode): string | undefined {
    const entityId = node.config.power_entity ?? node.config.production_entity;
    if (entityId) return `${HISTORY_SESSION_PREFIX}${entityId}|${node.invert ? '1' : '0'}|${this.config?.historyBar.hours ?? 24}`;

    // Berekende nodes (zoals Woning of een ongemeten backup) zijn afhankelijk van de hele flow-config.
    // Een compacte configuratiesignatuur voorkomt dat een oude cache bij een andere setup wordt hergebruikt.
    const cfg = this.config;
    if (!cfg) return undefined;
    const signature = cfg.nodes
      .map((n) => [n.id, n.config.power_entity, n.config.production_entity, n.config.charge_power_entity, n.config.discharge_power_entity, n.invert])
      .concat(cfg.connections.map((c) => [c.id, c.from, c.to, c.entity, c.invert]))
      .concat(cfg.groups.map((g) => [g.id, g.display, g.name, g.icon, ...g.memberIds]))
      .map((x) => x.join(':'))
      .join('|');
    let hash = 2166136261;
    for (let i = 0; i < signature.length; i++) hash = Math.imul(hash ^ signature.charCodeAt(i), 16777619);
    return `${HISTORY_SESSION_PREFIX}computed:${node.id}:${(hash >>> 0).toString(36)}:${cfg.historyBar.hours}`;
  }

  private readHistorySession(node: EnergyNode): { state: HistoryState; fetchedAt: number } | undefined {
    const key = this.historySessionKey(node);
    if (!key) return undefined;
    try {
      const raw = window.sessionStorage?.getItem(key);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as { state?: HistoryState; fetchedAt?: number };
      if (!parsed.state || typeof parsed.fetchedAt !== 'number' || Date.now() - parsed.fetchedAt >= HISTORY_TTL_MS) {
        window.sessionStorage?.removeItem(key);
        return undefined;
      }
      return { state: parsed.state, fetchedAt: parsed.fetchedAt };
    } catch {
      return undefined;
    }
  }

  private writeHistorySession(node: EnergyNode, state: HistoryState, fetchedAt: number): void {
    if (state.kind !== 'ready') return;
    const key = this.historySessionKey(node);
    if (!key) return;
    try {
      window.sessionStorage?.setItem(key, JSON.stringify({ state, fetchedAt }));
    } catch {
      // Opslag kan uitgeschakeld of vol zijn; de geheugen-cache blijft dan gewoon werken.
    }
  }

  /**
   * Demo-history wordt in één batch opgebouwd met exact dezelfde tijdas voor alle zichtbare nodes.
   * Dit voorkomt dat de replay-range leeg raakt doordat afzonderlijk opgebouwde demo-series net
   * verschillende start-/eindtijden hebben. Dezelfde batch voedt ook de gewone popup-grafieken.
   */
  private loadDemoHistoryBundle(): void {
    const cfg = this.config;
    if (!cfg?.demo) return;

    const nodes = this.displayNodes.length ? this.displayNodes : cfg.nodes;
    const now = Date.now();
    const span = cfg.historyBar.hours * 3_600_000;
    const start = now - span;
    const nowT = DEMO_OFFSET_S + (performance.now() - this.demoStart) / 1000;
    const samples = historyBuckets(cfg.historyBar.hours);
    const perNode = new Map<string, HistoryPoint[]>(nodes.map((node) => [node.id, []]));
    const home = cfg.nodes.find((node) => node.role === 'home');

    for (let i = 0; i < samples; i++) {
      const tSeconds = nowT - 240 + (240 * i) / (samples - 1);
      const timestamp = start + (span * i) / (samples - 1);
      const readings = demoReadings(cfg.nodes, tSeconds);
      applyBackupReadings(cfg.nodes, cfg.connections, readings, true);

      const sourceFlows = computeFlows(cfg.nodes, cfg.connections, readings, undefined, { ignoreEntities: true });
      if (home) readings.set(home.id, computeHomeReading(home, cfg.nodes, cfg.connections, sourceFlows));
      applyGroupReadings(cfg.groups, this.groupNodes, readings);

      for (const node of nodes) {
        const watts = readings.get(node.id)?.watts;
        if (typeof watts === 'number') perNode.get(node.id)?.push({ t: timestamp, v: watts });
      }
    }

    const fetchedAt = Date.now();
    for (const node of nodes) {
      const points = perNode.get(node.id) ?? [];
      this.storeHistory(node, points.length >= 2 ? { kind: 'ready', points, start, end: now } : { kind: 'none' }, fetchedAt);
    }
    this.historyBundleFetchedAt = fetchedAt;
    this.updateReplayControls();
  }

}

/** Namen boven Home komen boven de node; in de rechte layout staan Home en backup (lijnen boven en onder) ernaast. */
function labelPositionFor(node: EnergyNode, y: number, homeY: number, straight: boolean): 'below' | 'above' | 'side' {
  if (straight && (node.role === 'home' || node.type === 'backup')) return 'side';
  return y < homeY - 1 ? 'above' : 'below';
}

export { ConfigError };
