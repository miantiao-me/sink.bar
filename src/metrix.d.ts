export interface MetrixEnv {
  id?: string;
  title?: string;
  reason?: string;
  inputs?: Record<string, unknown>;
}

export interface MetrixLifecyclePayload {
  type?: string;
}

declare global {
  const $metrix: {
    readonly platform?: string;
    readonly timeZone?: string;
    secret(name: string): string | undefined;
    invalidate(): void;
    openURL(url: string): void;
    togglePanel(): void;
    caniuse?(name: string): Promise<boolean>;
    system?(command: "app.locale"): Promise<string>;
  };
}
