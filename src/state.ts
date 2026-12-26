import { batch, signal } from "@preact/signals";
import { bucketize, countryName, safeTimeZone, SPANS, spanWindow } from "./format.ts";
import { fill, tr } from "./i18n.ts";
import type { MetrixEnv } from "./metrix.d.ts";

export interface CounterStats {
  visits: number;
  visitors: number;
  referers: number;
}

export interface RankRow {
  url?: string;
  x: string;
  y: number;
}

export interface SiteState {
  cur: CounterStats;
  prev: CounterStats;
  visits: number[];
  visitors: number[];
  day: number | null;
  links: RankRow[] | null;
  referrers: RankRow[] | null;
  countries: RankRow[] | null;
  loaded: boolean;
  statsAvailable: boolean;
  seriesAvailable: boolean;
  err: string;
}

export interface LinkState {
  phase: "idle" | "busy" | "copied" | "ready";
  result: string;
  error: string;
}

export interface NotchShortenResult {
  id: string;
  phase: "busy" | "done" | "error";
  short: string;
  original: string;
  copied: boolean;
  error: string;
  expiresAt: number;
}

interface StoredConfig {
  range: number;
}

interface Session {
  key: string | null;
  base: string;
  token: string;
}

interface RangeSnapshot {
  site: SiteState;
  buckets: Date[];
  loadedAt: number;
}

const EMPTY_COUNTERS: CounterStats = { visits: 0, visitors: 0, referers: 0 };

function loadConfig(): StoredConfig {
  const base: StoredConfig = { range: 0 };
  try {
    const parsed = JSON.parse(localStorage.getItem("sink.cfg") || "{}") as Partial<StoredConfig>;
    Object.assign(base, parsed);
  } catch {
    // Use default config when localStorage is empty or unavailable.
  }
  base.range = Math.min(Math.max(base.range | 0, 0), SPANS.length - 1);
  return base;
}

export const cfg = signal<StoredConfig>(loadConfig());

export const isLinux = (): boolean =>
  typeof $metrix !== "undefined" && $metrix.platform === "linux";

export const canNotchActivity = signal(false);
export const canNotchSetState = signal(false);
export const canNotchTransfer = signal(false);
const settingsSupported = signal<boolean | undefined>(undefined);

export function canOpenSettings(): boolean {
  return (
    settingsSupported.value !== false &&
    typeof $metrix !== "undefined" &&
    typeof $metrix.settings?.open === "function"
  );
}
export const canShare = signal(false);
export const canShortcut = signal(false);
export const notchResult = signal<NotchShortenResult | null>(null);
export const baseInvalid = signal(false);
let notchTimer: ReturnType<typeof setTimeout> | null = null;

function clearNotchTimer(): void {
  if (notchTimer !== null) {
    clearTimeout(notchTimer);
    notchTimer = null;
  }
}

function setNotchResult(next: NotchShortenResult | null): void {
  clearNotchTimer();
  notchResult.value = next;
  if (next) {
    const delay = Math.max(0, next.expiresAt - Date.now());
    notchTimer = setTimeout(() => {
      notchTimer = null;
      if (notchResult.value?.id === next.id) {
        notchResult.value = null;
        if (typeof $metrix !== "undefined") $metrix.invalidate();
      }
    }, delay);
  }
}

let desiredShortcut = "";
let registeredShortcut = "";
let syncingShortcut = false;

async function syncShortcut(next: string): Promise<void> {
  desiredShortcut = next.trim();
  if (!canShortcut.value || syncingShortcut || !$metrix.registerShortcut) return;
  syncingShortcut = true;
  try {
    while (registeredShortcut !== desiredShortcut) {
      if (registeredShortcut) {
        await $metrix.unregisterShortcut?.(registeredShortcut);
        registeredShortcut = "";
      }
      const target = desiredShortcut;
      if (!target) break;
      try {
        await $metrix.registerShortcut(target);
        registeredShortcut = target;
      } catch {
        // A conflict can clear before the next input sync.
        if (target === desiredShortcut) break;
      }
    }
  } catch {
    // Keep ownership until the host confirms unregistration.
  } finally {
    syncingShortcut = false;
  }
}

export async function initCapabilities(): Promise<void> {
  if (typeof $metrix === "undefined" || typeof $metrix.caniuse !== "function") return;
  const check = async (name: string): Promise<boolean> => {
    try {
      return Boolean(await $metrix.caniuse?.(name));
    } catch {
      return false;
    }
  };
  const [notchAct, notchState, notchTransfer, settingsOpen, shareCap, shortcutCap] =
    await Promise.all([
      check("render.notch.activity"),
      check("notch.setState"),
      check("render.notch.transfer"),
      check("settings.open"),
      check("navigator.share"),
      check("shortcut"),
    ]);
  batch(() => {
    canNotchActivity.value = notchAct;
    canNotchSetState.value = notchState;
    canNotchTransfer.value = notchTransfer;
    settingsSupported.value = settingsOpen;
    canShare.value = shareCap;
    canShortcut.value = shortcutCap;
  });
  void syncShortcut(desiredShortcut);
  $metrix.invalidate();
}

export function openHostSettings(): void {
  if (!canOpenSettings()) return;
  try {
    void Promise.resolve($metrix.settings?.open?.({ section: "inputs" })).catch(() => {});
  } catch {
    // Older hosts may reject the request synchronously.
  }
}

export function patchCfg(patch: Partial<StoredConfig>): void {
  cfg.value = { ...cfg.value, ...patch };
  try {
    localStorage.setItem("sink.cfg", JSON.stringify(cfg.value));
  } catch {
    // Ignore quota or disabled localStorage errors.
  }
}

function optionalSecret(name: string): string {
  try {
    return $metrix.secret(name) || "";
  } catch {
    return "";
  }
}

export function emptySite(): SiteState {
  return {
    cur: { ...EMPTY_COUNTERS },
    prev: { ...EMPTY_COUNTERS },
    visits: [],
    visitors: [],
    day: null,
    links: null,
    referrers: null,
    countries: null,
    loaded: false,
    statsAvailable: false,
    seriesAvailable: false,
    err: "",
  };
}

let session: Session = { key: null, base: "", token: "" };
export const site = signal<SiteState>(emptySite());
export const loading = signal(0);
export const loadedAt = signal(0);
export const buckets = signal<Date[]>([]);
let gen = 0;
let controller: AbortController | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
const rangeCache = new Map<number, RangeSnapshot>();

export const configured = (): boolean => Boolean(session.base && session.token);
export const sessionBase = (): string => session.base;
export const dashboardURL = (): string =>
  configured() ? validURL(`${session.base}/dashboard`) : "";

export function openSafeURL(raw: string): void {
  const safe = validURL(raw);
  if (safe) $metrix.openURL(safe);
}

export const linkDraft = signal("");
const IDLE_LINK: LinkState = { phase: "idle", result: "", error: "" };
export const linkState = signal<LinkState>(IDLE_LINK);
let linkController: AbortController | null = null;
let linkTimer: ReturnType<typeof setTimeout> | null = null;
let externalController: AbortController | null = null;
let externalTimer: ReturnType<typeof setTimeout> | null = null;
let externalSeq = 0;
let draftRevision = 0;
let clipboardEpoch = 0;

function abortRefresh(): void {
  if (refreshTimer !== null) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  if (controller) {
    controller.abort();
    controller = null;
  }
}

function abortLinkRequest(): void {
  if (linkTimer !== null) {
    clearTimeout(linkTimer);
    linkTimer = null;
  }
  if (linkController) {
    linkController.abort();
    linkController = null;
  }
}

function abortExternalRequest(): void {
  if (externalTimer !== null) {
    clearTimeout(externalTimer);
    externalTimer = null;
  }
  if (externalController) {
    externalController.abort();
    externalController = null;
  }
}

export async function stop(): Promise<void> {
  settingsSupported.value = undefined;
  gen++;
  externalSeq++;
  draftRevision++;
  clipboardEpoch++;
  abortRefresh();
  abortLinkRequest();
  abortExternalRequest();
  clearNotchTimer();
  loading.value = 0;
  desiredShortcut = "";
  if (registeredShortcut) {
    const active = registeredShortcut;
    registeredShortcut = "";
    try {
      await $metrix.unregisterShortcut?.(active);
    } catch {
      // Ignore host shortcut cleanup failures on stop.
    }
  }
}

export function bumpClipboardEpoch(): void {
  clipboardEpoch++;
}

export function validURL(text: unknown): string {
  try {
    const url = new URL(String(text).trim());
    return (url.protocol === "https:" || url.protocol === "http:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}

export function normalizeBaseURL(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const safe = validURL(raw);
  if (!safe) return "";
  const parsed = new URL(safe);
  if (parsed.search || parsed.hash) return "";
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
}

export function extractURL(raw: string): string {
  const text = raw.trim();
  if (!text) return "";
  const direct = validURL(text);
  if (direct) return direct;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const candidate = validURL(trimmed);
    if (candidate) return candidate;
  }
  const match = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  return match ? validURL(match[0]) : "";
}

function isServiceLink(url: string): boolean {
  if (!validURL(session.base)) return false;
  const parsed = new URL(url);
  return (
    parsed.host === new URL(session.base).host &&
    parsed.pathname !== "/" &&
    !["/dashboard", "/api"].some(
      (path) => parsed.pathname === path || parsed.pathname.startsWith(`${path}/`),
    )
  );
}

export const selectedLink = signal("");
export const showDetails = signal(false);

export function resetPanel() {
  selectedLink.value = "";
  showDetails.value = false;
}

export function draftIsShort(): boolean {
  const url = validURL(linkDraft.value);
  return Boolean(url && isServiceLink(url));
}

export function chooseLink(url: string) {
  if (linkState.value.phase === "busy" || !site.value.links?.some((row) => row.url === url)) return;
  editLink(url);
  selectedLink.value = url;
  linkState.value = { phase: "ready", result: url, error: "" };
  void shortenLink();
}

export function editLink(value: string): void {
  if (linkState.value.phase === "busy") return;
  draftRevision++;
  batch(() => {
    resetPanel();
    linkDraft.value = value;
    linkState.value = IDLE_LINK;
  });
}

function resetLink(): void {
  clipboardEpoch++;
  externalSeq++;
  abortLinkRequest();
  abortExternalRequest();
  draftRevision++;
  batch(() => {
    resetPanel();
    linkDraft.value = "";
    linkState.value = IDLE_LINK;
    setNotchResult(null);
  });
}

export function initEndpoints(env?: MetrixEnv): void {
  const inputs = env?.inputs ?? {};
  const rawShortcut = inputs.shortenShortcut;
  void syncShortcut(typeof rawShortcut === "string" ? rawShortcut : "");

  const rawBase = inputs.baseURL;
  const rawBaseText = typeof rawBase === "string" ? rawBase.trim() : "";
  const base = normalizeBaseURL(rawBaseText);
  const invalidBase = rawBaseText.length > 0 && !base;
  const token = optionalSecret("token").trim();
  const key = `${rawBaseText}\n${base}\n${token}`;
  if (key === session.key) return;
  session = { key, base, token };
  resetLink();
  gen++;
  abortRefresh();
  rangeCache.clear();
  batch(() => {
    baseInvalid.value = invalidBase;
    site.value = emptySite();
    loadedAt.value = 0;
    loading.value = 0;
  });
}

// Server text may echo the request, so the secret never reaches the panel.
function redact(msg: unknown, secret: string): string {
  const text = String(msg);
  return (secret ? text.split(secret).join("•••") : text).slice(0, 200);
}

function httpError(status: number, body: string): string {
  if (status === 401) return tr("The site token was rejected.");
  if (status === 403) return tr("The site token lacks permission for this action.");
  if (status === 404) return tr("Sink API not found. Check the instance URL.");
  if (status === 429) return tr("Sink rate limit reached. Try again later.");
  try {
    const parsed = JSON.parse(body) as { message?: unknown };
    if (parsed.message) return redact(parsed.message, session.token);
  } catch {
    // Ignore non-JSON error bodies.
  }
  return fill(tr("Sink request failed: HTTP {status}"), { status });
}

async function stats(
  path: string,
  params: Record<string, string | number>,
  signal: AbortSignal,
): Promise<Record<string, unknown>[]> {
  const search = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)]),
  ).toString();
  const endpoint = validURL(`${normalizeBaseURL(session.base)}/api/stats/${path}?${search}`);
  if (!endpoint) {
    throw new Error(tr("Instance URL must be an http:// or https:// URL without credentials."));
  }
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${session.token}` },
    signal,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(httpError(res.status, text));
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(tr("Invalid Sink response."));
  }
  if (!data || typeof data !== "object" || !Array.isArray((data as { data?: unknown }).data)) {
    throw new Error(tr("Invalid Sink response."));
  }
  return (data as { data: Record<string, unknown>[] }).data;
}

const sec = (ms: number): number => Math.floor(ms / 1000);
const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

function metric(value: unknown): number {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    String(value).trim() === "" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    throw new Error(tr("Invalid Sink response."));
  }
  return Number(value);
}

async function counters(from: number, to: number, signal: AbortSignal): Promise<CounterStats> {
  const rows = await stats("counters", { startAt: sec(from), endAt: sec(to) - 1 }, signal);
  const row = rows[0];
  if (!row) throw new Error(tr("Invalid Sink response."));
  return {
    visits: metric(row.visits),
    visitors: metric(row.visitors),
    referers: metric(row.referers),
  };
}

const textValue = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

async function top(
  type: string,
  from: number,
  now: number,
  signal: AbortSignal,
): Promise<RankRow[]> {
  const rows = await stats(
    "metrics",
    { type, startAt: sec(from), endAt: sec(now), limit: 6 },
    signal,
  );
  return rows.slice(0, 6).map((row) => ({
    x: textValue(row.name),
    y: num(row.count),
  }));
}

const wallTime = (text: string): string =>
  /^\d{4}-\d{2}-\d{2} \d{2}$/.test(text) ? `${text}:00` : text;

const referrer = (raw: string): string =>
  raw === ""
    ? tr("Direct")
    : raw
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .replace(/\/$/, "");

export const stale = (): boolean => loadedAt.value === 0 || Date.now() - loadedAt.value > 60e3;

function launch(task: Promise<void>): void {
  void Promise.resolve(task).catch(() => {});
}

export function launchRefresh(): void {
  launch(refresh());
}

export async function refresh(): Promise<void> {
  if (!configured()) return;
  abortRefresh();
  const ctl = new AbortController();
  controller = ctl;
  refreshTimer = setTimeout(() => ctl.abort(new Error(tr("The request timed out."))), 20_000);
  const currentGen = ++gen;
  const sp = SPANS[cfg.value.range];
  const now = Date.now();
  const [from, , bks] = spanWindow(sp, new Date(now));
  loading.value = 1;
  $metrix.invalidate();
  const sig = ctl.signal;
  const res = await Promise.allSettled([
    counters(from, now + 1000, sig),
    counters(from - (now - from), from, sig),
    stats(
      "views",
      {
        startAt: sec(from),
        endAt: sec(now),
        unit: sp.hours ? "hour" : "day",
        clientTimezone: safeTimeZone($metrix.timeZone),
      },
      sig,
    ),
    top("slug", from, now, sig),
    top("referer", from, now, sig),
    top("country", from, now, sig),
    sp.hours ? Promise.resolve(null) : counters(now - 864e5, now + 1000, sig),
  ]);
  if (controller === ctl) {
    if (refreshTimer !== null) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    controller = null;
  }
  if (currentGen !== gen) return;

  const failed = res.find((item): item is PromiseRejectedResult => item.status === "rejected");
  const prevSite = site.value;
  const reason = failed?.reason as { message?: unknown } | undefined;
  const next: Partial<SiteState> = {
    loaded: true,
    err: failed ? String(reason?.message ?? failed.reason) : "",
  };

  if (res[0].status === "fulfilled" && res[1].status === "fulfilled") {
    next.cur = res[0].value;
    next.prev = res[1].value;
    next.statsAvailable = true;
  }

  const nextBuckets = res[2].status === "fulfilled" ? bks : null;
  if (res[2].status === "fulfilled") {
    const viewRows = res[2].value;
    const points = (key: string) =>
      viewRows.map((row) => ({ x: wallTime(textValue(row.time)), y: row[key] }));
    next.visits = bucketize(points("visits"), bks, sp.hours);
    next.visitors = bucketize(points("visitors"), bks, sp.hours);
    next.seriesAvailable = true;
  }

  if (sp.hours && res[0].status === "fulfilled") {
    next.day = res[0].value.visits;
  } else if (!sp.hours && res[6].status === "fulfilled" && res[6].value) {
    next.day = res[6].value.visits;
  }

  next.links =
    res[3].status === "fulfilled"
      ? res[3].value.map((row) => ({
          x: `/${row.x}`,
          y: row.y,
          url: validURL(`${session.base}/${row.x}`),
        }))
      : (prevSite.links ?? []);
  next.referrers =
    res[4].status === "fulfilled"
      ? res[4].value.map((row) => ({ x: referrer(row.x), y: row.y }))
      : (prevSite.referrers ?? []);
  next.countries =
    res[5].status === "fulfilled"
      ? res[5].value.map((row) => ({ x: countryName(row.x), y: row.y }))
      : (prevSite.countries ?? []);

  batch(() => {
    loading.value = 0;
    if (nextBuckets) buckets.value = nextBuckets;
    site.value = { ...prevSite, ...next };
    if (!failed) loadedAt.value = Date.now();
  });
  $metrix.invalidate();
}

export function setRange(index: number): void {
  if (index < 0 || index >= SPANS.length || index === cfg.value.range) return;
  selectedLink.value = "";
  rangeCache.set(cfg.value.range, {
    site: site.value,
    buckets: buckets.value,
    loadedAt: loadedAt.value,
  });
  patchCfg({ range: index });
  const hit = rangeCache.get(index);
  gen++;
  abortRefresh();
  const prevDay = site.value.day;
  batch(() => {
    loading.value = 0;
    site.value = hit ? hit.site : { ...emptySite(), day: prevDay };
    buckets.value = hit ? hit.buckets : [];
    loadedAt.value = hit ? hit.loadedAt : 0;
  });
  if (stale()) launchRefresh();
  $metrix.invalidate();
}

async function createLink(url: string, signal: AbortSignal): Promise<string> {
  const endpoint = validURL(`${normalizeBaseURL(session.base)}/api/link/create`);
  if (!endpoint) {
    throw new Error(tr("Instance URL must be an http:// or https:// URL without credentials."));
  }
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url }),
    signal,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(httpError(res.status, text));
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(tr("Invalid Sink link response."));
  }
  const short = validURL((data as { shortLink?: unknown } | null)?.shortLink);
  if (!short) throw new Error(tr("Invalid Sink link response."));
  return short;
}

export async function copyShortLink(short: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(short);
    if (notchResult.value && notchResult.value.short === short) {
      notchResult.value = { ...notchResult.value, copied: true };
      $metrix.invalidate();
    }
  } catch {
    // Ignore clipboard errors.
  }
}

export function shareShortLink(short: string): void {
  if (
    !canShare.value ||
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function"
  ) {
    return;
  }
  try {
    void navigator.share({ url: short }).catch(() => {});
  } catch {
    // Ignore AbortError or unsupported share errors.
  }
}

function notifyFallback(title: string, body: string): void {
  if (!isLinux() && (canNotchActivity.value || canNotchSetState.value)) return;
  if (typeof Notification !== "function") return;
  try {
    new Notification(title, { body, silent: true });
  } catch {
    // Ignore notification errors.
  }
}

export async function shortenExternalURL(raw: string): Promise<void> {
  abortExternalRequest();
  const seq = ++externalSeq;
  const sessionKey = session.key;
  const isCurrent = (): boolean => seq === externalSeq && sessionKey === session.key;
  const id = `short-${Date.now()}-${seq}`;
  if (!configured()) {
    setNotchResult({
      id,
      phase: "error",
      short: "",
      original: "",
      copied: false,
      error: tr("Not configured"),
      expiresAt: Date.now() + 6_000,
    });
    $metrix.invalidate();
    if (!isLinux() && canNotchSetState.value) {
      void $metrix.notch?.setState?.("expanded", { durationMs: 5000 })?.catch(() => {});
    }
    notifyFallback("Sink", tr("Not configured"));
    return;
  }
  const url = extractURL(raw);
  if (!url) {
    setNotchResult({
      id,
      phase: "error",
      short: "",
      original: "",
      copied: false,
      error: tr("No valid URL found."),
      expiresAt: Date.now() + 6_000,
    });
    $metrix.invalidate();
    if (!isLinux() && canNotchSetState.value) {
      void $metrix.notch?.setState?.("expanded", { durationMs: 4000 })?.catch(() => {});
    }
    notifyFallback("Sink", tr("No valid URL found."));
    return;
  }
  setNotchResult({
    id,
    phase: "busy",
    short: "",
    original: url,
    copied: false,
    error: "",
    expiresAt: Date.now() + 15_000,
  });
  $metrix.invalidate();

  const ctl = new AbortController();
  externalController = ctl;
  let timedOut = false;
  externalTimer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, 15_000);
  try {
    const short = isServiceLink(url) ? url : await createLink(url, ctl.signal);
    if (!isCurrent()) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(short);
      copied = true;
    } catch {
      copied = false;
    }
    if (!isCurrent()) return;
    draftRevision++;
    batch(() => {
      resetPanel();
      linkDraft.value = url;
      linkState.value = {
        phase: copied ? "copied" : "ready",
        result: short,
        error: copied ? "" : tr("Link created. Couldn't copy it. Click to copy again."),
      };
      setNotchResult({
        id,
        phase: "done",
        short,
        original: url,
        copied,
        error: "",
        expiresAt: Date.now() + 10_000,
      });
    });
    $metrix.invalidate();
    if (!isLinux() && canNotchSetState.value) {
      void $metrix.notch?.setState?.("expanded", { durationMs: 6000 })?.catch(() => {});
    }
    notifyFallback(`Sink · ${copied ? tr("Copied") : tr("Shorten URL")}`, short);
  } catch (error) {
    if (!isCurrent()) return;
    const message = timedOut
      ? tr("The request timed out. Try again.")
      : error instanceof Error
        ? error.message
        : String(error);
    setNotchResult({
      id,
      phase: "error",
      short: "",
      original: url,
      copied: false,
      error: message,
      expiresAt: Date.now() + 8_000,
    });
    $metrix.invalidate();
    if (!isLinux() && canNotchSetState.value) {
      void $metrix.notch?.setState?.("expanded", { durationMs: 5000 })?.catch(() => {});
    }
    notifyFallback("Sink", message);
  } finally {
    if (externalController === ctl) {
      if (externalTimer !== null) {
        clearTimeout(externalTimer);
        externalTimer = null;
      }
      externalController = null;
    }
  }
}

export async function handleShortcut(): Promise<void> {
  let text = "";
  try {
    text = await navigator.clipboard.readText();
  } catch {
    text = "";
  }
  await shortenExternalURL(text);
}

export async function handleTransferDrop(event: {
  failed?: boolean;
  items?: { type: string; data: ArrayBuffer }[][];
}): Promise<void> {
  if (event.failed) return;
  const decoder = new TextDecoder();
  for (const item of event.items ?? []) {
    for (const type of ["text/uri-list", "text/plain"]) {
      const rep = item.find((entry) => entry.type === type);
      if (!rep) continue;
      const text = decoder.decode(rep.data);
      const url =
        type === "text/uri-list"
          ? text.split(/\r?\n/).map(validURL).find(Boolean)
          : extractURL(text);
      if (url) return shortenExternalURL(url);
    }
  }
  await shortenExternalURL("");
}

export async function prefillLink(): Promise<void> {
  const epoch = ++clipboardEpoch;
  const revision = draftRevision;
  try {
    const text = await navigator.clipboard.readText();
    const url = validURL(text);
    const st = linkState.value;
    if (
      epoch === clipboardEpoch &&
      revision === draftRevision &&
      st.phase !== "busy" &&
      url &&
      url !== st.result
    ) {
      editLink(url);
    }
  } catch {
    // Clipboard access is optional; typing still works.
  }
}

export async function shortenLink(): Promise<void> {
  const st = linkState.value;
  if (st.phase === "busy" || !configured()) return;
  const url = validURL(linkDraft.value);
  if (!url) {
    linkState.value = { ...st, error: tr("Enter an HTTP or HTTPS URL.") };
    return;
  }
  const key = session.key;
  const revision = draftRevision;
  const current = (): boolean => key === session.key && revision === draftRevision;
  const ctl = new AbortController();
  linkController = ctl;
  linkTimer = setTimeout(() => ctl.abort(), 15_000);
  linkState.value = { phase: "busy", result: st.result, error: "" };
  try {
    const short = st.result || (isServiceLink(url) ? url : await createLink(url, ctl.signal));
    if (!current()) return;
    try {
      await navigator.clipboard.writeText(short);
      if (current()) linkState.value = { phase: "copied", result: short, error: "" };
    } catch {
      if (current()) {
        linkState.value = {
          phase: "ready",
          result: short,
          error: tr("Link created. Couldn't copy it. Click to copy again."),
        };
      }
    }
  } catch (error) {
    if (current()) {
      const message = error instanceof Error ? error.message : String(error);
      linkState.value = {
        phase: "idle",
        result: st.result,
        error: ctl.signal.aborted ? tr("The request timed out. Try again.") : message,
      };
    }
  } finally {
    if (linkController === ctl) {
      if (linkTimer !== null) {
        clearTimeout(linkTimer);
        linkTimer = null;
      }
      linkController = null;
    }
  }
}
