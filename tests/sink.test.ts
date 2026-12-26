import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { C, renderRootChildren, type TreeNode } from "../src/bridge.ts";
import { bucketize, count, countryName, percent, SPANS, spanWindow } from "../src/format.ts";
import { BRAND } from "../src/icons.ts";
import { event, render, scheduled } from "../src/index.ts";
import { setRange, shortenExternalURL } from "../src/state.ts";

const { media, reducedMedia } = vi.hoisted(() => {
  const darkQuery = Object.assign(new EventTarget(), { matches: false });
  const motionQuery = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", (q: string) =>
    q.includes("reduced-motion") ? motionQuery : darkQuery,
  );
  return { media: darkQuery, reducedMedia: motionQuery };
});

function collectText(node: TreeNode | string | null | undefined): string {
  if (!node) return "";
  if (typeof node === "string") return node;
  return node.children.map((child) => collectText(child)).join(" ");
}

function findNode(
  node: TreeNode | string | null | undefined,
  predicate: (n: TreeNode) => boolean,
): TreeNode | null {
  if (!node || typeof node === "string") return null;
  if (predicate(node)) return node;
  for (const child of node.children) {
    const found = findNode(child, predicate);
    if (found) return found;
  }
  return null;
}

function setupHost(
  options: {
    secret?: string;
    locale?: string;
    clipboardText?: string;
    navigatorLanguages?: string[];
  } = {},
) {
  const storage = new Map<string, string>();
  let clipboardText = options.clipboardText ?? "";
  let clipboardWrites = 0;
  let clipboardWriteFail = false;

  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  });

  vi.stubGlobal("navigator", {
    languages: options.navigatorLanguages ?? ["en-US"],
    language: (options.navigatorLanguages ?? ["en-US"])[0] ?? "en-US",
    clipboard: {
      readText: vi.fn<() => Promise<string>>(async () => clipboardText),
      writeText: vi.fn<(text: string) => Promise<void>>(async (text: string) => {
        if (clipboardWriteFail) throw new Error("clipboard denied");
        clipboardText = text;
        clipboardWrites++;
      }),
    },
  });

  const invalidate = vi.fn<() => void>();
  const openURL = vi.fn<(url: string) => void>();
  const togglePanel = vi.fn<() => void>();
  const system = vi.fn<(command: "app.locale") => Promise<string>>(
    async () => options.locale ?? "en-US",
  );

  vi.stubGlobal("$metrix", {
    platform: "darwin",
    timeZone: "UTC",
    secret: (name: string) => (name === "token" ? (options.secret ?? "") : ""),
    invalidate,
    openURL,
    togglePanel,
    caniuse: async (cap: string) => cap === "app.locale",
    system,
  });

  return {
    getClipboard: () => clipboardText,
    setClipboard: (text: string) => {
      clipboardText = text;
    },
    getClipboardWrites: () => clipboardWrites,
    setClipboardWriteFail: (fail: boolean) => {
      clipboardWriteFail = fail;
    },
    storage,
    system,
    openURL,
  };
}

beforeEach(async () => {
  await event("lifecycle", { type: "stop" });
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  reducedMedia.matches = false;
  reducedMedia.dispatchEvent(new Event("change"));
  setupHost();
  setRange(0);
  await event("lifecycle", { type: "start" });
  render({ inputs: {} });
});

test("renders connect state and follows app.locale", async () => {
  const host = setupHost({ locale: "zh-Hans" });
  await event("lifecycle", { type: "start" });
  const zhView = render({ inputs: { baseURL: "https://sink.cool" } });
  assert.match(collectText(zhView.panel), /连接 Sink/);

  host.system.mockResolvedValue("en-US");
  await event("lifecycle", { type: "start" });
  const enView = render({ inputs: { baseURL: "https://sink.cool" } });
  for (const { tray } of [zhView, enView]) {
    assert.equal(tray.hideDefaultRefresh, true);
    assert.deepEqual(
      tray.menu.map((item) => item.id),
      ["open-panel", "refresh"],
    );
    for (const item of tray.menu) assert.match(item.icon, /^ri:.+/);
  }
  assert.deepEqual(
    zhView.tray.menu.map((item) => item.label),
    ["打开 Sink", "刷新"],
  );
  assert.deepEqual(
    enView.tray.menu.map((item) => item.label),
    ["Open Sink", "Refresh"],
  );
  assert.match(collectText(enView.panel), /Connect to Sink/);
});

test("loads analytics, renders Iconify panel icons, and builds widgets", async () => {
  const host = setupHost({ secret: "sink-secret-token" });
  const nowHour = new Date().toISOString().slice(0, 13).replace("T", " ");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/stats/counters") {
        return new Response(
          JSON.stringify({ data: [{ visits: 6218, visitors: 2104, referers: 42 }] }),
          {
            status: 200,
          },
        );
      }
      if (url.pathname === "/api/stats/views") {
        return new Response(
          JSON.stringify({ data: [{ time: nowHour, visits: 120, visitors: 80 }] }),
          { status: 200 },
        );
      }
      if (url.pathname === "/api/stats/metrics") {
        const type = url.searchParams.get("type");
        const rows =
          type === "slug"
            ? [
                { name: "docs", count: 900 },
                { name: "blog", count: 420 },
              ]
            : type === "referer"
              ? [{ name: "https://github.com/", count: 500 }]
              : [{ name: "US", count: 800 }];
        return new Response(JSON.stringify({ data: rows }), { status: 200 });
      }
      throw new Error(`unexpected URL ${url}`);
    }),
  );

  const env = { inputs: { baseURL: "https://sink.cool" } };
  await scheduled(env);
  const view = render(env);

  assert.equal(view.tray.title, "6,218");
  assert.match(collectText(view.panel), /sink\.cool/);
  assert.match(collectText(view.panel), /\/docs/);
  assert.match(collectText(view.widget.small), /6,218/);
  assert.match(collectText(view.widget.large), /Top links/);

  const analytics = findNode(view.panel, (n) => n.props.label === "View analytics")!;
  (analytics.props.onClick as () => void)();
  const detail = render(env).panel;
  assert.match(collectText(detail), /github\.com/);
  assert.match(collectText(detail), /United States/);
  const refreshIcon = findNode(
    view.panel,
    (n) => n.type === "Icon" && n.props.name === "ri:refresh-line",
  );
  assert.ok(refreshIcon, "expected Iconify refresh icon in panel");
  (findNode(detail, (n) => n.props.label === "Back")!.props.onClick as () => void)();
  const field = () => findNode(render(env).panel, (n) => n.key === "shorten-url")!.props;
  const navigate = async (key: "Down" | "Up") => {
    (field().shortcuts as Record<string, () => void>)[key]();
    await Promise.resolve();
  };
  const selected = () =>
    findNode(render(env).panel, (n) => n.props.current === "item")!.props.label;
  assert.equal(selected(), "sink.cool/docs");
  await navigate("Down");
  assert.equal(selected(), "sink.cool/blog");
  await navigate("Down");
  assert.equal(selected(), "sink.cool/docs");
  await navigate("Up");
  assert.equal(host.getClipboardWrites(), 0);
  const requests = vi.mocked(fetch).mock.calls.length;
  (field().onSubmit as () => void)();
  await vi.waitFor(() => assert.equal(host.getClipboard(), "https://sink.cool/blog"));
  assert.equal(vi.mocked(fetch).mock.calls.length, requests);
  await vi.waitFor(() => assert.match(collectText(render(env).panel), /Copied/));
  const result = render(env).panel;
  assert.match(collectText(result), /Copied[\s\S]*↑ ↓[\s\S]*↵/);
  assert.equal(view.panel.props.preferredHeight, result.props.preferredHeight);
  (findNode(result, (n) => n.props.label === "sink.cool/docs")!.props.onClick as () => void)();
  await vi.waitFor(() => assert.equal(host.getClipboard(), "https://sink.cool/docs"));
  assert.equal(vi.mocked(fetch).mock.calls.length, requests);
});

test("redacts site token from server error messages", async () => {
  setupHost({ secret: "super-secret-value" });
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ message: "bad token super-secret-value" }), { status: 400 }),
    ),
  );

  const env = { inputs: { baseURL: "https://sink.cool" } };
  await scheduled(env);
  const view = render(env);
  const serialized = JSON.stringify(view);
  assert.equal(serialized.includes("super-secret-value"), false);
  assert.equal(serialized.includes("bad token •••"), true);
});

test("shortens URLs, skips duplicate service links, and retries copy on clipboard failure", async () => {
  const host = setupHost({
    secret: "short-token",
    clipboardText: "https://clipboard.example/article",
  });
  const posts: Array<Record<string, unknown>> = [];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (init?.method === "POST" && url.pathname === "/api/link/create") {
        posts.push(
          JSON.parse(typeof init.body === "string" ? init.body : "") as Record<string, unknown>,
        );
        return new Response(JSON.stringify({ shortLink: "https://sink.cool/abc" }), {
          status: 201,
        });
      }
      if (url.pathname === "/api/stats/counters") {
        return new Response(JSON.stringify({ data: [{ visits: 10, visitors: 5, referers: 2 }] }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    }),
  );

  const env = { inputs: { baseURL: "https://sink.cool" } };
  await scheduled(env);
  render(env);

  // Clipboard prefill on panel expand.
  await event("lifecycle", { type: "expand" });
  await Promise.resolve();
  let view = render(env);
  let input = findNode(view.panel, (n) => n.key === "shorten-url");
  assert.equal(input?.props.value, "https://clipboard.example/article");

  // Shorten with clipboard write failure, then retry copy without a second POST.
  host.setClipboardWriteFail(true);
  let btn = findNode(view.panel, (n) => n.props.label === "Shorten URL");
  assert.ok(btn && typeof btn.props.onClick === "function");
  (btn.props.onClick as () => void)();
  await vi.waitFor(() => {
    const current = render(env);
    assert.match(collectText(current.panel), /Couldn't copy/);
  });
  assert.equal(posts.length, 1);

  host.setClipboardWriteFail(false);
  view = render(env);
  btn = findNode(view.panel, (n) => n.props.label === "Copy short link");
  assert.ok(btn && typeof btn.props.onClick === "function");
  (btn.props.onClick as () => void)();
  await vi.waitFor(() => {
    assert.equal(host.getClipboard(), "https://sink.cool/abc");
    assert.equal(host.getClipboardWrites(), 1);
  });
  assert.equal(posts.length, 1);

  // Existing Sink short link copies directly without POST.
  view = render(env);
  input = findNode(view.panel, (n) => n.key === "shorten-url");
  assert.ok(input && typeof input.props.onChange === "function");
  (input.props.onChange as (v: string) => void)("https://sink.cool/existing");
  await Promise.resolve();
  view = render(env);
  btn = findNode(view.panel, (n) => n.props.label === "Copy short link");
  assert.ok(btn && typeof btn.props.onClick === "function");
  (btn.props.onClick as () => void)();
  await vi.waitFor(() => {
    assert.equal(host.getClipboard(), "https://sink.cool/existing");
  });
  assert.equal(posts.length, 1);

  // Management path `/dashboard` is shortened normally.
  view = render(env);
  input = findNode(view.panel, (n) => n.key === "shorten-url");
  assert.ok(input && typeof input.props.onChange === "function");
  (input.props.onChange as (v: string) => void)("https://sink.cool/dashboard");
  await Promise.resolve();
  view = render(env);
  btn = findNode(view.panel, (n) => n.props.label === "Shorten URL");
  assert.ok(btn && typeof btn.props.onClick === "function");
  (btn.props.onClick as () => void)();
  await vi.waitFor(() => {
    assert.equal(posts.length, 2);
  });
});

test("shortens the first URL from native notch transfer representations", async () => {
  const host = setupHost({ secret: "test" });
  const { handleTransferDrop } = await import("../src/state.ts");
  render({ inputs: { baseURL: "https://go.example" } });
  const encode = (text: string) => new TextEncoder().encode(text).buffer;
  await handleTransferDrop({
    items: [
      [
        { type: "text/plain", data: encode("fallback") },
        {
          type: "text/uri-list",
          data: encode("# comment\r\nhttps://go.example/a\r\nhttps://go.example/b\r\n"),
        },
      ],
    ],
  });
  assert.equal(host.getClipboard(), "https://go.example/a");
  await handleTransferDrop({
    items: [[{ type: "text/plain", data: encode("https://go.example/c") }]],
  });
  assert.equal(host.getClipboard(), "https://go.example/c");
});

test("retries a conflicted global shortcut and unregisters only a successful binding", async () => {
  setupHost();
  const registerShortcut = vi
    .fn<(acc: string) => Promise<void>>(async () => {})
    .mockRejectedValueOnce(new Error("conflict"));
  const unregisterShortcut = vi.fn<(acc: string) => Promise<void>>(async () => {});
  Object.assign($metrix, { registerShortcut, unregisterShortcut, caniuse: async () => true });
  await event("lifecycle", { type: "start" });
  const env = { inputs: { shortenShortcut: "Alt+Shift+K" } };
  render(env);
  await Promise.resolve();
  render(env);
  await Promise.resolve();
  render(env);
  assert.equal(registerShortcut.mock.calls.length, 2);
  assert.equal(unregisterShortcut.mock.calls.length, 0);
  render({ inputs: { shortenShortcut: "" } });
  assert.deepEqual(unregisterShortcut.mock.calls, [["Alt+Shift+K"]]);
});

test("keeps extreme counts and changes readable in compact views", () => {
  assert.equal(count(0), "0");
  assert.equal(count(1_200_000_000_000), "1.2T");
  assert.equal(percent(100_000), "10M%");
  assert.equal(percent(0.00001), "<0.1%");
  assert.equal(count(Infinity), "—");
  assert.equal(percent(NaN), "—");
});

test("centers setup and respects host support for dashboard inputs", async () => {
  setupHost();
  const open = vi.fn<() => Promise<void>>(async () => {});
  Object.assign($metrix, { settings: { open }, caniuse: async () => false });
  await event("lifecycle", { type: "stop" });
  const env = { inputs: {} };
  const panel = () => render(env).panel;
  const action = () => findNode(panel(), (node) => node.key === "connect-open-settings");
  assert.ok(
    findNode(panel(), (node) => node.props.safeArea === true && node.props.center === true),
  );
  assert.equal(findNode(panel(), (node) => node.key === "setup")?.props.maxWidth, 400);
  const button = action();
  assert.ok(button && typeof button.props.onClick === "function");
  button.props.onClick();
  assert.deepEqual(open.mock.calls, [[{ section: "inputs" }]]);
  await event("lifecycle", { type: "start" });
  assert.ok(!action());
});

test("opens settings from setup and recovers from an analytics failure with retry", async () => {
  const open = vi.fn<(opts?: { section?: string }) => Promise<void>>(async () => {});
  Object.assign($metrix, {
    caniuse: async (name: string) => name === "settings.open",
    settings: { open },
  });
  await event("lifecycle", { type: "start" });
  const env = { inputs: { baseURL: "https://sink.cool" } };
  const control = (key: string) => findNode(render(env).panel, (node) => node.key === key);
  (control("connect-open-settings")!.props.onClick as () => void)();
  assert.deepEqual(open.mock.calls, [[{ section: "inputs" }]]);

  Object.assign($metrix, { secret: () => "fixture-key" });
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
  await scheduled(env);
  assert.equal(control("shorten-button")!.props.disabled, true);
  assert.match(collectText(render(env).panel), /Try again/);
  assert.match(collectText(render(env).panel), /Open Settings/);
  (control("open-settings")!.props.onClick as () => void)();
  assert.equal(open.mock.calls.length, 2);
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    return Response.json({
      data: url.pathname.endsWith("/counters") ? [{ visits: 12, visitors: 8, referers: 3 }] : [],
    });
  });
  (control("retry")!.props.onClick as () => void)();
  await Promise.resolve();
  assert.equal(control("retry")!.props.disabled, true);
  await vi.waitFor(() => assert.equal(control("retry"), null));
  assert.equal(render(env).tray.title, "12");
});

const BANNED_PANEL_TYPES = new Set([
  "Button",
  "Switch",
  "Segmented",
  "Tabs",
  "TextInput",
  "Select",
  "Slider",
  "Divider",
  "AlertDialog",
]);

function walkTree(
  node: TreeNode | string | null | undefined,
  visit: (node: TreeNode) => void,
): void {
  if (!node || typeof node === "string") return;
  visit(node);
  for (const child of node.children) walkTree(child, visit);
}

function assertPanelContracts(panel: TreeNode): void {
  const shortcuts = (panel.props.shortcuts ?? {}) as Record<string, unknown>;
  assert.equal("CmdOrCtrl+," in shortcuts, false, "must not bind host shortcut CmdOrCtrl+,");

  walkTree(panel, (node) => {
    assert.equal(
      BANNED_PANEL_TYPES.has(node.type),
      false,
      `banned native control in panel: ${node.type}`,
    );
    if (node.type === "Chart") {
      assert.ok(
        typeof node.props.label === "string" && node.props.label.length > 0,
        "Chart must provide accessible label",
      );
      assert.ok(
        typeof node.props.focusRingColor === "string" && node.props.focusRingColor.length > 0,
        "Panel Chart must provide focusRingColor",
      );
    }
    if (node.props.disabled === true) {
      assert.equal(node.props.hover, undefined, `disabled ${node.type} must not declare hover`);
      assert.equal(node.props.pressed, undefined, `disabled ${node.type} must not declare pressed`);
      assert.equal(
        node.props.dimDisabled,
        false,
        `disabled ${node.type} must opt out of dimDisabled`,
      );
    }
    if (node.type === "ButtonBase" && typeof node.props.tooltip === "string") {
      const visible = collectText(node).trim();
      if (visible) {
        assert.notEqual(
          node.props.tooltip,
          visible,
          `ButtonBase duplicates visible text in tooltip: ${visible}`,
        );
      }
    }
  });
}

function assertWidgetNoCallbacks(widget: TreeNode): void {
  walkTree(widget, (node) => {
    for (const [k, v] of Object.entries(node.props)) {
      assert.notEqual(typeof v, "function", `widget ${node.type} must not carry callback ${k}`);
    }
    if (node.type === "Chart") {
      assert.ok(
        typeof node.props.label === "string" && node.props.label.length > 0,
        "widget Chart must provide accessible label",
      );
    }
  });
}

test("uses clean vector brand mark, preserves numeric bridge props, satisfies UI contracts, and renders Windows widget layouts", async () => {
  // Brand SVG is clean centered 64x64 vector using only explicit absolute commands.
  assert.ok(BRAND.length < 400, "BRAND SVG must not be a rasterized pseudo-vector");
  assert.match(BRAND, /viewBox="0 0 64 64"/);
  const pathMatch = BRAND.match(/d="([^"]+)"/);
  assert.ok(pathMatch);
  assert.match(pathMatch[1], /^[MLQHVZ0-9.\s]+$/);

  // Bridge preserves numeric props and Preact/tree key.
  const rendered = renderRootChildren(C("Box", { key: "num-box", width: 42, height: 18 }));
  const box = rendered[0] as TreeNode;
  assert.equal(box.key, "num-box");
  assert.equal(typeof box.props.width, "number");
  assert.equal(box.props.width, 42);

  setupHost({ secret: "contract-token" });
  Object.assign($metrix, { caniuse: async () => true });
  const nowHour = new Date().toISOString().slice(0, 13).replace("T", " ");
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/stats/counters") {
      return Response.json({ data: [{ visits: 120, visitors: 80, referers: 12 }] });
    }
    if (url.pathname === "/api/stats/views") {
      return Response.json({ data: [{ time: nowHour, visits: 120, visitors: 80 }] });
    }
    if (url.pathname === "/api/stats/metrics") {
      const type = url.searchParams.get("type");
      if (type === "slug") return Response.json({ data: [{ name: "docs", count: 120 }] });
      if (type === "referer")
        return Response.json({ data: [{ name: "https://github.com/", count: 60 }] });
      return Response.json({ data: [{ name: "US", count: 90 }] });
    }
    return Response.json({ data: [] });
  });
  await event("lifecycle", { type: "start" });
  const env = { inputs: { baseURL: "https://sink.cool" } };
  await scheduled(env);

  const mainView = render(env);
  assertPanelContracts(mainView.panel);
  for (const w of Object.values(mainView.widget)) assertWidgetNoCallbacks(w);

  // Brand icons use standard uniform sizes (14 in footer & widget heading).
  const footerBrand = findNode(mainView.panel, (n) => n.type === "Icon" && n.props.svg === BRAND);
  assert.equal(footerBrand?.props.width, 14);
  const widgetBrand = findNode(
    mainView.widget.small,
    (n) => n.type === "Icon" && n.props.svg === BRAND,
  );
  assert.equal(widgetBrand?.props.size, 14);

  // Windows three widget layouts: wide small, square medium, large with top links.
  Object.assign($metrix, { platform: "windows" });
  const winView = render(env);
  assert.ok(
    findNode(winView.widget.small, (n) => n.type === "Row" && n.props.gap === 12),
    "expected Windows wide small card layout",
  );
  assert.equal(
    findNode(winView.widget.medium, (n) => n.type === "Row" && n.props.gap === 12),
    null,
    "expected Windows square medium card layout",
  );
  assert.match(collectText(winView.widget.medium), /120/);
  assert.match(collectText(winView.widget.large), /Top links/);
  assert.match(collectText(winView.widget.large), /\d{2}:\d{2}/);

  // Analytics view + higher-contrast light viewsBar + Escape back.
  const analyticsBtn = findNode(mainView.panel, (n) => n.key === "analytics")!;
  (analyticsBtn.props.onClick as () => void)();
  const analyticsPanel = render(env).panel;
  assertPanelContracts(analyticsPanel);
  const chart = findNode(analyticsPanel, (n) => n.type === "Chart")!;
  const chartSeries = chart.props.series as { color: string }[];
  assert.equal(chartSeries[0].color, "#1b8a47");

  (analyticsPanel.props.shortcuts as Record<string, () => void>).Escape();
  await Promise.resolve();
  assert.ok(findNode(render(env).panel, (n) => n.key === "commands-0"));

  // Connect page contracts & placeholder box when widget trend has < 2 points.
  assertPanelContracts(render({ inputs: {} }).panel);
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/stats/counters") {
      return Response.json({ data: [{ visits: 1, visitors: 1, referers: 0 }] });
    }
    return new Response("{}", { status: 500 });
  });
  setupHost({ secret: "contract-token-2" });
  await scheduled(env);
  assert.ok(findNode(render(env).widget.small, (n) => n.type === "Box" && n.props.height === 30));
});

test("does not highlight first link on prefilled URL and Esc dismisses Preview", async () => {
  setupHost({
    secret: "prefill-token",
    clipboardText: "https://example.com/long-article",
  });
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (init?.method === "POST" && url.pathname === "/api/link/create") {
      return Response.json({ shortLink: "https://sink.cool/new1" });
    }
    if (url.pathname === "/api/stats/counters") {
      return Response.json({ data: [{ visits: 10, visitors: 5, referers: 1 }] });
    }
    if (url.pathname === "/api/stats/metrics" && url.searchParams.get("type") === "slug") {
      return Response.json({ data: [{ name: "first", count: 10 }] });
    }
    return Response.json({ data: [] });
  });

  const env = { inputs: { baseURL: "https://sink.cool" } };
  await scheduled(env);
  assert.equal(
    findNode(render(env).panel, (n) => n.props.current === "item")?.props.label,
    "sink.cool/first",
  );

  await event("lifecycle", { type: "expand" });
  await Promise.resolve();
  const afterPrefill = render(env).panel;
  assert.equal(
    findNode(afterPrefill, (n) => n.key === "shorten-url")?.props.value,
    "https://example.com/long-article",
  );
  assert.equal(
    findNode(afterPrefill, (n) => n.props.current === "item"),
    null,
  );

  const btn = findNode(afterPrefill, (n) => n.key === "shorten-button")!;
  (btn.props.onClick as () => void)();
  await vi.waitFor(() =>
    assert.match(collectText(render(env).panel), /https:\/\/sink\.cool\/new1/),
  );
  (render(env).panel.props.shortcuts as Record<string, () => void>).Escape();
  await Promise.resolve();
  assert.doesNotMatch(collectText(render(env).panel), /https:\/\/sink\.cool\/new1/);
});

test("isolates concurrent shortenExternalURL calls, session switches, and stop lifecycle", async () => {
  const host = setupHost({ secret: "race-1" });
  const registerShortcut = vi.fn<(acc: string) => Promise<void>>(async () => {});
  const unregisterShortcut = vi.fn<(acc: string) => Promise<void>>(async () => {});
  Object.assign($metrix, {
    caniuse: async () => true,
    registerShortcut,
    unregisterShortcut,
    outputs: () => ({ notch: "expanded" }),
  });
  await event("lifecycle", { type: "start" });

  const env = { inputs: { baseURL: "https://sink.cool", shortenShortcut: "Alt+Shift+S" } };
  render(env);
  await Promise.resolve();

  let resolveFirst!: (res: Response) => void;
  let call = 0;
  const aborted: boolean[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_input: string | URL, init?: RequestInit) => {
      call++;
      init?.signal?.addEventListener("abort", () => aborted.push(true));
      if (call === 1) {
        return new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        });
      }
      return Promise.resolve(Response.json({ shortLink: "https://sink.cool/second" }));
    }),
  );

  const first = shortenExternalURL("https://example.com/first");
  const second = shortenExternalURL("https://example.com/second");
  await second;
  resolveFirst(Response.json({ shortLink: "https://sink.cool/first" }));
  await first;

  assert.equal(host.getClipboard(), "https://sink.cool/second");
  assert.equal(aborted.length, 1);

  // Switching session cancels in-flight external shorten.
  let resolveThird!: (res: Response) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveThird = resolve;
        }),
    ),
  );
  const third = shortenExternalURL("https://example.com/third");
  Object.assign($metrix, { secret: () => "race-2" });
  render(env);
  resolveThird(Response.json({ shortLink: "https://sink.cool/third" }));
  await third;
  assert.equal(host.getClipboard(), "https://sink.cool/second");

  // Stop unregisters shortcut and removes matchMedia listener.
  await event("lifecycle", { type: "stop" });
  assert.deepEqual(unregisterShortcut.mock.calls, [["Alt+Shift+S"]]);
  media.matches = true;
  media.dispatchEvent(new Event("change"));
  assert.equal(render(env).panel.props.theme, "white");
});

test("round-trips light -> dark -> light, hides notch on Linux, and renders compact 14px notch icons", async () => {
  vi.useFakeTimers();
  try {
    const setState = vi.fn<() => Promise<void>>(async () => {});
    setupHost({ secret: "notch-token" });
    Object.assign($metrix, {
      caniuse: async (cap: string) => cap !== "render.notch.transfer",
      outputs: () => ({ notch: "expanded" }),
      notch: { setState },
    });
    await event("lifecycle", { type: "start" });

    // Unconfigured notch shows account configuration hint.
    Object.assign($metrix, { secret: () => "" });
    const unconfNotch = render({ inputs: { baseURL: "https://sink.cool" } }).notch!;
    assert.match(collectText(unconfNotch.expanded), /Set up your account in settings\./);
    assert.equal("onTransferDrop" in unconfNotch, false);

    // Configured without transfer capability shows non-drop hint.
    Object.assign($metrix, { secret: () => "notch-token" });
    const env = { inputs: { baseURL: "https://sink.cool" } };
    const noDropNotch = render(env).notch!;
    assert.match(collectText(noDropNotch.expanded), /Open Sink to shorten links\./);

    // Light -> Dark -> Light round-trip.
    media.matches = false;
    media.dispatchEvent(new Event("change"));
    await Promise.resolve();
    const light1 = JSON.stringify(render(env).panel);
    media.matches = true;
    media.dispatchEvent(new Event("change"));
    await Promise.resolve();
    assert.equal(render(env).panel.props.theme, "vantablack");
    media.matches = false;
    media.dispatchEvent(new Event("change"));
    await Promise.resolve();
    assert.equal(JSON.stringify(render(env).panel), light1);

    // Shortening shows 14px icon in compact.trailing and expires via timer.
    vi.stubGlobal("fetch", async () => Response.json({ shortLink: "https://sink.cool/ok" }));
    await shortenExternalURL("https://example.com/ok");
    const doneNotch = render(env).notch!;
    assert.equal(doneNotch.compact.trailing?.type, "Icon");
    assert.equal(doneNotch.compact.trailing?.props.name, "ri:check-line");
    assert.equal(doneNotch.compact.trailing?.props.width, 14);
    assert.equal(setState.mock.calls.length, 1);

    await vi.advanceTimersByTimeAsync(10_000);
    assert.equal(render(env).notch?.activity, undefined);

    // Linux hides notch and skips notch.setState.
    Object.assign($metrix, { platform: "linux" });
    const prevSetState = setState.mock.calls.length;
    await shortenExternalURL("https://example.com/linux");
    assert.equal("notch" in render(env), false);
    assert.equal(setState.mock.calls.length, prevSetState);
  } finally {
    vi.useRealTimers();
  }
});

test("blocks invalid baseURL, maps 403/404/429 errors, persists sink.cfg, preserves tray day, and supports DST/reduced motion", async () => {
  const host = setupHost({ secret: "sec-token", navigatorLanguages: ["zh-CN"] });
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);

  for (const badBase of [
    "javascript:alert(1)",
    "file:///etc/passwd",
    "https://user:pass@sink.cool",
  ]) {
    const env = { inputs: { baseURL: badBase } };
    await scheduled(env);
    const view = render(env);
    assert.equal(fetchMock.mock.calls.length, 0);
    assert.equal(host.openURL.mock.calls.length, 0);
    assert.match(
      collectText(view.panel),
      /Instance URL must be an http:\/\/ or https:\/\/ URL without credentials\./,
    );
  }

  // 403, 404, 429 error mapping
  const env = { inputs: { baseURL: "https://sink.cool" } };
  for (const [status, pattern] of [
    [403, /lacks permission/],
    [404, /not found/i],
    [429, /rate limit/i],
  ] as const) {
    setupHost({ secret: `err-${status}` });
    vi.stubGlobal("fetch", async () => new Response("{}", { status }));
    await scheduled(env);
    assert.match(collectText(render(env).panel), pattern);
  }

  // sink.cfg persistence & tray 24h count preserved while uncached range loads
  const cfgHost = setupHost({ secret: "cfg-token" });
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/stats/counters") {
      return Response.json({ data: [{ visits: 77, visitors: 30, referers: 4 }] });
    }
    return Response.json({ data: [] });
  });
  await scheduled(env);
  assert.equal(render(env).tray.title, "77");
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  setRange(1);
  assert.equal(cfgHost.storage.get("sink.cfg"), JSON.stringify({ range: 1 }));
  assert.equal(render(env).tray.title, "77");
  await event("lifecycle", { type: "stop" });

  // Locale fallback when app.locale throws + Intl.DisplayNames countryName
  setupHost({ navigatorLanguages: ["zh-CN"] });
  Object.assign($metrix, {
    caniuse: async () => {
      throw new Error("caniuse failed");
    },
  });
  await event("lifecycle", { type: "start" });
  assert.equal(countryName("US"), "美国");
  assert.equal(countryName(""), "未知");

  // prefers-reduced-motion disables chart appear animation
  reducedMedia.matches = true;
  reducedMedia.dispatchEvent(new Event("change"));
  const dstNow = new Date("2024-11-03T07:20:00Z");
  const [, , dstBuckets] = spanWindow(SPANS[0], dstNow, "America/New_York");
  const values = bucketize(
    [
      { x: "2024-11-03T05:00:00Z", y: 4 },
      { x: "2024-11-03T06:00:00Z", y: 9 },
    ],
    dstBuckets,
    true,
    "America/New_York",
  );
  assert.equal(values[21], 4);
  assert.equal(values[22], 9);
});
