[English](README.md) | 简体中文

# Sink 看板（Metrix.Bar）

在 [Metrix.Bar](https://metrix.bar/) 菜单栏与桌面小组件中随时查看 [Sink](https://github.com/miantiao-me/Sink) 或 [Slite](https://github.com/miantiao-me/Slite) 短链的访问与流量数据，并一键缩短剪贴板中的链接。

|                                                                                                                         看板                                                                                                                         |                                                                                                                        大号小组件                                                                                                                        |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/overview-zh-dark.webp" /><source media="(prefers-color-scheme: light)" srcset="docs/overview-zh-light.webp" /><img alt="Sink 看板" src="docs/overview-zh-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/widget-zh-dark.webp" /><source media="(prefers-color-scheme: light)" srcset="docs/widget-zh-light.webp" /><img alt="Sink 大号桌面小组件" src="docs/widget-zh-light.webp" /></picture> |

## 可以帮你做什么

- **菜单栏常驻 24 小时访问量**：随时查看过去 24 小时的短链访问总数，右键快速打开面板或刷新。
- **一键缩短并复制链接**：复制长链接后打开面板即可自动预填，点一下按钮或按回车即可生成短链并复制回剪贴板；已是当前 Sink 域名下的短链会直接复制而不重复创建。
- **查看趋势与热门排行**：支持在 `24H`、`7D`、`30D`、`90D` 之间快速切换（`Cmd/Ctrl+1`–`4`），对比访问量、访客数与来源的环比变化，并浏览热门短链、引荐来源和国家/地区。
- **桌面小组件**：在 macOS、Windows 与 Linux 上添加小、中、大尺寸系统小组件，复用面板的统计周期、趋势图和热门链接排行。

## 安装与连接

1. 需要 **Metrix.Bar 0.2.0+**。下载 [sink.bar](dist/sink.bar?raw=1) 并导入 [Metrix.Bar](https://metrix.bar/)。
2. 打开 Metrix.Bar 中的看板设置并填写：
   - **实例 URL**：你的 Sink 或 Slite 部署地址（例如 `https://sink.cool`）。
   - **站点令牌**：实例配置的 `NUXT_SITE_TOKEN`（安全保存在系统钥匙串中）。

## 设置项

| 设置项       | 默认值              | 说明                                       |
| ------------ | ------------------- | ------------------------------------------ |
| **实例 URL** | `https://sink.cool` | Sink 或 Slite 部署地址                     |
| **站点令牌** | _必填_              | 实例的 `NUXT_SITE_TOKEN`，保存在系统钥匙串 |

## 隐私与权限

- **密钥仅存本地**：站点令牌保存在系统钥匙串中，仅发送给已配置的实例 URL，并在展示服务端错误时自动脱敏。
- **网络范围**：仅连接你配置的实例 URL 与 `https://esm.sh`（供 Metrix.Bar 缓存运行时依赖）。
- **剪贴板**：展开面板时读取剪贴板以自动预填 HTTP(S) 链接，点击缩链按钮后将短链写回剪贴板。

## 开发

```sh
pnpm install
pnpm check
pnpm test
pnpm build
```

构建产物输出至 `dist/sink.bar`。

## 许可证

[Apache-2.0](LICENSE)。
