# Sink Dashboard Design

## Command layout

Follow the Raycast Command layout in a 400 × 436 DIP glass flyout with custom 1 DIP hairline dividers (`Box`). Focus the URL field above the range selector. Four 40 DIP rows fit before the fold. Keep counts right aligned with tabular numerals and shorten long labels in the middle. Arrow keys wrap through the ranked links without changing the draft. Enter copies the keyboard selection or submits the draft. With an empty field, Enter copies the first link; when a long URL is typed or prefilled from the clipboard, no ranked row is falsely highlighted. Clicking a row copies it directly, and `Escape` returns from detailed analytics or dismisses the preview banner.

Keep the three primary metrics and 48 DIP trend in the same space as the draggable result, share action and copy feedback. Keep the input and footer still during loading, copying and retry, with spinning busy icons that respect `prefers-reduced-motion: reduce`. The footer opens the dashboard, refreshes the data and switches to detailed analytics. Editing the URL returns to the command list. Error states present labeled `Try again` and `Open Settings` actions.

Use the zinc neutrals and green scale from [Sink's dashboard theme](https://github.com/miantiao-me/Sink/blob/main/app/assets/css/tailwind.css). Use `#1b8a47` (light) / `#7bf1a8` (dark) for visits and `#015e2c` (light) / `#00c950` (dark) for visitors in the detailed chart so every bar clears 3:1 contrast on light glass and dark glass. Keep muted/faint text at `#52525c` on light glass. Use the redrawn centered `64×64` absolute-path vector lightning mark uniformly without oversized per-surface size overrides.

Use a 30 DIP range track with four 42 × 26 DIP radio segments. The selected fill, focus rings, caret and text selection use the dashboard accent. Keep retry and settings accessible by name. Use explicit `dimDisabled: false` with `disabledStyle` to avoid double dimming, and omit hover/press styles when disabled.

Square widgets stack the main metric, comparison and trend (retaining a placeholder box when series data is unavailable) with an absolute snapshot timestamp. Wide widgets place the trend beside the metric. The large widget adds comparisons and up to three ranked links. Windows uses the wide layout for small and the square layout for medium.

Sink monitors short-link traffic from a [Sink](https://github.com/miantiao-me/Sink) or [Slite](https://github.com/miantiao-me/Slite) deployment and lets you shorten and copy URLs straight from the panel, Notch, selection action, share sheet, or global shortcut.

## Capabilities

- **Menu bar / tray**: Displays 24-hour visits beside the monochrome Sink vector mark (preserved across range switches without flicker), with quick actions to open the panel or refresh.
- **Panel**: Switch between `24H`, `7D`, `30D`, and `90D` ranges (`Cmd/Ctrl+1`–`4`, `Cmd/Ctrl+R` to refresh, `Escape` to return from analytics or dismiss preview); inspect visits, visitors, and referrers with period-over-period deltas; explore the `$metrix.timeZone`-aligned visits/visitors bar chart and top links, referrers, and localized countries (`Intl.DisplayNames` with static fallback). Validates `baseURL` strictly to `http://` / `https://` without embedded credentials.
- **Quick URL shortener**: Opening the panel prefills an HTTP(S) URL from the clipboard; typing and pasting also work. External shortening also runs from Notch drag-and-drop transfer, selection action, share action, or the optional `shortenShortcut` global shortcut with request/session race isolation. Existing links on the configured Sink host (excluding `/dashboard` and `/api` routes) are copied directly without creating a duplicate. If writing to the clipboard fails after creation, clicking retries copying the retained short URL without creating another link.
- **Notch**: Compact view stays within 36 DIP by showing a 14px status icon for shorten progress/success/error and 24-hour visits at rest, alongside a minimal icon view and dark-isolated expanded view showing drag-and-drop or configuration hints and quick copy/share/open actions. Temporary activity expires via timer invalidation. Omitted on Linux.
- **System widgets**: Small, medium, and large widgets reuse the panel's selected period, absolute snapshot timestamp, metrics, trend, and top links (including Windows layouts) without extra service requests.
- **Localization**: Follows `app.locale` (with `navigator.languages` fallback and error handling) in English, Simplified Chinese, Traditional Chinese, Japanese, and Korean.
