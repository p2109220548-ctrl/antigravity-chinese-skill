<div align="center">

# Antigravity Chinese Skill · 反重力中文工作台

**非侵入式桌面端中文覆盖、双语指挥工作台与开发辅助套件**

零 npm 依赖 · 不碰 `app.asar` · MCP App 内嵌看板 · 一键还原英文

[中文](#中文) · [English](#english)

</div>

---

## 中文

### 这是什么

截至 Antigravity Desktop `2.42.0`，官方仍未内置界面语言切换。改写 `app.asar` 会在每次更新后失效，在 macOS 上还会破坏签名。

本套件走非侵入路线：规则与技能约束中文回复，`zh_overlay.mjs` 通过调试端口覆盖桌面端文本，`workbench_mcp.mjs` 提供零依赖 MCP 工作台。

关闭窗口或执行 `--restore` 即可切回英文。安装包、二进制与签名全程不动。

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

### What this is

As of Antigravity Desktop `2.42.0`, there is still no built-in language switch.

Patching `app.asar` breaks on updates and voids macOS code signatures.

This kit stays non-invasive. Rules keep replies Chinese, `zh_overlay.mjs` localizes UI, and `workbench_mcp.mjs` serves the workbench.

Close the window or run `--restore` to revert to English. The installer, binaries, and code signature stay untouched.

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

