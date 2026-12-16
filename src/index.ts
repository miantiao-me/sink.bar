import { initLocale } from "./i18n.ts";
import type { MetrixEnv, MetrixEventPayload } from "./metrix.d.ts";
import {
  bumpClipboardEpoch,
  configured,
  handleShortcut,
  initCapabilities,
  initEndpoints,
  isLinux,
  launchRefresh,
  loading,
  prefillLink,
  refresh,
  resetPanel,
  shortenExternalURL,
  stale,
  stop,
} from "./state.ts";
import {
  notchTree,
  panelTree,
  startMediaListeners,
  stopMediaListeners,
  trayTree,
  widgetData,
  widgetSummary,
} from "./views.ts";

export async function scheduled(env: MetrixEnv): Promise<void> {
  initEndpoints(env);
  await initCapabilities();
  if (!env.reason || env.reason === "initial") await refresh();
  else launchRefresh();
}

export function render(env: MetrixEnv) {
  initEndpoints(env);
  const data = widgetData();
  return {
    tray: trayTree(),
    panel: panelTree(),
    ...(isLinux() ? {} : { notch: notchTree() }),
    widget: {
      small: widgetSummary("small", data),
      medium: widgetSummary("medium", data),
      large: widgetSummary("large", data),
    },
  };
}

export async function event(name: string, payload?: MetrixEventPayload): Promise<void> {
  if (payload?.inputs) {
    initEndpoints({ inputs: payload.inputs });
  }
  if (name === "lifecycle") {
    if (payload?.type === "start") {
      startMediaListeners();
      await Promise.all([initLocale(), initCapabilities()]);
      return;
    }
    if (payload?.type === "stop") {
      await stop();
      stopMediaListeners();
      return;
    }
    if (payload?.type === "collapse") bumpClipboardEpoch();
    if (payload?.type === "expand") {
      resetPanel();
      void prefillLink();
      if (configured() && stale() && loading.value === 0) launchRefresh();
    }
    return;
  }
  if (name === "selection-action" && payload?.id === "shorten-url") {
    const task = shortenExternalURL(payload.text ?? "");
    payload.waitUntil?.(task);
    await task;
    return;
  }
  if (name === "share-action" && payload?.id === "shorten-url") {
    const first = payload.items?.[0];
    const raw = first?.url || first?.text || "";
    const task = shortenExternalURL(raw);
    payload.waitUntil?.(task);
    await task;
    return;
  }
  if (name === "shortcut") {
    await handleShortcut();
  }
}

export default { scheduled, render, event };
