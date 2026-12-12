import { computed, signal } from "@preact/signals";
import { h } from "preact";
import { C, renderRootChildren, type TreeNode } from "./bridge.ts";
import { change, count, percent, SPANS } from "./format.ts";
import { fill, tr } from "./i18n.ts";
import { BRAND, ICON } from "./icons.ts";
import {
  buckets,
  bumpClipboardEpoch,
  chooseLink,
  draftIsShort,
  selectedLink,
  showDetails,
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

const appearance = (
  globalThis as {
    matchMedia?: (query: string) => {
      matches: boolean;
      addEventListener?: (type: "change", handler: () => void) => void;
    };
  }
).matchMedia?.("(prefers-color-scheme: dark)");
const dark = signal(Boolean(appearance?.matches));
appearance?.addEventListener?.("change", () => {
  dark.value = Boolean(appearance?.matches);
  $metrix.invalidate();
});

const K = {
  get muted() {
    return dark.value ? "#a0a0a8" : "#61616b";
  },
  get faint() {
    return dark.value ? "#96969f" : "#686871";
  },
  get hover() {
    return dark.value ? "#ffffff1a" : "#12121c0f";
  },
  get press() {
    return dark.value ? "#ffffff2e" : "#12121c1f";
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
  get chart() {
    return dark.value ? "#00c950" : "#008236";
  },
  get viewsBar() {
    return dark.value ? "#7bf1a8" : "#46bd74";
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
    "ButtonBase",
    {
      focusRingColor: K.accent,
      width: 28,
      height: 28,
      center: true,
      radius: 7,
      label: props.label,
      tooltip: props.tip || props.label,
      disabled: Boolean(props.busy),
      tw: props.busy ? "opacity-60" : "cursor-pointer",
      ...(props.busy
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
            textColor: active ? (dark.value ? "#101412" : "#ffffff") : K.muted,
          }),
        );
      }),
    ),
  );
}

function SettingsButton() {
  const label = tr("Open Settings");
  return C(
    "ButtonBase",
    {
      key: "connect-open-settings",
      label,
      background: K.accent,
      textColor: dark.value ? "#101412" : "#ffffff",
      focusRingColor: K.accent,
      tw: "flex-row items-center gap-1.5 h-8 rounded-lg px-3 cursor-pointer hover:opacity-90 active:opacity-80",
      onClick: openHostSettings,
    },
    C(IconEl, { name: "ri:settings-3-line" }),
    TX(label, { fontSize: 13, fontWeight: 600 }),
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
      C(IconButton, {
        k: "retry",
        name: ICON.refresh,
        label: tr("Try again"),
        busy: loading.value > 0,
        onClick: launchRefresh,
      }),
      canOpenSettings.value
        ? C(IconButton, {
            k: "open-settings",
            name: "ri:settings-3-line",
            label: tr("Open Settings"),
            onClick: openHostSettings,
          })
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
            return C(
              "Box",
              { key: i, height: 28 },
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
                TX(String(row.x || tr("Unknown")), {
                  singleLine: true,
                  minWidth: 0,
                  grow: 1,
                  shrink: 1,
                  tooltip: String(row.x),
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
      tw: "px-1 disabled:opacity-60",
      value: linkDraft.value,
      disabled: busy,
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
        tw: disabled ? "opacity-50" : "cursor-pointer",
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
      C(IconEl, {
        name: busy
          ? ICON.refresh
          : copied
            ? ICON.check
            : copy
              ? "ri:file-copy-line"
              : "ri:arrow-right-line",
        size: 17,
        color: copied ? K.up : K.accent,
      }),
    ),
  );
}

function LinkList() {
  const s = site.value;
  const rows = commandLinks.value;
  const selected = activeLink() || rows[0]?.url;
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
                tw: `flex-row items-center ${busy ? "opacity-60" : "cursor-pointer"}`,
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
          C(IconEl, {
            name: busy ? ICON.refresh : st.error ? ICON.alert : ICON.check,
            size: 18,
            color: st.error ? K.down : K.accent,
          }),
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
                tooltip: st.error || undefined,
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
                barRadius: 1,
                label: tr("Visits"),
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
        onClick: () => $metrix.openURL(dashboardURL()),
      },
      C(IconEl, { svg: BRAND, size: 22, color: K.muted }),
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
    C("Divider"),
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
      ? C("Column", { shrink: 0, gap: 0 }, C("Box", { height: 8 }), C("Divider"), C(Preview))
      : null,
    C("Divider"),
    C(Footer),
  ];
}

function Mark(props?: Record<string, unknown>) {
  return C(
    "Column",
    { width: 44, height: 44, center: true, shrink: 0, alignSelf: "start", ...props },
    C(IconEl, { svg: BRAND, size: 44, color: K.accent }),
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
    canOpenSettings.value ? C("Row", { margin: [10, 0, 0, 0] }, C(SettingsButton)) : null,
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
      },
    },
    children: [
      {
        type: "Column",
        props: { safeArea: true, fill: true, minWidth: 0, minHeight: 0 },
        children,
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
  const square = family === (windows ? "medium" : "small");
  const heading = widgetNode(
    "Row",
    { gap: 6, alignItems: "center" },
    widgetNode("Icon", { svg: BRAND, size: windows ? 18 : 22, color: K.accent }),
    widgetText(square ? "Sink" : compactLabel(d.title, 25), {
      fontSize: 13,
      fontWeight: 600,
      maxLines: 1,
    }),
    widgetNode("Spacer"),
    widgetText(SPANS[cfg.value.range].label, { fontSize: 11, fontWeight: 600, color: "secondary" }),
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
        notchText(tr("Shortening…"), { fontSize: 12, textColor: "#a0a0a8", grow: 1 }),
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
          textColor: "#ff8079",
        }),
        notchText(res.error, { fontSize: 12, textColor: "#ff8079", grow: 1, minWidth: 0 }),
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
          ? notchText(tr("Copied"), { fontSize: 11, fontWeight: 500, textColor: "#54ce98" })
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
        notchAction("notch-open", ICON.external, tr("Open"), () => $metrix.openURL(res.short)),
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
              textColor: "#a0a0a8",
            },
          )
        : null,
    ),
    notchText(tr("Drop a URL here to shorten"), { fontSize: 11, textColor: "#a0a0a8" }),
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
              textColor:
                res?.phase === "error" ? "#ff8079" : res?.phase === "done" ? "#54ce98" : "text",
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
