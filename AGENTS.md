# qcommunity (QHub) Guidelines

- **技术栈与代码风格**：React 19 + TypeScript 5 + Vite 6 + React Router 7 + TanStack Query 5 + i18next / react-i18next（`Apache-2.0`）。JS/TS 用 4 空格缩进、单引号、无分号；组件与页面用 `PascalCase` 文件名与 `.tsx` 函数组件；请求统一走 `src/utils/request.js`。
- **Material Design 3 主线规范**（`:root[data-ui="modern"]`）：
  - 色彩由 `@material/material-color-utilities`（`src/utils/m3Theme.js`）动态生成并同步 `<meta name="color-scheme">`，支持 `prefers-contrast: more` 与 `forced-colors: active`。
  - 交互与布局复用 `@material/web`（`src/plugins/material3.ts`）与 `src/components/ui/` 原语（`UiButton`、`UiSwitch`、`UiTabs`、`UiSearchField`、`UiPageHeader`、`UiStatCard`、`UiStatGrid`、`UiStatePanel`、`UiDocLayout`、`AppNavigation`），遵循 5 级 Surface Container、Shape Scale、State Layers（Hover 8%、Focus/Pressed 10%～12%）、Emphasized Motion（适配 `prefers-reduced-motion`）与流体 Type Scale（`65ch`、`text-wrap: balance/pretty`、`tabular-nums`）。
- **硬性禁则**：全界面及 `src/locales/` 严禁 `·`（U+00B7）；严禁背景光斑、闪光、霓虹发光与扫光动画（首页/登录页 `<canvas>` 背景须配高对比度 M3 实色容器）；严禁无意义 eyebrow 与冗余说明文字。
- **国际化与安全**：新增/修改文案须同步更新 `src/locales/zh.json`、`en.json` 与 `pageMessages/{zh,en}/`；富文本须经 `dompurify` / `src/utils/safeMarkdown.js` 消毒。
- **认证与槽位**：CAS 登录经 `/cas` 与 `@quantumoriginal/login-sdk`（`clientId: qcommunity`）；状态槽位 `1` 生存、`4` 创造、`5` Thulium。
- **验证**：`npm run typecheck && npm run lint && npm test && npm run build && npm run test:auth && npm run test:transport && npm run test:card-theme`（Playwright 套件使用 Mock QAPI 响应，汇报时须注明）。
