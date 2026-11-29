import { initLocale } from "./i18n.ts";
import type { MetrixEnv, MetrixLifecyclePayload } from "./metrix.d.ts";
import {
  bumpClipboardEpoch,
  configured,
  initEndpoints,
  launchRefresh,
  loading,
  prefillLink,
  refresh,
  stale,
} from "./state.ts";
import { panelTree, trayTree, widgetData, widgetSummary } from "./views.ts";

export async function scheduled(env: MetrixEnv): Promise<void> {
  initEndpoints(env);
  if (!env.reason || env.reason === "initial") await refresh();
  else launchRefresh();
}

export function render(env: MetrixEnv) {
  initEndpoints(env);
  const data = widgetData();
  return {
    tray: trayTree(),
    panel: panelTree(),
    widget: {
      small: widgetSummary("small", data),
      medium: widgetSummary("medium", data),
      large: widgetSummary("large", data),
    },
  };
}

export async function event(name: string, payload?: MetrixLifecyclePayload): Promise<void> {
  if (name !== "lifecycle") return;
  if (payload?.type === "start") {
    await initLocale();
    return;
  }
  if (payload?.type === "collapse") bumpClipboardEpoch();
  if (payload?.type === "expand") {
    void prefillLink();
    if (configured() && stale() && loading.value === 0) launchRefresh();
  }
}

export default { scheduled, render, event };
