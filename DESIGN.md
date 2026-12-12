# Sink Dashboard Design

## Command layout

Follow the Raycast Command layout in a 400 × 436 DIP glass flyout. Focus the URL field above the range selector. Four 40 DIP rows fit before the fold. Keep counts right aligned and shorten long labels in the middle. Arrow keys wrap through the ranked links without changing the draft. Enter copies the keyboard selection or submits the draft. With an empty field, Enter copies the first link. Clicking a row copies it directly.

Keep the three primary metrics and 48 DIP trend in the same space as the draggable result, share action and copy feedback. Keep the input and footer still during loading, copying and retry. The footer opens the dashboard, refreshes the data and switches to detailed analytics. Editing the URL returns to the command list.

Use the zinc neutrals and green scale from [Sink's dashboard theme](https://github.com/miantiao-me/Sink/blob/main/app/assets/css/tailwind.css). Use a light green for visits and a deeper green for visitors in the detailed chart. Use darker shades of the same scale on light backgrounds for contrast.

Use a 30 DIP range track with four 42 × 26 DIP radio segments. The selected fill, focus rings, caret and text selection use the dashboard accent. Keep retry and settings accessible by name and tooltip. Dim unavailable actions without moving adjacent controls.

Square widgets stack the main metric, comparison and trend. Wide widgets place the trend beside the metric. The large widget adds comparisons and up to three ranked links. Windows uses the wide layout for small and the square layout for medium.

Sink monitors short-link traffic from a [Sink](https://github.com/miantiao-me/Sink) or [Slite](https://github.com/miantiao-me/Slite) deployment and lets you shorten and copy URLs straight from the panel.

## Capabilities

- **Menu bar / tray**: Displays 24-hour visits beside the monochrome Sink mark, with quick actions to open the panel or refresh.
- **Panel**: Switch between `24H`, `7D`, `30D`, and `90D` ranges (`Cmd/Ctrl+1`–`4`, `Cmd/Ctrl+R` to refresh); inspect visits, visitors, and referrers with period-over-period deltas; explore the visits/visitors bar chart and top links, referrers, and countries.
- **Quick URL shortener**: Opening the panel prefills an HTTP(S) URL from the clipboard; typing and pasting also work. Existing links on the configured Sink host (excluding `/dashboard` and `/api` routes) are copied directly without creating a duplicate. If writing to the clipboard fails after creation, clicking retries copying the retained short URL without creating another link.
- **System widgets**: Small, medium, and large widgets reuse the panel's selected period, metrics, trend, and top links without extra service requests.
- **Localization**: Follows `app.locale` (with `navigator.languages` fallback) in English, Simplified Chinese, Traditional Chinese, Japanese, and Korean.
