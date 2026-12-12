import { computed } from "@preact/signals";
import { h } from "preact";
import { C, renderRootChildren, type TreeNode } from "./bridge.ts";
import { change, count, percent, SPANS } from "./format.ts";
import { fill, tr } from "./i18n.ts";
import { BRAND, ICON } from "./icons.ts";
import {
  buckets,
  canNotchActivity,
  canNotchTransfer,
  canOpenSettings,
  canShare,
  cfg,
  configured,
  copyShortLink,
  dashboardURL,
  editLink,
  handleTransferDrop,
  launchRefresh,
  linkDraft,
  linkState,
  loading,
  notchResult,
  openHostSettings,
  sessionBase,
  setRange,
  shareShortLink,
  shortenLink,
  site,
  type NotchShortenResult,
  type RankRow,
  type SiteState,
} from "./state.ts";

const K = {
  muted: "textMuted",
  faint: "textMuted",
  hover: "surfaceHover",
  press: "surfacePressed",
  up: "success",
  down: "danger",
  viewsBar: "accentSubtle",
  accent: "accent",
  text: "text",
} as const;

const GUT = 16;
const PANEL_W = 360;

export interface MetricCell {
  label: string;
  value: string;
  cur: number;
  prev: number;
  worse?: boolean;
}

const TX = (text: string | number, props?: Record<string, unknown>) =>
  C("Text", props ?? {}, String(text));

interface IconElProps {
  name?: string;
  svg?: string;
  size?: number;
  color?: string;
  label?: string;
  tip?: string;
}

function IconEl(props: IconElProps) {
  const size = props.size || 14;
  return C("Icon", {
    ...(props.name ? { name: props.name } : { svg: props.svg }),
    fontSize: size,
    width: size,
    height: size,
    shrink: 0,
    ...(props.color ? { textColor: props.color } : {}),
    label: props.label,
    tooltip: props.tip,
  });
}

const skeleton = (w: number, hgt: number, extra?: Record<string, unknown>) =>
  C("Box", { width: w, height: hgt, radius: 4, background: K.hover, ...extra });

interface IconButtonProps {
  k: string;
  name: string;
  label: string;
  tip?: string;
  busy?: boolean;
  onClick: () => void;
}

function IconButton(props: IconButtonProps) {
  const icon = props.busy
    ? C("Icon", {
        name: props.name,
        fontSize: 15,
        width: 15,
        height: 15,
        shrink: 0,
        textColor: K.muted,
        label: props.label,
        keyframes: {
          duration: 900,
          repeat: -1,
          ease: "linear",
          frames: [
            { at: 0, rotate: 0 },
            { at: 1, rotate: 360 },
          ],
        },
      })
    : C(IconEl, { name: props.name, size: 15, color: K.muted });
  return C(
    "Column",
    {
      width: 28,
      height: 28,
      center: true,
      radius: 7,
      label: props.label,
      tooltip: props.tip || props.label,
      cursor: "pointer",
      hover: { background: K.hover },
      pressed: { background: K.press },
      onClick: props.onClick,
      key: props.k,
    },
    icon,
  );
}

interface DeltaProps {
  cur: number;
  prev: number;
  size?: number;
  worse?: boolean;
}

function Delta(props: DeltaProps) {
  const [fraction, ok] = change(props.cur, props.prev);
  const base = {
    gap: 1,
    alignItems: "center",
    fontSize: props.size || 11,
    fontWeight: 500,
    fontFeatures: "tnum",
  };
  if (!ok && props.cur === 0) return C("Row", { ...base, textColor: K.faint }, TX("—"));
  if (!ok) return C("Row", { ...base, textColor: K.faint }, TX(tr("new"), { noWrap: true }));
  if (Math.abs(fraction) < 0.005) return C("Row", { ...base, textColor: K.muted }, TX("0%"));
  const good = fraction > 0 !== Boolean(props.worse);
  return C(
    "Row",
    {
      ...base,
      textColor: good ? K.up : K.down,
      label: fill(tr(fraction > 0 ? "up {p}" : "down {p}"), { p: percent(fraction) }),
    },
    C(IconEl, { name: fraction > 0 ? ICON.up : ICON.down, size: 10 }),
    TX(percent(fraction), { noWrap: true }),
  );
}

function rangeChanged(value: string): void {
  setRange(SPANS.findIndex((span) => span.label === value));
}

function Header() {
  const url = dashboardURL();
  return C(
    "Column",
    { gap: 0 },
    C(
      "Row",
      { padding: [12, 12, 8, GUT], gap: 4 },
      C("Segmented", {
        key: "range",
        options: SPANS.map((span) => span.label),
        value: SPANS[cfg.value.range].label,
        label: tr("Range"),
        onChange: rangeChanged,
      }),
      C("Spacer"),
      C(IconButton, {
        k: "refresh",
        name: ICON.refresh,
        label: tr("Refresh"),
        busy: loading.value > 0,
        onClick: launchRefresh,
      }),
      url
        ? C(IconButton, {
            k: "open",
            name: ICON.external,
            label: tr("Open in Sink"),
            tip: url,
            onClick: () => $metrix.openURL(url),
          })
        : null,
    ),
    C("Divider"),
  );
}

interface ProblemProps {
  title: string;
  detail: string;
}

function Problem(props: ProblemProps) {
  return C(
    "Column",
    { grow: 1, center: true, gap: 8, padding: [24, 32] },
    C(IconEl, { name: ICON.alert, size: 22, color: K.down }),
    TX(props.title, { fontSize: 14, fontWeight: 600, textAlign: "center" }),
    TX(props.detail, { fontSize: 12, textColor: K.muted, textAlign: "center", lineHeight: 1.35 }),
    C(
      "Row",
      { gap: 8, margin: [6, 0, 0, 0] },
      C("Button", { key: "retry", onClick: launchRefresh }, tr("Try again")),
      canOpenSettings.value
        ? C("Button", { key: "open-settings", onClick: openHostSettings }, tr("Open Settings"))
        : null,
    ),
  );
}

function metricCells(s: SiteState): MetricCell[] {
  const { cur, prev } = s;
  return [
    { label: tr("Visits"), value: count(cur.visits), cur: cur.visits, prev: prev.visits },
    { label: tr("Visitors"), value: count(cur.visitors), cur: cur.visitors, prev: prev.visitors },
    { label: tr("Referrers"), value: count(cur.referers), cur: cur.referers, prev: prev.referers },
  ];
}

const siteMetrics = computed(() => metricCells(site.value));

function metricsGrid(s: SiteState) {
  const cells = siteMetrics.value;
  return C(
    "Grid",
    { columns: 3, fillWidth: true, minWidth: 0, gapX: 12, gapY: 18 },
    cells.map((cell) =>
      C(
        "Column",
        { gap: 3, minWidth: 0, fillWidth: true, key: cell.label },
        TX(cell.label, {
          fontSize: 11,
          textColor: K.muted,
          singleLine: true,
          minWidth: 0,
          shrink: 1,
        }),
        !s.loaded
          ? [skeleton(48, 16, { margin: [2, 0] }), skeleton(28, 9)]
          : [
              TX(cell.value, {
                fontSize: 17,
                fontWeight: 600,
                fontFeatures: "tnum",
                singleLine: true,
                minWidth: 0,
                letterSpacing: -0.2,
              }),
              C(Delta, { cur: cell.cur, prev: cell.prev }),
            ],
      ),
    ),
  );
}

const legend = (color: string, label: string) =>
  C(
    "Row",
    { gap: 5, alignItems: "center" },
    C("Box", { width: 8, height: 8, radius: 2, background: color }),
    TX(label, { noWrap: true }),
  );

interface ChartSeriesSpec {
  name: string;
  key: "visits" | "visitors";
  color: string;
}

interface DetailChartProps {
  s: SiteState;
  hourly: string;
  daily: string;
  series: ChartSeriesSpec[];
}

function DetailChart(props: DetailChartProps) {
  const s = props.s;
  const bks = buckets.value;
  if (bks.length === 0 || props.series.some((spec) => s[spec.key].length !== bks.length)) {
    return C("Box", { height: 172, radius: 8, background: K.hover });
  }
  const many = props.series.length > 1;
  return C(
    "Column",
    { gap: 8 },
    many
      ? C(
          "Row",
          { gap: 12, fontSize: 11, textColor: K.muted },
          ...props.series
            .slice()
            .reverse()
            .map((spec) => legend(spec.color, spec.name)),
          C("Spacer"),
        )
      : null,
    C("Chart", {
      type: "bar",
      xKind: "time",
      height: many ? 150 : 172,
      fillWidth: true,
      minWidth: 0,
      hover: true,
      label: tr(SPANS[cfg.value.range].hours ? props.hourly : props.daily),
      series: props.series.map((spec) => ({
        name: spec.name,
        color: spec.color,
        points: bks.map((bucket, index) => ({ x: bucket.getTime(), y: s[spec.key][index] })),
      })),
    }),
  );
}

interface BreakdownProps {
  k: string;
  title: string;
  unit: string;
  icon: string;
  rows: RankRow[] | null;
}

function Breakdown(props: BreakdownProps) {
  const rows = props.rows;
  return C(
    "Column",
    { gap: 4, key: props.k },
    C(
      "Row",
      {
        gap: 6,
        alignItems: "center",
        fontSize: 12,
        fontWeight: 500,
        textColor: K.faint,
        padding: [0, 0, 2, 0],
      },
      C(IconEl, { name: props.icon, size: 13 }),
      TX(props.title, { grow: 1 }),
      TX(props.unit),
    ),
    rows === null
      ? [0, 1, 2].map((i) =>
          C("Row", { key: i, height: 26, alignItems: "center" }, skeleton(160 - i * 36, 10)),
        )
      : rows.length === 0
        ? TX("—", { fontSize: 12, textColor: K.faint, padding: [4, 8] })
        : rows.map((row, i) => {
            const topY = Math.max(Number(rows[0].y) || 0, 1);
            const share = Math.max(0, Math.min(100, ((Number(row.y) || 0) / topY) * 100));
            return C(
              "Box",
              { key: i, height: 26 },
              C("Box", {
                absolute: true,
                top: 0,
                bottom: 0,
                left: 0,
                widthPercent: share,
                radius: 5,
                background: K.accent,
                opacity: 0.1,
              }),
              C(
                "Row",
                { fill: true, padding: [0, 8], gap: 8, alignItems: "center", fontSize: 12 },
                TX(String(row.x || tr("Unknown")), {
                  singleLine: true,
                  minWidth: 0,
                  grow: 1,
                  shrink: 1,
                  tooltip: String(row.x),
                }),
                TX(count(row.y), { fontFeatures: "tnum", textColor: K.muted, noWrap: true }),
              ),
            );
          }),
  );
}

function LinkComposer() {
  const st = linkState.value;
  const busy = st.phase === "busy";
  const copied = st.phase === "copied";
  const hasResult = Boolean(st.result);
  return C(
    "Column",
    { gap: 6, padding: [12, GUT, 0, GUT], shrink: 0 },
    C(
      "Row",
      { gap: 8, alignItems: "center" },
      C("TextInput", {
        key: "shorten-url",
        label: tr("URL to shorten"),
        placeholder: tr("Paste a URL"),
        value: linkDraft.value,
        grow: 1,
        minWidth: 0,
        disabled: busy,
        onChange: editLink,
        onSubmit: () => {
          void shortenLink();
        },
      }),
      C(
        "PrimaryButton",
        {
          key: "shorten-button",
          width: 30,
          height: 30,
          padding: 0,
          radius: 7,
          center: true,
          shrink: 0,
          disabled: busy,
          label: hasResult ? tr("Copy short link") : tr("Shorten URL"),
          tooltip: copied
            ? tr("Copied")
            : hasResult
              ? tr("Copy short link")
              : tr("Shorten and copy"),
          onClick: () => {
            void shortenLink();
          },
        },
        C("Icon", {
          name: busy ? ICON.refresh : copied ? ICON.check : ICON.link,
          width: 16,
          height: 16,
          fontSize: 16,
          ...(busy
            ? {
                keyframes: {
                  duration: 900,
                  repeat: -1,
                  ease: "linear",
                  frames: [
                    { at: 0, rotate: 0 },
                    { at: 1, rotate: 360 },
                  ],
                },
              }
            : {}),
        }),
      ),
      hasResult && canShare.value
        ? C(IconButton, {
            k: "share-short-link",
            name: ICON.share,
            label: tr("Share short link"),
            tip: st.result,
            onClick: () => shareShortLink(st.result),
          })
        : null,
    ),
    st.error ? TX(st.error, { fontSize: 11, textColor: K.down, wrap: true }) : null,
  );
}

function SitePage() {
  const s = site.value;
  if (s.loaded && s.err && !s.statsAvailable && !s.seriesAvailable) {
    return [
      C(Header),
      C(LinkComposer),
      C(Problem, { title: tr("Couldn't load stats"), detail: s.err }),
    ];
  }
  return [
    C(Header),
    C(LinkComposer),
    C(
      "Scroll",
      {
        key: "detail",
        grow: 1,
        minHeight: 0,
        fillWidth: true,
        padding: [14, GUT, GUT, GUT],
        gap: 18,
      },
      C(
        "Row",
        { gap: 8, alignItems: "center" },
        TX(sessionBase().replace(/^https?:\/\//, ""), {
          fontSize: 17,
          fontWeight: 650,
          singleLine: true,
          minWidth: 0,
          shrink: 1,
        }),
      ),
      s.err
        ? C(
            "Row",
            { gap: 6, alignItems: "center", fontSize: 12, textColor: K.muted },
            C(IconEl, { name: ICON.alert, size: 14, color: K.down }),
            TX(s.err, { grow: 1, shrink: 1, minWidth: 0 }),
          )
        : null,
      !s.loaded || s.statsAvailable ? metricsGrid(s) : null,
      !s.loaded || s.seriesAvailable
        ? C(DetailChart, {
            s,
            hourly: "Visitors and visits by hour",
            daily: "Visitors and visits by day",
            series: [
              { name: tr("Visits"), key: "visits", color: K.viewsBar },
              { name: tr("Visitors"), key: "visitors", color: K.accent },
            ],
          })
        : null,
      C(Breakdown, {
        k: "links",
        title: tr("Links"),
        unit: tr("Visits"),
        icon: ICON.link,
        rows: s.links,
      }),
      C(Breakdown, {
        k: "referrers",
        title: tr("Referrers"),
        unit: tr("Visits"),
        icon: ICON.source,
        rows: s.referrers,
      }),
      C(Breakdown, {
        k: "countries",
        title: tr("Countries"),
        unit: tr("Visits"),
        icon: ICON.globe,
        rows: s.countries,
      }),
    ),
  ];
}

function Mark(props?: Record<string, unknown>) {
  return C(
    "Column",
    { width: 44, height: 44, center: true, shrink: 0, alignSelf: "start", ...props },
    C(IconEl, { svg: BRAND, size: 44, color: "text" }),
  );
}

function ConnectPage() {
  return C(
    "Column",
    { grow: 1, minHeight: 0, gap: 4, padding: [28, GUT, GUT, GUT] },
    C(Mark, { margin: [0, 0, 12, 0] }),
    TX(tr("Connect to Sink"), { fontSize: 17, fontWeight: 650 }),
    TX(tr("Add the instance URL and its site token in this dashboard's inputs."), {
      fontSize: 12,
      textColor: K.muted,
      lineHeight: 1.4,
    }),
    canOpenSettings.value
      ? C(
          "Row",
          { margin: [10, 0, 0, 0] },
          C(
            "Button",
            { key: "connect-open-settings", variant: "primary", onClick: openHostSettings },
            TX(tr("Open Settings")),
          ),
        )
      : null,
  );
}

function App() {
  return configured() ? C(SitePage) : C(ConnectPage);
}

export function panelTree(): TreeNode {
  const children = renderRootChildren(h(App, null));
  if (children.length === 0) {
    children.push({ type: "Text", props: { padding: 16 }, children: [tr("Loading Sink…")] });
  }
  return {
    type: "Column",
    props: {
      fontSize: 13,
      textColor: K.text,
      preferredWidth: PANEL_W,
      fill: true,
      minWidth: 0,
      minHeight: 0,
      safeArea: true,
      gap: 0,
      shortcuts: {
        "CmdOrCtrl+R": () => {
          if (configured()) launchRefresh();
        },
        "CmdOrCtrl+1": () => {
          if (configured()) setRange(0);
        },
        "CmdOrCtrl+2": () => {
          if (configured()) setRange(1);
        },
        "CmdOrCtrl+3": () => {
          if (configured()) setRange(2);
        },
        "CmdOrCtrl+4": () => {
          if (configured()) setRange(3);
        },
      },
    },
    children,
  };
}

interface WidgetData {
  title: string;
  ready: boolean;
  message: string;
  metrics: MetricCell[];
  values: number[];
  chart: "bar" | "line";
  ranks: RankRow[] | null;
  rankTitle: string;
  rankUnit: string;
  label?: string;
}

type WidgetChild = TreeNode | string | null | undefined | false | WidgetChild[];

function widgetNode(
  type: string,
  props: Record<string, unknown> = {},
  ...children: WidgetChild[]
): TreeNode {
  const flat: Array<TreeNode | string> = [];
  const push = (items: WidgetChild[]): void => {
    for (const item of items) {
      if (Array.isArray(item)) push(item);
      else if (item !== null && item !== undefined && item !== false) flat.push(item);
    }
  };
  push(children);
  return { type, props, children: flat };
}

const widgetText = (text: string | number, props: Record<string, unknown> = {}): TreeNode =>
  widgetNode("Text", { fontSize: 12, ...props }, String(text));

function widgetDelta(metric: MetricCell): TreeNode {
  const [fraction, comparable] = change(metric.cur, metric.prev);
  if (!comparable) {
    return widgetText(metric.cur === 0 ? "—" : tr("new"), { fontSize: 11, color: "secondary" });
  }
  if (Math.abs(fraction) < 0.005) return widgetText("0%", { fontSize: 11, color: "secondary" });
  const good = fraction > 0 !== Boolean(metric.worse);
  return widgetText(`${fraction > 0 ? "↑ " : "↓ "}${percent(Math.abs(fraction))}`, {
    fontSize: 11,
    fontWeight: 500,
    color: good ? "success" : "error",
  });
}

const widgetPrimary = (metric: MetricCell, label: string, size: number): TreeNode =>
  widgetNode(
    "Column",
    { gap: 2 },
    widgetText(metric.value, { fontSize: size, fontWeight: 700, maxLines: 1 }),
    widgetNode(
      "Row",
      { gap: 6, alignItems: "center" },
      widgetText(label, { fontSize: 11, color: "secondary", maxLines: 1 }),
      widgetDelta(metric),
    ),
  );

const widgetMetric = (metric: MetricCell): TreeNode =>
  widgetNode(
    "Column",
    { gap: 2 },
    widgetText(metric.label, { fontSize: 11, color: "secondary", maxLines: 1 }),
    widgetNode(
      "Row",
      { gap: 5, alignItems: "center" },
      widgetText(metric.value, { fontSize: 15, fontWeight: 600, maxLines: 1 }),
      widgetDelta(metric),
    ),
  );

function widgetTrend(values: number[], type: "bar" | "line", height?: number): TreeNode | null {
  if (!values || values.length < 2) return null;
  const step = Math.ceil(values.length / 60);
  const points: number[] = [];
  for (let i = 0; i < values.length; i += step) {
    points.push(values.slice(i, i + step).reduce((a, b) => a + (b || 0), 0));
  }
  return widgetNode("Chart", {
    type,
    ...(height ? { height } : {}),
    series: [{ color: Math.max(...points) > 0 ? "accent" : "secondary", points }],
  });
}

const widgetRanks = (title: string, unit: string, rows: RankRow[]): TreeNode =>
  widgetNode(
    "Column",
    { gap: 7 },
    widgetNode(
      "Row",
      { gap: 6 },
      widgetText(title, { fontSize: 11, fontWeight: 600, color: "secondary" }),
      widgetNode("Spacer"),
      widgetText(unit, { fontSize: 11, color: "secondary" }),
    ),
    rows
      .slice(0, 3)
      .map((row) =>
        widgetNode(
          "Row",
          { gap: 8 },
          widgetText(row.x || "/", { maxLines: 1 }),
          widgetNode("Spacer"),
          widgetText(count(row.y), { fontWeight: 600 }),
        ),
      ),
  );

export function widgetData(): WidgetData {
  const s = site.value;
  const base = sessionBase();
  return {
    title: base ? base.replace(/^https?:\/\//, "") : "Sink",
    ready: configured() && s.statsAvailable,
    message: !configured()
      ? tr("Open Sink to configure your account.")
      : s.err || tr("Loading statistics…"),
    metrics: siteMetrics.value,
    values: s.visits,
    chart: "bar",
    ranks: s.links,
    rankTitle: tr("Top links"),
    rankUnit: tr("Visits"),
  };
}

export function widgetSummary(family: "small" | "medium" | "large", d: WidgetData): TreeNode {
  const windows = $metrix.platform === "windows";
  const heading = widgetNode(
    "Row",
    { gap: 6, alignItems: "center" },
    widgetNode("Icon", { svg: BRAND, size: windows ? 14 : 22 }),
    widgetText(d.title, { fontSize: 13, fontWeight: 600, maxLines: 1 }),
    widgetNode("Spacer"),
    widgetText(SPANS[cfg.value.range].label, { fontSize: 11, fontWeight: 600, color: "secondary" }),
  );
  if (!d.ready) {
    return widgetNode(
      "Column",
      { gap: 0 },
      heading,
      widgetNode("Spacer"),
      widgetText(d.message, { color: "secondary", textAlign: "center" }),
      widgetNode("Spacer"),
    );
  }
  const [first, ...rest] = d.metrics;
  const label = d.label || first.label;
  const metrics = (list: MetricCell[], cell: (m: MetricCell) => TreeNode) =>
    widgetNode(
      "Grid",
      { columns: windows ? Math.max(1, Math.min(3, list.length)) : 3, gap: 12 },
      list.map(cell),
    );
  if (windows && family === "small") {
    return widgetNode(
      "Column",
      { gap: 8 },
      heading,
      widgetNode(
        "Row",
        { gap: 12, alignItems: "center" },
        widgetNode("Column", { gap: 3, width: 112 }, widgetPrimary(first, label, 28)),
        widgetTrend(d.values, d.chart),
      ),
    );
  }
  if (family === "small") {
    return widgetNode(
      "Column",
      { gap: 8 },
      heading,
      widgetNode("Column", { gap: 3 }, widgetPrimary(first, label, 30)),
      widgetTrend(d.values, d.chart),
    );
  }
  if (family === "medium" && !windows) {
    return widgetNode(
      "Column",
      { gap: 10 },
      heading,
      widgetNode(
        "Row",
        { gap: 16, alignItems: "end" },
        widgetNode("Column", { gap: 3, width: 124 }, widgetPrimary(first, label, 30)),
        widgetTrend(d.values, d.chart),
      ),
      metrics(rest.slice(0, 3), (m) =>
        widgetNode(
          "Column",
          { gap: 1 },
          widgetText(m.value, { fontSize: 13, fontWeight: 600, maxLines: 1 }),
          widgetText(m.label, { fontSize: 11, color: "secondary", maxLines: 1 }),
        ),
      ),
    );
  }
  return widgetNode(
    "Column",
    { gap: 12 },
    heading,
    widgetNode("Row", { gap: 8, alignItems: "end" }, widgetPrimary(first, label, 34)),
    widgetTrend(d.values, d.chart),
    metrics(rest.slice(0, family === "medium" ? 3 : 6), widgetMetric),
    family === "large" && d.ranks && d.ranks.length > 1
      ? widgetNode(
          "Column",
          { gap: 10 },
          widgetNode("Divider"),
          widgetRanks(d.rankTitle, d.rankUnit, d.ranks),
        )
      : null,
  );
}

const notchText = (text: string | number, props?: Record<string, unknown>): TreeNode =>
  widgetNode("Text", { fontSize: 12, singleLine: true, ...props }, String(text));

const notchMark = (size: number): TreeNode =>
  widgetNode("Icon", { svg: BRAND, width: size, height: size, fontSize: size, textColor: "text" });

function activeNotchResult(): NotchShortenResult | null {
  const res = notchResult.value;
  if (!res || res.expiresAt <= Date.now()) return null;
  return res;
}

function notchExpanded(res: NotchShortenResult | null): TreeNode {
  if (res) {
    if (res.phase === "busy") {
      return widgetNode(
        "Row",
        { gap: 8, padding: [12, 14], alignItems: "center", fillWidth: true },
        notchMark(18),
        notchText(tr("Shortening…"), { fontSize: 12, textColor: K.muted, grow: 1 }),
      );
    }
    if (res.phase === "error") {
      return widgetNode(
        "Row",
        { gap: 8, padding: [12, 14], alignItems: "center", fillWidth: true },
        widgetNode("Icon", {
          name: ICON.alert,
          width: 16,
          height: 16,
          fontSize: 16,
          textColor: K.down,
        }),
        notchText(res.error, { fontSize: 12, textColor: K.down, grow: 1, minWidth: 0 }),
      );
    }
    return widgetNode(
      "Column",
      { gap: 8, padding: [10, 14], fillWidth: true },
      widgetNode(
        "Row",
        { gap: 8, alignItems: "center", fillWidth: true },
        notchText(res.short.replace(/^https?:\/\//, ""), {
          fontSize: 13,
          fontWeight: 600,
          grow: 1,
          minWidth: 0,
        }),
        res.copied
          ? notchText(tr("Copied"), { fontSize: 11, fontWeight: 500, textColor: K.up })
          : null,
      ),
      widgetNode(
        "Row",
        { gap: 8, alignItems: "center", fillWidth: true },
        widgetNode(
          "Button",
          { key: "notch-copy", onClick: () => void copyShortLink(res.short) },
          tr("Copy"),
        ),
        canShare.value
          ? widgetNode(
              "Button",
              { key: "notch-share", onClick: () => shareShortLink(res.short) },
              tr("Share"),
            )
          : null,
        widgetNode(
          "Button",
          { key: "notch-open", onClick: () => $metrix.openURL(res.short) },
          tr("Open"),
        ),
      ),
    );
  }
  const day = site.value.day;
  return widgetNode(
    "Column",
    { gap: 6, padding: [12, 14], fillWidth: true },
    widgetNode(
      "Row",
      { gap: 8, alignItems: "center", fillWidth: true },
      notchMark(16),
      notchText(sessionBase().replace(/^https?:\/\//, "") || "Sink", {
        fontSize: 13,
        fontWeight: 600,
        grow: 1,
        minWidth: 0,
      }),
      configured() && day !== null
        ? notchText(
            fill(tr(day === 1 ? "{n} visit in 24 hours" : "{n} visits in 24 hours"), {
              n: count(day),
            }),
            {
              fontSize: 11,
              textColor: K.muted,
            },
          )
        : null,
    ),
    notchText(tr("Drop a URL here to shorten"), { fontSize: 11, textColor: K.muted }),
  );
}

export function notchTree() {
  const res = activeNotchResult();
  const day = site.value.day;
  const trailingText = res
    ? res.phase === "busy"
      ? "…"
      : res.phase === "error"
        ? "!"
        : res.copied
          ? tr("Copied")
          : tr("Copy")
    : configured() && day !== null
      ? count(day)
      : null;
  return {
    compact: {
      leading: notchMark(16),
      trailing:
        trailingText === null
          ? null
          : notchText(trailingText, {
              fontWeight: 600,
              fontFeatures: "tnum",
              textColor: res?.phase === "error" ? K.down : res?.phase === "done" ? K.up : "text",
            }),
    },
    minimal: notchMark(15),
    expanded: $metrix.outputs?.().notch === "expanded" ? notchExpanded(res) : undefined,
    ...(res && canNotchActivity.value
      ? { activity: { id: res.id, expiresAt: res.expiresAt } }
      : {}),
    ...(canNotchTransfer.value
      ? {
          transferFormats: ["text/uri-list", "text/plain"],
          onTransferDrop: handleTransferDrop,
        }
      : {}),
  };
}

export function trayTree() {
  const day = site.value.day;
  const on = configured() && day !== null;
  return {
    icon: `data:image/svg+xml,${encodeURIComponent(BRAND)}`,
    iconTemplate: true,
    title: on ? count(day) : "",
    tooltip: on
      ? fill(tr(day === 1 ? "{n} visit in 24 hours" : "{n} visits in 24 hours"), { n: count(day) })
      : "Sink",
    error: site.value.err,
    menu: [
      { label: tr("Open Sink"), onClick: () => $metrix.togglePanel() },
      { label: tr("Refresh"), onClick: launchRefresh },
    ],
  };
}
