export interface MetrixEnv {
  id?: string;
  title?: string;
  reason?: string;
  inputs?: Record<string, unknown>;
}

export interface ShareItem {
  type?: string;
  url?: string;
  text?: string;
}

export interface MetrixEventPayload {
  type?: string;
  id?: string;
  text?: string;
  truncated?: boolean;
  accelerator?: string;
  items?: ShareItem[];
  inputs?: Record<string, unknown>;
  waitUntil?(promise: Promise<unknown>): void;
}

declare global {
  const $metrix: {
    readonly platform?: string;
    readonly timeZone?: string;
    secret(name: string): string | undefined;
    invalidate(): void;
    openURL(url: string): void;
    togglePanel(): void;
    outputs?(): { notch?: string };
    notch?: {
      setState?(state: "expanded" | "collapsed", opts?: { durationMs?: number }): Promise<unknown>;
    };
    settings?: {
      open?(opts?: { section?: string }): Promise<unknown> | void;
    };
    registerShortcut?(accelerator: string): Promise<unknown> | void;
    unregisterShortcut?(accelerator: string): Promise<unknown> | void;
    caniuse?(name: string): Promise<boolean>;
    system?(command: "app.locale"): Promise<string>;
  };
}
