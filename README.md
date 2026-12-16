English | [简体中文](README.zh-CN.md)

# Sink for Metrix.Bar

Track short-link visits, visitors, and top referrers from your [Sink](https://github.com/miantiao-me/Sink) or [Slite](https://github.com/miantiao-me/Slite) deployment, and shorten clipboard URLs in one click from [Metrix.Bar](https://metrix.bar/).

|                                                                                                                    Panel                                                                                                                     |                                                                                                                    Widget (Large)                                                                                                                     |                     Notch                      |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/overview-dark.webp" /><source media="(prefers-color-scheme: light)" srcset="docs/overview-light.webp" /><img alt="Sink panel" src="docs/overview-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/widget-dark.webp" /><source media="(prefers-color-scheme: light)" srcset="docs/widget-light.webp" /><img alt="Sink large desktop widget" src="docs/widget-light.webp" /></picture> | <img alt="Sink notch" src="docs/notch.webp" /> |

## What You Can Do

Drag the completed link into another app, share it via the system share sheet, or click the copy icon to put it on the clipboard.

- **Keep 24-hour visits in your menu bar and Notch**: See your last 24 hours of short-link visits at a glance, drop a URL onto the Notch on macOS/Windows to shorten it instantly, or use the tray menu to open the panel or refresh.
- **Shorten and copy URLs from anywhere**: Copy a long URL and open the panel to prefill automatically — click once or press Enter to shorten and copy it back, or trigger shortening via a global shortcut (`Shorten Clipboard URL`), text selection action, or system share action. URLs already on your Sink host are copied directly without creating duplicates.
- **Inspect traffic trends and top links**: Switch across `24H`, `7D`, `30D`, and `90D` (`Cmd/Ctrl+1`–`4`, `Cmd/Ctrl+R` to refresh, `Esc` to exit analytics or dismiss preview), compare visits, visitors, and referrers against the previous period, and browse top links, referrers, and localized country names.
- **Pin desktop widgets**: Add small, medium, or large widgets on macOS, Windows, or Linux that show snapshot summaries of the panel's metrics, chart, and top links.

## Install & Connect

1. Requires **Metrix.Bar 0.4.7+**. Download [sink.bar](dist/sink.bar?raw=1) and import it into [Metrix.Bar](https://metrix.bar/).
2. Open the dashboard settings in Metrix.Bar and enter:
   - **Instance URL**: Your Sink or Slite `http://` / `https://` deployment origin (for example `https://sink.cool`).
   - **Site Token**: Your instance's `NUXT_SITE_TOKEN` (stored securely in your OS Keychain).
   - **Shorten Clipboard URL** _(optional)_: Global keyboard shortcut to shorten the URL in your clipboard and copy the result.

## Settings

| Setting                   | Default             | What it controls                                                                    |
| ------------------------- | ------------------- | ----------------------------------------------------------------------------------- |
| **Instance URL**          | `https://sink.cool` | Your Sink or Slite deployment URL                                                   |
| **Site Token**            | _Required_          | Instance `NUXT_SITE_TOKEN` stored in OS Keychain                                    |
| **Shorten Clipboard URL** | _Optional_          | Optional global shortcut to shorten the URL currently in your clipboard and copy it |

## Privacy & Permissions

- **Token stays local**: Your site token is kept in your OS Keychain, sent only to your configured **Instance URL**, and redacted from server error messages.
- **Network access**: Connects only to your configured **Instance URL** and `https://esm.sh` (to load pinned open-source runtime UI libraries).
- **Clipboard, shortcut, share, and notifications**: Reads the clipboard on panel expand or when you trigger **Shorten Clipboard URL**; writes shortened links back on your action; uses native share when you click Share, and optional silent notifications when Notch feedback is unavailable.

## License

[Apache-2.0](LICENSE).
