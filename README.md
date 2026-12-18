<div align="center">

# Antigravity Chinese Skill · 反重力中文工作台

**非侵入式桌面端中文覆盖、双语指挥工作台与开发辅助套件**

零 npm 依赖 · 不碰 `app.asar` · MCP App 内嵌看板 · 一键还原英文

![Antigravity 2.42.0](https://img.shields.io/badge/Antigravity-2.42.0-2563EB?style=flat-square)
![Release v0.6.0](https://img.shields.io/badge/Release-v0.6.0-7C3AED?style=flat-square)
![Glossary 4028](https://img.shields.io/badge/Glossary-4%2C028%20entries-059669?style=flat-square)
![Node 22+](https://img.shields.io/badge/Node.js-22%2B%20%C2%B7%200%20npm%20deps-D97706?style=flat-square)
![MIT License](https://img.shields.io/badge/License-MIT-475569?style=flat-square)

[中文](#中文) · [English](#english)

</div>

---

## 中文

### ✨ 核心设计与优势

截至 Antigravity Desktop `2.42.0`，客户端仍未提供内置语言切换。社区常见的静态改包方案（解包重封 `app.asar`）不仅会在每次客户端热更新后失效，在 macOS 上还会直接破坏应用代码签名。

> [!NOTE]
> 本套件采用 **「运行时渲染层覆盖 + 词典解耦 + 启动器自动化」** 的非侵入路线，兼顾工程安全性与日常零门槛体验。

- 🛡️ **零改包，保持安装包与签名完整** ![安全：零改包不破签名](https://img.shields.io/badge/%E5%AE%89%E5%85%A8-%E9%9B%B6%E6%94%B9%E5%8C%85%E4%B8%8D%E7%A0%B4%E7%AD%BE%E5%90%8D-059669?style=flat-square)

  全程不修改 `app.asar`、主程序二进制或系统文件，完整保留 macOS 代码签名与官方自动更新链路。正常退出或执行 `--restore` 即可无痕还原英文原版，无需重装覆盖。

- 🎯 **独立词典热注入，精准隔离防误译** ![精准：独立词典热注入](https://img.shields.io/badge/%E7%B2%BE%E5%87%86-%E7%8B%AC%E7%AB%8B%E8%AF%8D%E5%85%B8%E7%83%AD%E6%B3%A8%E5%85%A5-2563EB?style=flat-square)

  `bin/zh_overlay.mjs` 通过 Chrome DevTools Protocol (CDP) 附着渲染层进行运行时词汇注入，词典（`bin/glossary.zh.json`，含 **4,028 条词条与 55 项保留词**）与客户端解耦，版本更新后可通过 `--harvest` 快速增量补词。内置 **43 条 DOM 隔离选择器**，严格屏蔽代码编辑器、终端、输入框、会话正文及模型/快捷键标识，避免破坏工作区内容。

- 🚀 **告别日常命令行，快捷方式双击直启** ![省心：快捷方式双击直启](https://img.shields.io/badge/%E7%9C%81%E5%BF%83-%E5%BF%AB%E6%8D%B7%E6%96%B9%E5%BC%8F%E5%8F%8C%E5%87%BB%E7%9B%B4%E5%90%AF-7C3AED?style=flat-square)

  传统 CDP 方案需要每次手动打开终端、拼接 `--remote-debugging-port` 参数并挂起脚本。本套件提供**快捷方式启动器 + `hooks/` 会话钩子守护**：一次性配置完成后，日常直接点击图标即可启动客户端，后台自动完成端口拉起、词典注入与 `--watch` 掉线补注，无需再接触命令行。

- 🧩 **零 npm 依赖与 MCP 双语工作台** ![轻量：零依赖工作台](https://img.shields.io/badge/%E8%BD%BB%E9%87%8F-%E9%9B%B6%E4%BE%9D%E8%B5%96%E5%B7%A5%E4%BD%9C%E5%8F%B0-D97706?style=flat-square)

  核心引擎基于原生 Node.js 22+ ESM 实现，零第三方 `npm` 依赖。配套 `bin/workbench_mcp.mjs` 提供内嵌式 MCP 双语看板（轨迹、Token 体检与工作区健康检查）、中文回复规范（`rules/AGENTS.md`）与只读评审代理（`agents/report-auditor.md`）。

> [!TIP]
> 相比静态改包方案：官方热更新不断、macOS 签名不破、随时执行 `--restore` 或关闭窗口即可无痕切回英文。

### 五大模块

| 模块 | 位置 | 作用 |
| :--- | :--- | :--- |
| 中文工作台 MCP | `mcp_config.json`、`bin/workbench_mcp.mjs`、`bin/workbench.html` | 零依赖 Node 22+ 服务端与双语看板，覆盖轨迹、Token 体检与健康检查 |
| 中文规则与技能 | `rules/AGENTS.md`、`skills/` | 约束最终回复与文档用简体中文，提供界面、权限与汉化速查 |
| 词典与覆盖引擎 | `bin/zh_overlay.mjs`、`bin/glossary.zh.json` | 4,028 条词条、55 项保留词、43 条隔离选择器，支持 `--watch` 防掉与 `--harvest` 采词 |
| 安装与自检脚本 | `bin/sync_plugin.py`、`bin/validate_plugin.py` | 一键安装并校验 SHA-256，按规范离线检查整包 |
| 只读评审代理 | `agents/report-auditor.md` | 交付前独立评审，只读不写，输出等级、阻塞项与核验清单 |

### 四层汉化方案

| 层级 | 手段 | 覆盖对象 | 改安装包 | 回滚方式 |
| :---: | :--- | :--- | :---: | :--- |
| **L0** | 插件规则、中文技能与术语表 | 对话输出与操作指引 | 否 | 页面内关闭开关 |
| **L1** | OpenVSX 简体中文语言包加 `locale` 设置 | IDE 与扩展 | 否 | 删除 `locale` 键 |
| **L2** | `zh_overlay.mjs` 通过 CDP 覆盖渲染层 | 桌面端界面 | 否 | `--restore` 或重启 |
| **L3** | 静态修改 `app.asar`（本套件拒绝） | 安装包文件 | 是 | 覆盖重装 |

### 快速开始

环境要求：

- Node.js 22 或以上，运行 `bin/workbench_mcp.mjs` 与 `bin/zh_overlay.mjs`。
- Python 3.10 或以上，可选，运行安装同步与离线自检脚本。
- Google Antigravity 桌面端，`2.42.0` 已实机验证。

#### 1. 克隆并安装

```bash
git clone https://github.com/p2109220548-ctrl/antigravity-chinese-skill.git
cd antigravity-chinese-skill
python3 bin/sync_plugin.py --dry-run
python3 bin/sync_plugin.py
```

Windows 把 `python3` 换成 `python`。插件默认安装至 `~/.gemini/config/plugins/antigravity-chinese-skill`，跳过 `.github`、`tests`、`dist` 与 `docs`。

安装后在 Customizations 页面启用 **反重力中文工作台 · ZH Workbench**。

可在对话中直接调用 `zh_workbench` 与 `zh_workspace_health` 工具，或在看板交互操作。

#### 2. 离线自检

```bash
node bin/zh_overlay.mjs --dry-run
python3 bin/validate_plugin.py . --strict --json
```

第一条校验词典、44 条隔离用例与 21 条采词规则。第二条按规范检查清单、MCP 配置、技能、代理与规则，`--strict` 视警告为失败。

#### 3. 启动桌面端中文覆盖

先给 Antigravity 带上调试端口启动，再附着注入。不同平台命令如下：

macOS：

```bash
"/Applications/Antigravity.app/Contents/MacOS/Antigravity" --remote-debugging-port=9333
node bin/zh_overlay.mjs --attach --port 9333
```

Linux：

```bash
antigravity --remote-debugging-port=9333
node bin/zh_overlay.mjs --attach --port 9333
```

Windows PowerShell：

```powershell
& "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe" --remote-debugging-port=9333
node bin/zh_overlay.mjs --attach --port 9333
```

更省事的方式是完全退出 Antigravity（含托盘图标），由脚本启动并常驻守护：

```bash
node bin/zh_overlay.mjs --launch --watch --port 9333
```

#### 4. 采集尚未翻译的英文标签

`--harvest` 只读采集，不改 DOM，也不残留全局变量。词条会先去重再汇总：

```bash
node bin/zh_overlay.mjs --harvest --port 9333
node bin/zh_overlay.mjs --harvest --port 9333 --out harvest.json
```

采到的候选可直接补进 `bin/glossary.zh.json`，再跑一次 `--dry-run` 复查。

#### 5. 还原英文

```bash
node bin/zh_overlay.mjs --restore --port 9333
```

### 目录结构

```text
antigravity-chinese-skill/
├── README.md                     项目说明（中英双语）
├── SKILL.md                      AI Agent 根目录技能入口
├── LICENSE                       MIT 协议
├── plugin.json                   Antigravity 插件清单
├── mcp_config.json               MCP 服务端配置清单
├── agents/
│   └── report-auditor.md         只读评审代理
├── assets/
│   └── logo.svg                  矢量徽标
├── rules/
│   └── AGENTS.md                 中文回复与术语规范
├── bin/
│   ├── workbench_mcp.mjs         零依赖 Node 22+ MCP 服务端
│   ├── workbench.html            中英双语 5 页签 MCP 工作台看板
│   ├── zh_overlay.mjs            零依赖 CDP 覆盖与守护引擎
│   ├── glossary.zh.json          4,028 条中文词典与 55 项保留词
│   ├── sync_plugin.py            安装与 SHA-256 校验
│   └── validate_plugin.py        离线 Schema 自检
├── skills/
│   ├── agy-zh-guide/             界面、设置与快捷键速查
│   └── agy-localize/             四层汉化决策与排障
├── docs/
│   ├── Antigravity_完全使用操作指南.md
│   └── Antigravity_汉化调研与架构分析.md
└── .github/
    └── workflows/ci.yml          双平台持续集成与脱敏扫描
```

### 已知边界

- 没有调试端口时，`--launch` 只给重启指引，不会结束正在运行的进程。
- `--watch` 每 2 秒轮询，只在目标未注入时补注，不做其他干预。
- 模型名、快捷键与思考档位保留英文原文，避免误译。
- 会话标题、正文、编辑器、终端与输入框属于隔离区，永不翻译。
- 工作台服务端全只读扫描，目标目录不存在时自动降级为空结构。

### 扩展文档

- [操作指南](docs/Antigravity_完全使用操作指南.md)：界面、权限、引用、工作区与 MCP 手册。
- [调研与架构分析](docs/Antigravity_汉化调研与架构分析.md)：客户端架构解剖与社区方案对比。

### 许可

本项目采用 [MIT License](LICENSE) 开源。

---

## English

### ✨ Core design & advantages

As of Antigravity Desktop `2.42.0`, there is still no built-in language switch. Common static patchers that unpack and repack `app.asar` break on every client update and void macOS code signatures.

> [!NOTE]
> This kit combines **runtime rendering-layer overlay + decoupled glossary + automated launcher** — engineering safety with zero-friction daily use.

- 🛡️ **Zero patching, intact installer & signature** ![Safety: Zero Patch](https://img.shields.io/badge/Safety-Zero_Patch-059669?style=flat-square)

  Never touches `app.asar`, main binaries, or system files — preserving macOS code signatures and official auto-updates. Close the window or run `--restore` to revert cleanly to English without reinstalling.

- 🎯 **Decoupled glossary hot-injection & strict isolation** ![Precision: Decoupled Glossary](https://img.shields.io/badge/Precision-Decoupled_Glossary-2563EB?style=flat-square)

  `bin/zh_overlay.mjs` attaches via Chrome DevTools Protocol (CDP) at runtime using a decoupled glossary (`bin/glossary.zh.json`, **4,028 entries & 55 preserved terms**), with `--harvest` for fast incremental updates. **43 DOM isolation selectors** shield editors, terminals, inputs, message bodies, model names, and shortcuts from accidental translation.

- 🚀 **Double-click launch, no daily terminal** ![UX: One-Click Launch](https://img.shields.io/badge/UX-One--Click_Launch-7C3AED?style=flat-square)

  Traditional CDP setups require manually passing `--remote-debugging-port` and keeping a script running. With the **shortcut launcher + `hooks/` session guard**, a one-time setup lets you click the app icon as usual while port launch, overlay injection, and `--watch` re-injection happen silently in the background.

- 🧩 **Zero npm deps & bilingual MCP workbench** ![Lightweight: 0 npm Deps](https://img.shields.io/badge/Lightweight-0_npm_Deps-D97706?style=flat-square)

  Built on native Node.js 22+ ESM with zero third-party `npm` dependencies. Bundled `bin/workbench_mcp.mjs` provides a bilingual MCP dashboard (traces, token auditing, workspace health), Chinese response rules (`rules/AGENTS.md`), and a read-only auditor (`agents/report-auditor.md`).

> [!TIP]
> Updates keep flowing, macOS signatures stay valid, and switching back to English is always one `--restore` away.

### Five modules

| Module | Location | Purpose |
| :--- | :--- | :--- |
| ZH Workbench MCP | `mcp_config.json`, `bin/workbench_mcp.mjs`, `bin/workbench.html` | Zero-dependency Node 22+ MCP server and bilingual 5-tab UI for traces, tokens and health |
| Rules and skills | `rules/AGENTS.md`, `skills/` | Keep replies in Chinese and answer UI questions with English originals |
| Dictionary and overlay | `bin/zh_overlay.mjs`, `bin/glossary.zh.json` | 4,028 entries, 55 preserved terms, 43 text isolation selectors, `--watch` guard and `--harvest` |
| Install and check | `bin/sync_plugin.py`, `bin/validate_plugin.py` | Copy into the plugin folder with SHA-256 checks, then validate offline |
| Read-only auditor | `agents/report-auditor.md` | Independent pre-delivery review with grades and a verification list |

### Four localization layers

| Layer | Method | Scope | Patches installer | Rollback |
| :---: | :--- | :--- | :---: | :--- |
| **L0** | Plugin rules, Chinese skills and glossary | Chat output and guidance | No | Toggle off in the app |
| **L1** | Simplified Chinese language pack plus a `locale` setting | IDE and extensions | No | Remove the `locale` key |
| **L2** | CDP overlay from `zh_overlay.mjs` | Desktop UI | No | `--restore` or restart |
| **L3** | Static `app.asar` patch (refused here) | Installer files | Yes | Reinstall over it |

### Quick start

Requirements:

- Node.js 22 or newer for `bin/workbench_mcp.mjs` and `bin/zh_overlay.mjs`.
- Python 3.10 or newer, optional, for the install and validation scripts.
- Google Antigravity desktop, verified on `2.42.0`.

#### 1. Clone and install

```bash
git clone https://github.com/p2109220548-ctrl/antigravity-chinese-skill.git
cd antigravity-chinese-skill
python3 bin/sync_plugin.py --dry-run
python3 bin/sync_plugin.py
```

On Windows use `python` instead of `python3`.

Files install to `~/.gemini/config/plugins/antigravity-chinese-skill`; `.github`, `tests`, `dist`, and `docs` are skipped.

Then enable **反重力中文工作台 · ZH Workbench** on the Customizations page. Call `zh_workbench` or `zh_workspace_health` in chat anytime.

#### 2. Offline self-check

```bash
node bin/zh_overlay.mjs --dry-run
python3 bin/validate_plugin.py . --strict --json
```

The first checks the glossary, 44 isolation cases, and 21 harvest rules offline.

The second validates manifest, MCP config, skills, agents, and rules.

#### 3. Start the Chinese overlay

Launch Antigravity with a debugging port, then attach. Per platform:

macOS:

```bash
"/Applications/Antigravity.app/Contents/MacOS/Antigravity" --remote-debugging-port=9333
node bin/zh_overlay.mjs --attach --port 9333
```

Linux:

```bash
antigravity --remote-debugging-port=9333
node bin/zh_overlay.mjs --attach --port 9333
```

Windows PowerShell:

```powershell
& "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe" --remote-debugging-port=9333
node bin/zh_overlay.mjs --attach --port 9333
```

Or quit Antigravity completely, including the tray icon, and let the script start and guard it:

```bash
node bin/zh_overlay.mjs --launch --watch --port 9333
```

#### 4. Harvest untranslated labels

`--harvest` is read-only. It never writes the DOM or leaves a global behind:

```bash
node bin/zh_overlay.mjs --harvest --port 9333
node bin/zh_overlay.mjs --harvest --port 9333 --out harvest.json
```

Add the candidates to `bin/glossary.zh.json`, then rerun `--dry-run` to confirm.

#### 5. Restore English

```bash
node bin/zh_overlay.mjs --restore --port 9333
```

### Layout

```text
antigravity-chinese-skill/
├── README.md                     Bilingual project guide
├── SKILL.md                      Root skill entry for agents
├── LICENSE                       MIT license
├── plugin.json                   Antigravity manifest
├── mcp_config.json               MCP server configuration
├── agents/report-auditor.md      Read-only review agent
├── assets/logo.svg               Vector logo
├── rules/AGENTS.md               Chinese reply and terminology rules
├── bin/workbench_mcp.mjs         Zero-dependency Node 22+ MCP server
├── bin/workbench.html            Bilingual 5-tab MCP workbench UI
├── bin/zh_overlay.mjs            Zero-dependency CDP overlay engine
├── bin/glossary.zh.json          4,028 entries and 55 preserved terms
├── bin/sync_plugin.py            Installer with SHA-256 checks
├── bin/validate_plugin.py        Offline schema validator
├── skills/agy-zh-guide/          UI, settings and shortcut reference
├── skills/agy-localize/          Four-layer localization decisions
├── docs/                         Operation guide and architecture notes
└── .github/workflows/ci.yml      Continuous integration
```

### Known limits

- `--launch` never kills a running process.
- `--watch` polls every two seconds.
- Model names, shortcuts and thinking levels stay English.
- Titles, bodies, editors, terminals and inputs stay untranslated.
- All MCP scans are read-only and degrade cleanly when folders are missing.

### Documents

See the [Operation guide](docs/Antigravity_完全使用操作指南.md) for UI, permissions, mentions, workspaces, and MCP.

See the [Architecture notes](docs/Antigravity_汉化调研与架构分析.md) for client internals and community approaches.

### License

Released under the [MIT License](LICENSE).

## 自动启动 / Auto-start

运行 `powershell -File bin/install_autostart.ps1`，开始菜单与桌面的 Antigravity 快捷方式会改走 `bin/zh_autostart.vbs`，先无窗口执行 `--launch --notify --port 9333`（返回 0 后再后台拉起 `--watch`），遇到占锁先唤醒已运行窗口并弹出异常提示，以后直接点图标即自动汉化。原快捷方式备份为 `.lnk.agybak`，`-Uninstall` 可还原。`hooks/ensure_overlay.py` 可作为 SessionStart 钩子，在调试端口已开放时后台拉起守护。

Run `bin/install_autostart.ps1` once; shortcuts run `bin/zh_autostart.vbs` (`--launch --notify`, then background `--watch`) to focus existing windows or launch with debug port and keep the overlay attached. Use `-Uninstall` to restore.

