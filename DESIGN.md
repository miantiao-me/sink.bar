# Sink Dashboard Design

Sink monitors short-link traffic from a [Sink](https://github.com/miantiao-me/Sink) or [Slite](https://github.com/miantiao-me/Slite) deployment and lets you shorten and copy URLs straight from the panel.

## Capabilities

- **Menu bar / tray**: Displays 24-hour visits beside the monochrome Sink mark, with quick actions to open the panel or refresh.
- **Panel**: Switch between `24H`, `7D`, `30D`, and `90D` ranges (`Cmd/Ctrl+1`–`4`, `Cmd/Ctrl+R` to refresh); inspect visits, visitors, and referrers with period-over-period deltas; explore the visits/visitors bar chart and top links, referrers, and countries.
- **Quick URL shortener**: Opening the panel prefills an HTTP(S) URL from the clipboard; typing and pasting also work. Existing links on the configured Sink host (excluding `/dashboard` and `/api` routes) are copied directly without creating a duplicate. If writing to the clipboard fails after creation, clicking retries copying the retained short URL without creating another link.
- **System widgets**: Small, medium, and large widgets reuse the panel's selected period, metrics, trend, and top links without extra service requests.
- **Localization**: Follows `app.locale` (with `navigator.languages` fallback) in English, Simplified Chinese, Traditional Chinese, Japanese, and Korean.
