English | [简体中文](README.zh-CN.md)

# Sink for Metrix.Bar

Track short-link visits, visitors, and top referrers from your [Sink](https://github.com/miantiao-me/Sink) or [Slite](https://github.com/miantiao-me/Slite) deployment, and shorten clipboard URLs in one click from [Metrix.Bar](https://metrix.bar/).

|                                                                                                                    Panel                                                                                                                     |                                                                                                                    Widget (Large)                                                                                                                     |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/overview-dark.webp" /><source media="(prefers-color-scheme: light)" srcset="docs/overview-light.webp" /><img alt="Sink panel" src="docs/overview-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/widget-dark.webp" /><source media="(prefers-color-scheme: light)" srcset="docs/widget-light.webp" /><img alt="Sink large desktop widget" src="docs/widget-light.webp" /></picture> |

## What You Can Do

- **Keep 24-hour visits in your menu bar**: See your last 24 hours of short-link visits at a glance, with quick menu actions to open the panel or refresh.
- **Shorten and copy URLs without leaving your work**: Copy a long URL, open the panel, and it prefills automatically — click once or press Enter to shorten and copy it back. URLs already on your Sink host are copied directly without creating duplicates.
- **Inspect traffic trends and top links**: Switch across `24H`, `7D`, `30D`, and `90D` (`Cmd/Ctrl+1`–`4`), compare visits, visitors, and referrers against the previous period, and browse top links, referrers, and countries.
- **Pin desktop widgets**: Add small, medium, or large widgets on macOS, Windows, or Linux that reuse the panel's metrics, chart, and top links.

## Install & Connect

1. Requires **Metrix.Bar 0.2.0+**. Download [sink.bar](dist/sink.bar?raw=1) and import it into [Metrix.Bar](https://metrix.bar/).
2. Open the dashboard settings in Metrix.Bar and enter:
   - **Instance URL**: Your Sink or Slite deployment origin (for example `https://sink.cool`).
   - **Site Token**: Your instance's `NUXT_SITE_TOKEN` (stored securely in your OS Keychain).

## Settings

| Setting          | Default             | What it controls                                 |
| ---------------- | ------------------- | ------------------------------------------------ |
| **Instance URL** | `https://sink.cool` | Your Sink or Slite deployment URL                |
| **Site Token**   | _Required_          | Instance `NUXT_SITE_TOKEN` stored in OS Keychain |

## Privacy & Permissions

- **Token stays local**: Your site token is kept in your OS Keychain, sent only to your configured Instance URL, and redacted from server error messages.
- **Network access**: Connects only to your configured `Instance URL` and `https://esm.sh` (for cached runtime libraries).
- **Clipboard**: Reads the clipboard on panel expand to prefill HTTP(S) URLs and writes shortened links back when you click the button.

## Development

```sh
pnpm install
pnpm check
pnpm test
pnpm build
```

The build writes the importable bundle to `dist/sink.bar`.

## License

[Apache-2.0](LICENSE).
