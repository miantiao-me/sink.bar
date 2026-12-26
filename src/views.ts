import { computed, signal } from "@preact/signals";
import { h } from "preact";
import { C, renderRootChildren, type TreeNode } from "./bridge.ts";
import { change, count, formatClock, percent, SPANS } from "./format.ts";
import { fill, tr } from "./i18n.ts";
import { BRAND, ICON } from "./icons.ts";
import {
  baseInvalid,
  buckets,
  bumpClipboardEpoch,
  canNotchActivity,
  canNotchTransfer,
  canOpenSettings,
  canShare,
  cfg,
  chooseLink,
  configured,
  copyShortLink,
  dashboardURL,
  draftIsShort,
  editLink,
  handleTransferDrop,
  launchRefresh,
  linkDraft,
  linkState,
  loadedAt,
  loading,
  notchResult,
  openHostSettings,
  openSafeURL,
  selectedLink,
  sessionBase,
  setRange,
  shareShortLink,
  shortenLink,
  showDetails,
  site,
  type NotchShortenResult,
  type RankRow,
  type SiteState,
} from "./state.ts";

interface MediaQuery {
  matches: boolean;
  addEventListener?: (type: "change", handler: () => void) => void;
  removeEventListener?: (type: "change", handler: () => void) => void;
}

const matchMediaFn = (globalThis as { matchMedia?: (query: string) => MediaQuery }).matchMedia;
const appearance = matchMediaFn?.("(prefers-color-scheme: dark)");
const motionQuery = matchMediaFn?.("(prefers-reduced-motion: reduce)");
const dark = signal(Boolean(appearance?.matches));
const reducedMotion = signal(Boolean(motionQuery?.matches));

let mediaListening = false;
const onAppearanceChange = (): void => {
  if (!appearance) return;
  dark.value = appearance.matches;
  if (typeof $metrix !== "undefined") $metrix.invalidate();
};
const onMotionChange = (): void => {
  if (!motionQuery) return;
  reducedMotion.value = motionQuery.matches;
  if (typeof $metrix !== "undefined") $metrix.invalidate();
};

export function startMediaListeners(): void {
  if (mediaListening) return;
  mediaListening = true;
  if (appearance) {
    dark.value = appearance.matches;
    appearance.addEventListener?.("change", onAppearanceChange);
  }
  if (motionQuery) {
    reducedMotion.value = motionQuery.matches;
    motionQuery.addEventListener?.("change", onMotionChange);
  }
}

export function stopMediaListeners(): void {
  if (!mediaListening) return;
  mediaListening = false;
  appearance?.removeEventListener?.("change", onAppearanceChange);
  motionQuery?.removeEventListener?.("change", onMotionChange);
}

startMediaListeners();

const K = {
  get muted() {
    return dark.value ? "#b0b0ba" : "#52525c";
  },
  get faint() {
    return dark.value ? "#a8a8b3" : "#52525c";
  },
  get line() {
    return dark.value ? "#ffffff1a" : "#12121c18";
  },
  get hover() {
    return dark.value ? "#ffffff1a" : "#12121c12";
  },
  get press() {
    return dark.value ? "#ffffff2e" : "#12121c22";
  },
  get up() {
    return dark.value ? "#54ce98" : "#167551";
  },
  get down() {
    return dark.value ? "#ff8079" : "#b83246";
  },
  get accent() {
    return dark.value ? "#7bf1a8" : "#016630";
  },
  get onAccent() {
    return dark.value ? "#101412" : "#ffffff";
  },
  get chart() {
    return dark.value ? "#00c950" : "#015e2c";
  },
  get viewsBar() {
    return dark.value ? "#7bf1a8" : "#1b8a47";
  },
  get selection() {
    return dark.value ? "#7bf1a820" : "#00823617";
  },
  get tint() {
    return dark.value ? "#7bf1a80d" : "#0082360a";
  },
  get surface() {
    return dark.value ? "#ffffff08" : "#00000006";
  },
  text: "text",
} as const;

// The notch surface is always black; isolate it from light-mode tokens.
const NOTCH_K = {
  text: "#f4f4f5",
  muted: "#a8a8b3",
  up: "#54ce98",
  down: "#ff8079",
  accent: "#7bf1a8",
} as const;

const divider = () => C("Box", { height: 1, shrink: 0, background: K.line, fillWidth: true });

const GUT = 16;
const PANEL_W = 400;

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

function spinIcon(name: string, size: number, color: string, busy: boolean, label?: string) {
  if (!busy || reducedMotion.value) {
    return C(IconEl, { name, size, color, label });
  }
  return C("Icon", {
    name,
    fontSize: size,
    width: size,
    height: size,
    shrink: 0,
    textColor: color,
    label,
    keyframes: {
      duration: 900,
      repeat: -1,
      ease: "linear",
      frames: [
        { at: 0, rotate: 0 },
        { at: 1, rotate: 360 },
      ],
    },
  });
}

function IconButton(props: IconButtonProps) {
  const busy = Boolean(props.busy);
  const icon = spinIcon(props.name, 15, K.muted, busy, busy ? props.label : undefined);
  return C(
    "ButtonBase",
    {
      focusRingColor: K.accent,
      width: 28,
      height: 28,
      center: true,
      radius: 7,
      label: props.label,
      tooltip: props.tip || props.label,
      disabled: busy,
      dimDisabled: false,
      disabledStyle: { opacity: 0.6 },
      cursor: busy ? "progress" : "pointer",
      ...(busy
        ? {}
        : {
            hover: { background: K.hover },
            pressed: { background: K.press },
            onClick: props.onClick,
          }),
      key: props.k,
    },
    icon,
  );
}

function actionButton(
  key: string,
  label: string,
  icon: string,
  onClick: () => void,
  { secondary = false, disabled = false, busy = false } = {},
) {
  const isDisabled = disabled || busy;
  return C(
    "ButtonBase",
    {
      key,
      label,
      onClick,
      disabled: isDisabled,
      dimDisabled: false,
      disabledStyle: { opacity: 0.5 },
      height: 30,
      padding: [0, 12],
      gap: 6,
      radius: 7,
      fontSize: 12,
      fontWeight: 600,
      alignItems: "center",
      background: secondary ? K.tint : K.accent,
      textColor: secondary ? K.text : K.onAccent,
      border: secondary ? [1, K.line] : undefined,
      focusRingColor: K.accent,
      cursor: busy ? "progress" : isDisabled ? "default" : "pointer",
      hover: isDisabled ? undefined : secondary ? { background: K.hover } : { opacity: 0.88 },
      pressed: isDisabled ? undefined : secondary ? { background: K.press } : { opacity: 0.76 },
    },
    spinIcon(icon, 14, secondary ? K.muted : K.onAccent, busy),
    TX(label, { noWrap: true }),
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

function RangePicker() {
  const value = cfg.value.range;
  return C(
    "SegmentedBase",
    { key: "range", value, label: tr("Range"), onChange: setRange },
    C(
      "Part",
      { name: "track", height: 30, gap: 2, padding: 2, radius: 8, background: K.hover },
      SPANS.map(({ label }, index) => {
        const active = index === value;
        return C(
          "Part",
          {
            name: "segment",
            key: label,
            index,
            label,
            width: 42,
            height: 26,
            radius: 6,
            cursor: "pointer",
            focusRingColor: K.accent,
            focusRingOffset: 1,
            background: active ? K.accent : "transparent",
            hover: active ? { opacity: 0.9 } : { background: K.hover },
            pressed: active ? { opacity: 0.8 } : { background: K.press },
          },
          TX(label, {
            fontSize: 12,
            fontWeight: 600,
            fontFeatures: "tnum",
            textColor: active ? K.onAccent : K.muted,
          }),
        );
      }),
    ),
  );
}

function SettingsButton() {
  return actionButton(
    "connect-open-settings",
    tr("Open Settings"),
    "ri:settings-3-line",
    openHostSettings,
  );
}

interface ProblemProps {
  title: string;
  detail: string;
}

function Problem(props: ProblemProps) {
  return C(
    "Column",
    { grow: 1, center: true, gap: 6, padding: [10, 24], minHeight: 0 },
    C(IconEl, { name: ICON.alert, size: 22, color: K.down }),
    TX(props.title, { fontSize: 14, fontWeight: 600, textAlign: "center" }),
    TX(props.detail, {
      fontSize: 12,
      textColor: K.muted,
      textAlign: "center",
      lineHeight: 1.35,
      maxLines: 3,
      tooltip: props.detail,
    }),
    C(
      "Row",
      { gap: 8, margin: [6, 0, 0, 0] },
      actionButton("retry", tr("Try again"), ICON.refresh, launchRefresh, {
        busy: loading.value > 0,
      }),
      canOpenSettings()
        ? actionButton(
            "open-settings",
            tr("Open Settings"),
            "ri:settings-3-line",
            openHostSettings,
            {
              secondary: true,
            },
          )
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
    { columns: 3, fillWidth: true, minWidth: 0, gapX: 12, gapY: 12 },
    cells.map((cell, index) =>
      C(
        "Column",
        { gap: 2, minHeight: index < 3 ? 58 : 51, minWidth: 0, fillWidth: true, key: cell.label },
        TX(cell.label, {
          fontSize: 11,
          textColor: K.muted,
          singleLine: true,
          minWidth: 0,
          shrink: 1,
        }),
        !s.loaded
          ? [skeleton(48, index < 3 ? 21 : 15, { margin: [2, 0] }), skeleton(28, 9)]
          : [
              TX(cell.value, {
                fontSize: index < 3 ? 21 : 15,
                fontWeight: index < 3 ? 600 : 500,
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
    return C("Box", { height: 144, radius: 8, background: K.hover });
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
      height: many ? 122 : 144,
      fillWidth: true,
      minWidth: 0,
      hover: true,
      focusRingColor: K.accent,
      ...(reducedMotion.value ? { appear: false } : {}),
      theme: { appearDuration: reducedMotion.value ? 0 : 200 },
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
      TX(props.title, { grow: 1, textColor: K.text }),
      TX(props.unit),
    ),
    rows === null
      ? [0, 1, 2].map((i) =>
          C("Row", { key: i, height: 28, alignItems: "center" }, skeleton(160 - i * 36, 10)),
        )
      : rows.length === 0
        ? TX("—", { fontSize: 12, textColor: K.faint, padding: [4, 8] })
        : rows.map((row, i) => {
            const topY = Math.max(Number(rows[0].y) || 0, 1);
            const share = Math.max(0, Math.min(100, ((Number(row.y) || 0) / topY) * 100));
            const display = String(row.x || tr("Unknown"));
            return C(
              "Box",
              { key: `${i}:${display}`, height: 28 },
              C("Box", {
                absolute: true,
                height: 2,
                bottom: 0,
                left: 0,
                widthPercent: share,
                radius: 1,
                background: K.accent,
                opacity: 0.55,
              }),
              C(
                "Row",
                { fill: true, padding: [0, 0, 2, 0], gap: 8, alignItems: "center", fontSize: 12 },
                TX(display, {
                  singleLine: true,
                  minWidth: 0,
                  grow: 1,
                  shrink: 1,
                  tooltip: display.length > 24 ? display : undefined,
                }),
                TX(count(row.y), { fontFeatures: "tnum", fontWeight: 500, noWrap: true }),
              ),
            );
          }),
  );
}

function Analytics() {
  const s = site.value;
  return C(
    "Scroll",
    {
      key: "detail",
      grow: 1,
      minHeight: 0,
      fillWidth: true,
      padding: [14, GUT, GUT, GUT],
      gap: 18,
    },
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
            { name: tr("Visitors"), key: "visitors", color: K.chart },
          ],
        })
      : null,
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
  );
}

const commandLinks = computed(() =>
  (site.value.links ?? []).filter((row): row is RankRow & { url: string } => Boolean(row.url)),
);

function activeLink() {
  if (showDetails.value) return "";
  const rows = commandLinks.value;
  if (selectedLink.value) return rows.find((row) => row.url === selectedLink.value)?.url ?? "";
  return linkDraft.value.trim() ? "" : (rows[0]?.url ?? "");
}

function moveLink(step: 1 | -1) {
  const rows = commandLinks.value;
  if (!rows.length || linkState.value.phase === "busy") return;
  const start = Math.max(
    0,
    rows.findIndex((row) => row.url === selectedLink.value),
  );
  showDetails.value = false;
  selectedLink.value = rows[(start + step + rows.length) % rows.length].url;
  bumpClipboardEpoch();
}

function submitCommand() {
  const url = activeLink();
  if (url) chooseLink(url);
  else if (linkDraft.value.trim()) {
    showDetails.value = false;
    void shortenLink();
  }
}

function LinkComposer() {
  const st = linkState.value;
  const busy = st.phase === "busy";
  const selected = activeLink();
  const disabled = busy || (!selected && !linkDraft.value.trim());
  const copy = Boolean(selected || st.result || draftIsShort());
  const copied = st.phase === "copied" && (!selected || st.result === selected);
  return C(
    "Row",
    {
      height: 56,
      padding: [0, 14, 0, 18],
      gap: 12,
      alignItems: "center",
      shrink: 0,
      background: K.tint,
    },
    C(IconEl, { name: ICON.link, size: 19, color: K.accent }),
    C("TextInputBase", {
      key: "shorten-url",
      autoFocus: true,
      label: tr("URL to shorten"),
      placeholder: tr("Paste a URL"),
      placeholderColor: K.muted,
      height: 36,
      fontSize: 15,
      grow: 1,
      minWidth: 0,
      radius: 6,
      focusRingColor: K.accent,
      caretColor: K.accent,
      selectionColor: K.accent + "38",
      padding: [0, 4],
      value: linkDraft.value,
      disabled: busy,
      dimDisabled: false,
      disabledStyle: { opacity: 0.6 },
      onChange: editLink,
      shortcuts: { Down: () => moveLink(1), Up: () => moveLink(-1) },
      onSubmit: submitCommand,
    }),
    C(
      "ButtonBase",
      {
        key: "shorten-button",
        width: 32,
        height: 32,
        radius: 8,
        center: true,
        shrink: 0,
        focusRingColor: K.accent,
        disabled,
        dimDisabled: false,
        disabledStyle: { opacity: 0.5 },
        cursor: busy ? "progress" : disabled ? "default" : "pointer",
        ...(disabled
          ? {}
          : {
              hover: { background: K.hover },
              pressed: { background: K.press },
              onClick: submitCommand,
            }),
        label: copy ? tr("Copy short link") : tr("Shorten URL"),
        tooltip: copied ? tr("Copied") : copy ? tr("Copy short link") : tr("Shorten and copy"),
      },
      spinIcon(
        busy
          ? ICON.refresh
          : copied
            ? ICON.check
            : copy
              ? "ri:file-copy-line"
              : "ri:arrow-right-line",
        17,
        copied ? K.up : K.accent,
        busy,
      ),
    ),
  );
}

function LinkList() {
  const s = site.value;
  const rows = commandLinks.value;
  const selected = activeLink();
  const busy = linkState.value.phase === "busy";
  return C(
    "Scroll",
    {
      key: "commands-" + cfg.value.range,
      grow: 1,
      minHeight: 0,
      fillWidth: true,
      padding: [0, 8],
      gap: 0,
    },
    !s.loaded
      ? [160, 132, 188, 108].map((width) =>
          C(
            "Row",
            { key: width, height: 40, alignItems: "center", gap: 10, padding: [0, 10] },
            skeleton(15, 15),
            skeleton(width, 11),
            C("Spacer"),
            skeleton(28, 10),
          ),
        )
      : !rows.length
        ? C(
            "Column",
            { height: 160, center: true },
            TX(s.err || tr("No links yet"), {
              fontSize: 12,
              textColor: s.err ? K.down : K.muted,
              textAlign: "center",
              maxLines: 3,
              tooltip: s.err || undefined,
            }),
          )
        : rows.map((row) => {
            const url = row.url;
            const current = url === selected;
            const label = url.replace(/^https?:\/\//, "");
            return C(
              "ButtonBase",
              {
                key: url,
                label,
                tooltip: url,
                dragData: { text: url },
                height: 40,
                radius: 8,
                shrink: 0,
                fillWidth: true,
                focusRingColor: K.accent,
                focusRingOffset: -2,
                disabled: busy,
                dimDisabled: false,
                disabledStyle: { opacity: 0.6 },
                cursor: busy ? "progress" : "pointer",
                tw: "flex-row items-center",
                padding: [0, 10],
                gap: 10,
                ...(current
                  ? {
                      current: "item",
                      background: K.selection,
                      ...(selectedLink.value ? { scrollIntoView: { block: "nearest" } } : {}),
                    }
                  : {}),
                ...(busy
                  ? {}
                  : {
                      hover: { background: current ? K.selection : K.hover },
                      pressed: { background: K.press },
                      onClick: () => chooseLink(url),
                    }),
              },
              C(IconEl, { name: ICON.link, size: 15, color: current ? K.accent : K.muted }),
              TX(label, {
                singleLine: true,
                truncateMiddle: true,
                minWidth: 0,
                grow: 1,
                shrink: 1,
                fontSize: 13,
                fontWeight: 500,
              }),
              TX(count(row.y), {
                shrink: 0,
                singleLine: true,
                fontSize: 11,
                fontFeatures: "tnum",
                textColor: K.muted,
              }),
            );
          }),
  );
}

function Preview() {
  const s = site.value;
  const st = linkState.value;
  const result = st.result;
  const busy = st.phase === "busy";
  const values = s.visits;
  const body =
    busy || result || st.error
      ? C(
          "Row",
          { grow: 1, gap: 10, alignItems: "center" },
          spinIcon(
            busy ? ICON.refresh : st.error ? ICON.alert : ICON.check,
            18,
            st.error ? K.down : K.accent,
            busy,
          ),
          C(
            "Column",
            { grow: 1, shrink: 1, minWidth: 0, gap: 4 },
            TX(
              busy
                ? result || draftIsShort()
                  ? tr("Copy short link")
                  : tr("Shortening…")
                : st.error || tr("Copied"),
              {
                fontSize: 12,
                textColor: st.error ? K.down : K.muted,
                wrap: true,
              },
            ),
            result
              ? TX(result, {
                  fontWeight: 600,
                  fontSize: 14,
                  singleLine: true,
                  truncateMiddle: true,
                  dragData: { text: result },
                  tooltip: result,
                })
              : null,
          ),
          !busy && result && canShare.value
            ? C(IconButton, {
                k: "share-short-link",
                name: ICON.share,
                label: tr("Share short link"),
                onClick: () => shareShortLink(result),
              })
            : null,
          !busy
            ? C(IconButton, {
                k: "dismiss",
                name: "ri:close-line",
                label: tr("Dismiss"),
                onClick: () => editLink(result ? "" : linkDraft.value),
              })
            : null,
        )
      : [
          C(
            "Grid",
            { columns: 3, gapX: 8, fillWidth: true, height: 40 },
            siteMetrics.value.slice(0, 3).map((cell) =>
              C(
                "Column",
                { key: cell.label, gap: 1, minWidth: 0 },
                TX(cell.label, { fontSize: 11, singleLine: true, textColor: K.muted }),
                !s.loaded
                  ? skeleton(48, 20)
                  : TX(s.statsAvailable ? cell.value : "—", {
                      singleLine: true,
                      fontSize: cell.value.length > 8 ? 16 : 19,
                      fontWeight: 600,
                      fontFeatures: "tnum",
                    }),
              ),
            ),
          ),
          s.seriesAvailable && values.length && values.length === buckets.value.length
            ? C("Chart", {
                type: "bar",
                height: 48,
                fillWidth: true,
                xKind: "time",
                axes: false,
                grid: true,
                gridStyle: "dashed",
                appear: false,
                hover: true,
                focusRingColor: K.accent,
                barRadius: 1,
                label: tr(SPANS[cfg.value.range].hours ? "Visits by hour" : "Visits by day"),
                series: [
                  {
                    name: tr("Visits"),
                    color: K.chart,
                    points: buckets.value.map((bucket, i) => ({
                      x: bucket.getTime(),
                      y: values[i],
                    })),
                  },
                ],
              })
            : !s.loaded
              ? C("Box", { height: 48, radius: 4, background: K.hover })
              : null,
        ];
  return C(
    "Column",
    { height: 118, padding: [13, 18], gap: 4, background: K.surface, shrink: 0 },
    body,
  );
}

function Footer() {
  const details = showDetails.value;
  const s = site.value;
  const copy = activeLink() || linkState.value.result || draftIsShort();
  const keycap = (key: string) =>
    TX(key, { tw: "font-mono", fontSize: 11, padding: [2, 6], background: K.hover, radius: 4 });
  return C(
    "Row",
    {
      height: 42,
      shrink: 0,
      alignItems: "center",
      gap: 4,
      padding: [0, 14],
      textColor: K.muted,
      fontSize: 11,
    },
    C(
      "ButtonBase",
      {
        key: "open-dashboard",
        label: tr("Open in Sink"),
        tooltip: dashboardURL(),
        height: 28,
        radius: 6,
        gap: 6,
        padding: [0, 4],
        focusRingColor: K.accent,
        tw: "flex-row items-center cursor-pointer",
        hover: { background: K.hover },
        pressed: { background: K.press },
        onClick: () => openSafeURL(dashboardURL()),
      },
      C(IconEl, { svg: BRAND, size: 14, color: K.muted }),
      TX("Sink", { fontSize: 11 }),
    ),
    C(IconButton, {
      k: "refresh",
      name: s.err ? ICON.alert : ICON.refresh,
      label: tr("Refresh"),
      tip: s.err || tr("Refresh"),
      busy: loading.value > 0,
      onClick: launchRefresh,
    }),
    C(IconButton, {
      k: "analytics",
      name: details ? "ri:arrow-left-line" : "ri:bar-chart-line",
      label: details ? tr("Back") : tr("View analytics"),
      onClick: () => {
        showDetails.value = !showDetails.value;
      },
    }),
    C("Spacer"),
    !details && commandLinks.value.length
      ? C(
          "Row",
          { gap: 4, alignItems: "center", margin: [0, 8, 0, 0] },
          keycap("↑ ↓"),
          TX(tr("Select")),
        )
      : null,
    !details
      ? C(
          "Row",
          { gap: 4, alignItems: "center" },
          TX(copy ? tr("Copy") : tr("Shorten URL")),
          keycap("↵"),
        )
      : null,
  );
}

function SitePage() {
  const s = site.value;
  const details = showDetails.value;
  const failed = s.loaded && s.err && !s.statsAvailable && !s.seriesAvailable && !s.links?.length;
  return [
    C(LinkComposer),
    divider(),
    C(
      "Row",
      { height: 46, padding: [4, 16, 0, 18], alignItems: "center", gap: 6, shrink: 0 },
      TX(details ? sessionBase().replace(/^https?:\/\//, "") : tr("Top links"), {
        grow: 1,
        minWidth: 0,
        shrink: 1,
        singleLine: true,
        fontSize: 12,
        textColor: K.muted,
      }),
      C(RangePicker),
    ),
    failed
      ? C(Problem, { title: tr("Couldn't load stats"), detail: s.err })
      : details
        ? C(Analytics)
        : C(LinkList),
    !details &&
    (!failed || linkState.value.result || linkState.value.error || linkState.value.phase === "busy")
      ? C("Column", { shrink: 0, gap: 0 }, C("Box", { height: 8 }), divider(), C(Preview))
      : null,
    divider(),
    C(Footer),
  ];
}

function Mark(props?: Record<string, unknown>) {
  return C(
    "Column",
    {
      width: 44,
      height: 44,
      radius: 11,
      background: "surfaceHover",
      center: true,
      shrink: 0,
      alignSelf: "center",
      ...props,
    },
    C(IconEl, { svg: BRAND, size: 26, color: K.accent }),
  );
}

function ConnectPage() {
  return C(
    "Scroll",
    {
      key: "setup",
      shrink: 1,
      minHeight: 0,
      fillWidth: true,
      maxWidth: PANEL_W,
      gap: 4,
      padding: [GUT, GUT],
    },
    C(Mark, { margin: [0, 0, 6, 0] }),
    TX(tr("Connect to Sink"), { textAlign: "center", fontSize: 17, fontWeight: 650 }),
    TX(tr("Add the instance URL and its site token in this dashboard's inputs."), {
      textAlign: "center",
      fontSize: 12,
      textColor: K.muted,
      lineHeight: 1.4,
    }),
    baseInvalid.value
      ? TX(tr("Instance URL must be an http:// or https:// URL without credentials."), {
          textAlign: "center",
          fontSize: 12,
          textColor: K.down,
          lineHeight: 1.35,
        })
      : null,
    canOpenSettings()
      ? C("Row", { alignSelf: "center", margin: [10, 0, 0, 0] }, C(SettingsButton))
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
    type: "Themed",
    props: {
      theme: dark.value ? "vantablack" : "white",
      fontSize: 13,
      textColor: K.text,
      preferredWidth: PANEL_W,
      preferredHeight: configured() ? 436 : 248,
      fill: true,
      minWidth: 0,
      minHeight: 0,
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
        Escape: () => {
          if (!configured()) return;
          if (showDetails.value) {
            showDetails.value = false;
            return;
          }
          const st = linkState.value;
          if (st.phase !== "busy" && (st.result || st.error || st.phase !== "idle")) {
            editLink(st.result ? "" : linkDraft.value);
          }
        },
      },
    },
    children: [
      {
        type: "Column",
        props: { safeArea: true, center: true, fill: true, minWidth: 0, minHeight: 0 },
        children: configured()
          ? [
              {
                type: "Column",
                props: {
                  fillWidth: true,
                  grow: 1,
                  minWidth: 0,
                  minHeight: 0,
                  maxWidth: 560,
                  maxHeight: 720,
                },
                children,
              },
            ]
          : children,
      },
    ],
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
  updatedAt: number;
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
  return widgetText(`${fraction > 0 ? "↑" : "↓"}${percent(Math.abs(fraction))}`, {
    maxLines: 1,
    fontSize: 11,
    fontWeight: 500,
    color: good ? "success" : "error",
  });
}

const widgetPrimary = (metric: MetricCell, label: string) =>
  widgetNode(
    "Column",
    { gap: 2 },
    widgetText(label, { fontSize: 11, color: "secondary", maxLines: 1 }),
    widgetText(metric.value, {
      fontSize: metric.value.length > 7 ? 21 : 27,
      fontWeight: 600,
      maxLines: 1,
    }),
    widgetDelta(metric),
  );

function compactLabel(text: string, limit: number) {
  if (text.length <= limit) return text;
  const end = Math.floor(limit / 2);
  return text.slice(0, limit - end - 1) + "…" + text.slice(-end);
}

function widgetTrend(values: number[], type: "bar" | "line", height?: number): TreeNode {
  if (!values || values.length < 2) return widgetNode("Box", { height: height ?? 30 });
  const step = Math.ceil(values.length / 60);
  const points: number[] = [];
  for (let i = 0; i < values.length; i += step) {
    points.push(values.slice(i, i + step).reduce((a, b) => a + (b || 0), 0));
  }
  return widgetNode("Chart", {
    type,
    label: tr(SPANS[cfg.value.range].hours ? "Visits by hour" : "Visits by day"),
    ...(height ? { height } : {}),
    series: [{ color: Math.max(...points) > 0 ? K.chart : "secondary", points }],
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
          widgetText(compactLabel(row.x || "/", 26), { maxLines: 1 }),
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
      ? tr("Set up your account in settings.")
      : s.err || tr("Loading statistics…"),
    metrics: siteMetrics.value,
    values: s.visits,
    chart: "bar",
    ranks: s.links,
    rankTitle: tr("Top links"),
    rankUnit: tr("Visits"),
    updatedAt: loadedAt.value,
  };
}

export function widgetSummary(family: "small" | "medium" | "large", d: WidgetData): TreeNode {
  const windows = $metrix.platform === "windows";
  const square = family === (windows ? "medium" : "small");
  const snapshot = d.ready ? formatClock(d.updatedAt) : "";
  const rangeCaption = snapshot
    ? `${SPANS[cfg.value.range].label} · ${snapshot}`
    : SPANS[cfg.value.range].label;
  const heading = widgetNode(
    "Row",
    { gap: 6, alignItems: "center" },
    widgetNode("Icon", { svg: BRAND, size: 14, color: K.accent }),
    widgetText(square || !d.ready ? "Sink" : compactLabel(d.title, 25), {
      fontSize: 13,
      fontWeight: 600,
      maxLines: 1,
    }),
    widgetNode("Spacer"),
    d.ready
      ? widgetText(rangeCaption, { fontSize: 11, fontWeight: 600, color: "secondary" })
      : null,
  );
  if (!d.ready) {
    return widgetNode(
      "Column",
      { gap: 0 },
      heading,
      widgetNode("Spacer"),
      widgetText(d.message, { color: "secondary", textAlign: "center", maxLines: 3 }),
      widgetNode("Spacer"),
    );
  }
  const [first, ...rest] = d.metrics;
  const label = d.label || first.label;
  if (square) {
    return widgetNode(
      "Column",
      { gap: 6 },
      heading,
      widgetPrimary(first, label),
      widgetTrend(d.values, d.chart),
    );
  }
  const large = family === "large";
  const comparison = large ? rest : rest.slice(0, 3);
  return widgetNode(
    "Column",
    { gap: large ? 10 : 8 },
    heading,
    widgetNode(
      "Row",
      { gap: 12, alignItems: "center" },
      widgetNode("Column", { width: 128 }, widgetPrimary(first, label)),
      widgetTrend(d.values, d.chart, large ? 64 : 54),
    ),
    family !== "small"
      ? widgetNode(
          "Grid",
          { columns: Math.min(3, comparison.length), gap: 8 },
          comparison.map((metric) =>
            widgetNode(
              "Column",
              { gap: 1 },
              widgetText(metric.label, { fontSize: 11, color: "secondary", maxLines: 1 }),
              widgetText(metric.value, {
                fontSize: metric.value.length > 7 ? 12 : 14,
                fontWeight: 600,
                maxLines: 1,
              }),
              large ? widgetDelta(metric) : null,
            ),
          ),
        )
      : null,
    large && d.ranks?.length
      ? widgetNode(
          "Column",
          { gap: 8 },
          widgetNode("Divider"),
          widgetRanks(d.rankTitle, d.rankUnit, d.ranks),
        )
      : null,
  );
}

function notchAction(key: string, name: string, label: string, onClick: () => void) {
  return widgetNode(
    "ButtonBase",
    {
      key,
      label,
      tooltip: label,
      onClick,
      width: 32,
      height: 30,
      center: true,
      radius: 7,
      focusRingColor: "#7bf1a8",
      tw: "bg-[#ffffff1a] hover:bg-[#ffffff30] active:bg-[#ffffff40] focus-visible:bg-[#ffffff40] cursor-pointer",
    },
    widgetNode("Icon", { name, width: 16, height: 16, textColor: "#ffffff" }),
  );
}

const notchText = (text: string | number, props?: Record<string, unknown>): TreeNode =>
  widgetNode(
    "Text",
    { fontSize: 12, singleLine: true, textColor: NOTCH_K.text, ...props },
    String(text),
  );

const notchMark = (size: number): TreeNode =>
  widgetNode("Icon", {
    svg: BRAND,
    width: size,
    height: size,
    fontSize: size,
    textColor: NOTCH_K.text,
  });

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
        notchText(tr("Shortening…"), { fontSize: 12, textColor: NOTCH_K.muted, grow: 1 }),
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
          textColor: NOTCH_K.down,
        }),
        notchText(res.error, { fontSize: 12, textColor: NOTCH_K.down, grow: 1, minWidth: 0 }),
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
          ? notchText(tr("Copied"), { fontSize: 11, fontWeight: 500, textColor: NOTCH_K.up })
          : null,
      ),
      widgetNode(
        "Row",
        { gap: 8, alignItems: "center", fillWidth: true },
        notchAction(
          "notch-copy",
          "ri:file-copy-line",
          tr("Copy"),
          () => void copyShortLink(res.short),
        ),
        canShare.value
          ? notchAction("notch-share", ICON.share, tr("Share"), () => shareShortLink(res.short))
          : null,
        notchAction("notch-open", ICON.external, tr("Open"), () => openSafeURL(res.short)),
      ),
    );
  }
  const day = site.value.day;
  const ready = configured();
  const hint = !ready
    ? tr("Set up your account in settings.")
    : canNotchTransfer.value
      ? tr("Drop a URL here to shorten")
      : tr("Open Sink to shorten links.");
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
      ready && day !== null
        ? notchText(
            fill(tr(day === 1 ? "{n} visit in 24 hours" : "{n} visits in 24 hours"), {
              n: count(day),
            }),
            {
              fontSize: 11,
              fontFeatures: "tnum",
              textColor: NOTCH_K.muted,
            },
          )
        : null,
    ),
    notchText(hint, { fontSize: 11, textColor: NOTCH_K.muted, singleLine: false }),
  );
}

export function notchTree() {
  const res = activeNotchResult();
  const day = site.value.day;
  const ready = configured();
  // Keep compact trailing within 36 DIP by using a 14px status icon for shorten results.
  const trailing: TreeNode | null = res
    ? widgetNode("Icon", {
        name:
          res.phase === "busy"
            ? ICON.refresh
            : res.phase === "error"
              ? ICON.alert
              : res.copied
                ? ICON.check
                : "ri:file-copy-line",
        width: 14,
        height: 14,
        fontSize: 14,
        textColor:
          res.phase === "error" ? NOTCH_K.down : res.phase === "done" ? NOTCH_K.up : NOTCH_K.muted,
        label:
          res.phase === "busy"
            ? tr("Shortening…")
            : res.phase === "error"
              ? res.error
              : res.copied
                ? tr("Copied")
                : tr("Copy"),
      })
    : ready && day !== null
      ? notchText(count(day), {
          fontWeight: 600,
          fontFeatures: "tnum",
          textColor: NOTCH_K.text,
        })
      : null;
  return {
    compact: {
      leading: notchMark(16),
      trailing,
    },
    minimal: notchMark(15),
    expanded: $metrix.outputs?.().notch === "expanded" ? notchExpanded(res) : undefined,
    ...(res && canNotchActivity.value
      ? { activity: { id: res.id, expiresAt: res.expiresAt } }
      : {}),
    ...(ready && canNotchTransfer.value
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
    hideDefaultRefresh: true,
    menu: [
      {
        id: "open-panel",
        icon: "ri:window-line",
        label: tr("Open Sink"),
        onClick: () => $metrix.togglePanel(),
      },
      { id: "refresh", icon: "ri:refresh-line", label: tr("Refresh"), onClick: launchRefresh },
    ],
  };
}
