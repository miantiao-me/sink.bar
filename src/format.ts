import { currentLocale, tr, type Locale } from "./i18n.ts";

export interface Span {
  label: string;
  hours: boolean;
  n: number;
}

export interface SeriesPoint {
  x: string | number | null | undefined;
  y: unknown;
}

export const SPANS: readonly Span[] = [
  { label: "24H", hours: true, n: 24 },
  { label: "7D", hours: false, n: 7 },
  { label: "30D", hours: false, n: 30 },
  { label: "90D", hours: false, n: 90 },
];

export function count(value: unknown): string {
  const v = Math.round(Number(value));
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  const short = (x: number): string => {
    if (Math.abs(x) >= 100) return String(Math.floor(x));
    return (Math.floor(x * 10) / 10).toFixed(1).replace(/\.0$/, "");
  };
  if (a < 1e4) return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (a < 1e6) return `${short(v / 1e3)}k`;
  if (a < 1e9) return `${short(v / 1e6)}M`;
  if (a < 1e12) return `${short(v / 1e9)}B`;
  if (a < 1e15) return `${short(v / 1e12)}T`;
  return v.toExponential(1);
}

export function percent(fraction: number): string {
  const p = Math.abs(fraction * 100);
  if (!Number.isFinite(p)) return "—";
  if (p >= 10000) return `${count(p)}%`;
  if (p >= 10 || p === 0) return `${Math.round(p)}%`;
  if (p >= 0.1) {
    const s = p.toFixed(1);
    return `${s.endsWith(".0") ? s.slice(0, -2) : s}%`;
  }
  return "<0.1%";
}

export function change(cur: number, prev: number): [number, boolean] {
  if (prev === 0 || Number.isNaN(prev)) return [0, false];
  return [(cur - prev) / prev, true];
}

const COUNTRIES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  DE: "Germany",
  FR: "France",
  CN: "China",
  JP: "Japan",
  IN: "India",
  CA: "Canada",
  AU: "Australia",
  BR: "Brazil",
  NL: "Netherlands",
  ES: "Spain",
  IT: "Italy",
  SE: "Sweden",
  KR: "South Korea",
  TW: "Taiwan",
  HK: "Hong Kong",
  SG: "Singapore",
  RU: "Russia",
  PL: "Poland",
  CH: "Switzerland",
  AT: "Austria",
  BE: "Belgium",
  DK: "Denmark",
  NO: "Norway",
  FI: "Finland",
  IE: "Ireland",
  PT: "Portugal",
  MX: "Mexico",
  AR: "Argentina",
  ID: "Indonesia",
  VN: "Vietnam",
  TH: "Thailand",
  PH: "Philippines",
  MY: "Malaysia",
  TR: "Türkiye",
  UA: "Ukraine",
  IL: "Israel",
  ZA: "South Africa",
  NZ: "New Zealand",
  CZ: "Czechia",
  RO: "Romania",
  HU: "Hungary",
  GR: "Greece",
  EG: "Egypt",
  NG: "Nigeria",
  PK: "Pakistan",
  BD: "Bangladesh",
  AE: "United Arab Emirates",
  SA: "Saudi Arabia",
  CL: "Chile",
  CO: "Colombia",
  PE: "Peru",
};

const regionNamesCache = new Map<Locale, Intl.DisplayNames | null>();

function getRegionNames(locale: Locale): Intl.DisplayNames | null {
  if (regionNamesCache.has(locale)) return regionNamesCache.get(locale) ?? null;
  let formatter: Intl.DisplayNames | null = null;
  if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
    try {
      formatter = new Intl.DisplayNames([locale], { type: "region" });
    } catch {
      formatter = null;
    }
  }
  regionNamesCache.set(locale, formatter);
  return formatter;
}

export function countryName(code: string): string {
  const trimmed = code.trim();
  if (trimmed === "") return tr("Unknown");
  const upper = trimmed.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) {
    try {
      const localized = getRegionNames(currentLocale.value)?.of(upper);
      if (localized && localized !== upper) return localized;
    } catch {
      // Fall back to static table when Intl.DisplayNames rejects a region code.
    }
  }
  return COUNTRIES[upper] ?? trimmed;
}

const ZONE_RE = /^[A-Za-z0-9_/+.-]{1,64}$/;
const dtfCache = new Map<string, Intl.DateTimeFormat>();

interface WallParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getZoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = dtfCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    dtfCache.set(timeZone, fmt);
  }
  return fmt;
}

export function safeTimeZone(raw?: string): string {
  const candidate = typeof raw === "string" ? raw.trim() : "";
  if (candidate && ZONE_RE.test(candidate)) {
    try {
      getZoneFormatter(candidate);
      return candidate;
    } catch {
      // Fall back to UTC when the runtime does not recognize the zone.
    }
  }
  return "UTC";
}

function activeTimeZone(timeZone?: string): string {
  return safeTimeZone(timeZone ?? (typeof $metrix !== "undefined" ? $metrix.timeZone : undefined));
}

function zonedParts(ms: number, timeZone: string): WallParts {
  const parts = getZoneFormatter(timeZone).formatToParts(new Date(ms));
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of parts) {
    const value = Number(part.value);
    if (part.type === "year") year = value;
    else if (part.type === "month") month = value;
    else if (part.type === "day") day = value;
    else if (part.type === "hour") hour = value === 24 ? 0 : value;
    else if (part.type === "minute") minute = value;
    else if (part.type === "second") second = value;
  }
  return { year, month, day, hour, minute, second };
}

function zonedOffsetMs(ms: number, timeZone: string): number {
  const p = zonedParts(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

function zonedWallClock(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = guess - zonedOffsetMs(guess, timeZone);
  return guess - zonedOffsetMs(first, timeZone);
}

export function formatClock(ms: number, timeZone?: string): string {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const p = zonedParts(ms, activeTimeZone(timeZone));
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

export function spanWindow(sp: Span, now: Date, timeZone?: string): [number, number, Date[]] {
  const tz = activeTimeZone(timeZone);
  const nowMs = now.getTime();
  const buckets: Date[] = [];
  if (sp.hours) {
    const p = zonedParts(nowMs, tz);
    const subMs = ((nowMs % 1000) + 1000) % 1000;
    const curHourStart = nowMs - (p.minute * 60_000 + p.second * 1000 + subMs);
    for (let i = sp.n - 1; i >= 0; i--) {
      buckets.push(new Date(curHourStart - i * 3_600_000));
    }
  } else {
    const p = zonedParts(nowMs, tz);
    for (let i = sp.n - 1; i >= 0; i--) {
      const dayRef = new Date(Date.UTC(p.year, p.month - 1, p.day - i));
      const midnight = zonedWallClock(
        dayRef.getUTCFullYear(),
        dayRef.getUTCMonth() + 1,
        dayRef.getUTCDate(),
        0,
        0,
        0,
        tz,
      );
      buckets.push(new Date(midnight));
    }
  }
  return [buckets[0].getTime(), nowMs, buckets];
}

export function parseTime(raw: string | number | null | undefined, timeZone?: string): Date | null {
  if (raw == null) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? new Date(raw) : null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const parsed = new Date(s);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const tz = activeTimeZone(timeZone);
  const wall = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (wall) {
    return new Date(
      zonedWallClock(+wall[1], +wall[2], +wall[3], +wall[4], +wall[5], +(wall[6] || 0), tz),
    );
  }
  const dateOnly = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    return new Date(zonedWallClock(+dateOnly[1], +dateOnly[2], +dateOnly[3], 0, 0, 0, tz));
  }
  const fallback = new Date(s);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function bucketize(
  points: readonly SeriesPoint[] | null | undefined,
  buckets: readonly Date[],
  hours: boolean,
  timeZone?: string,
): number[] {
  const out = Array.from({ length: buckets.length }, () => 0);
  if (buckets.length === 0) return out;
  const tz = activeTimeZone(timeZone);
  const starts = buckets.map((bucket) => bucket.getTime());
  const lastStart = starts[starts.length - 1];
  let endMs: number;
  if (hours) {
    endMs = lastStart + 3_600_000;
  } else {
    const lastParts = zonedParts(lastStart, tz);
    const nextDay = new Date(Date.UTC(lastParts.year, lastParts.month - 1, lastParts.day + 1));
    endMs = zonedWallClock(
      nextDay.getUTCFullYear(),
      nextDay.getUTCMonth() + 1,
      nextDay.getUTCDate(),
      0,
      0,
      0,
      tz,
    );
  }
  for (const point of points ?? []) {
    const time = parseTime(point.x, tz);
    if (!time) continue;
    const ts = time.getTime();
    if (ts < starts[0] || ts >= endMs) continue;
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= ts) lo = mid;
      else hi = mid - 1;
    }
    out[lo] += Number(point.y) || 0;
  }
  return out;
}
