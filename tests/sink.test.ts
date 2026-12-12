import { count, percent } from "../src/format.ts";
import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import type { TreeNode } from "../src/bridge.ts";
import { event, render, scheduled } from "../src/index.ts";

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

function setupHost(options: { secret?: string; locale?: string; clipboardText?: string } = {}) {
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
    languages: ["en-US"],
    language: "en-US",
    clipboard: {
      readText: vi.fn(async () => clipboardText),
      writeText: vi.fn(async (text: string) => {
        if (clipboardWriteFail) throw new Error("clipboard denied");
        clipboardText = text;
        clipboardWrites++;
      }),
    },
  });

  const invalidate = vi.fn();
  const openURL = vi.fn();
  const togglePanel = vi.fn();
  const system = vi.fn(async () => options.locale ?? "en-US");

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
    system,
    openURL,
  };
}

beforeEach(async () => {
  setupHost();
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
  const registerShortcut = vi.fn(async () => {}).mockRejectedValueOnce(new Error("conflict"));
  const unregisterShortcut = vi.fn(async () => {});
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

test("opens settings from setup and recovers from an analytics failure with retry", async () => {
  const open = vi.fn();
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
