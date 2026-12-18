---
name: agy-zh-guide
description: 当用户询问 Antigravity 桌面端界面布局、设置项、权限预设、斜杠命令、CLI 用法或快捷键，需要中英对照、定位入口或解释某项功能时使用。
---

# Antigravity 中文操作指南

用中文讲清英文界面里的位置、名称与行为，并给出可以直接点击或输入的英文原名。

## 何时用

- 用户问某个按钮、面板、设置项在哪，或问它到底做什么。
- 用户需要中英对照，或在英文界面里按名字找功能。
- 用户问斜杠命令、CLI 子命令、快捷键能不能用、怎么用。
- 用户问权限为什么被拦、为什么没有 Proceed 按钮。

## 三步回答法

1. 先判问题属于哪一类，按下表读对应参考文件，不凭印象作答。
2. 回答里同时给英文原名与中文解释，写成 `Request Review`（逐次审阅）这种形式。
3. 涉及版本差异、本机缺失能力或未核实项时，直接说不确定，并给出验证命令。

## 问题分流

| 用户问的是 | 读这份 |
| :--- | :--- |
| 左侧栏、会话画布、@ 引用、侧栏、概览、产物审阅 | [app-ui.md](references/app-ui.md) |
| 设置页分类、权限四档、沙箱、浏览器策略 | [settings.md](references/settings.md) |
| 斜杠命令、CLI 子命令、headless、安装与验证 | [slash-cli.md](references/slash-cli.md) |
| 快捷键、分屏键位、终端键位 | [shortcuts.md](references/shortcuts.md) |
| 某个词该译成什么、哪些词不翻 | [glossary.md](references/glossary.md) |

## 桌面端布局速记

左侧栏自上而下固定六项，顺序不要记错。

| 英文 | 中文 | 说明 |
| :--- | :--- | :--- |
| New Conversation | 新建会话 | 顶部主按钮 |
| Conversation History | 会话历史 | 按项目与时间分组 |
| Automations | 自动化 | 原 Scheduled Tasks，定时开新会话 |
| Projects | 项目 | 右侧加号可建本地、远程与 SSH 项目 |
| Customizations | 定制 | 技能、规则、插件、MCP 的入口 |
| Settings | 设置 | 左栏底部，项目旁齿轮也可进 |

主区中部是消息流，底部是消息框。空消息框的占位提示原文是 `Ask anything, @ to mention, / for actions`。

消息框内从左到右依次是模型选择器、权限预设选择器、麦克风与语音模式按钮。

会话右上角是 `Overview`（概览）面板，默认展开，按会话记住折叠状态。

右侧可拉出 `Side Panel`（侧边面板），用标签页承载产物、文件、差异、终端与子代理会话。

## 双界面布局

Settings 的 `Interface layout` 只有两个值。两种布局共用同一套代理、模型、权限、技能与插件。

| 布局 | 适用 | 差异 |
| :--- | :--- | :--- |
| Software Engineering | 写代码 | 概览含 Review、Terminal、Files |
| Knowledge Work | 写文档与调研 | 概览改称 Folders，去掉 Review 与 Terminal |

## @ 引用速记

消息框输入 `@` 打开分类菜单。单独一个 `@` 只列 Rules 与 Conversation。

| 引用对象 | 输入 | 代理实际收到 |
| :--- | :--- | :--- |
| 文件与文件夹 | `@` 加名称片段 | 完整路径，需要时自行读取 |
| 规则 | `@rules:` | 规则全文 |
| 历史会话 | `@conversation:` | 会话标题与 ID |
| 选中文本 | 选中后点 Quote | 被引用的原文 |
| 行区间 | 文件内选中后 Quote | 路径与行号，不送原文 |
| 终端输出 | 终端内选中后 Quote | 所选输出，最多最后 8 KB |

## 权限四档

权限引擎把每次敏感操作表达为 `action(target)`，跨三张表评估，优先级是 Deny 高于 Ask，Ask 高于 Allow。

| 预设 | 终端沙箱 | 终端命令 | 文件访问 |
| :--- | :--- | :--- | :--- |
| Request Review | 关闭 | 一律询问 | 仅工作区 |
| Default | 开启 | 沙箱内放行，沙箱外询问 | 工作区加临时目录 |
| Auto | 开启 | 沙箱内放行，沙箱外自动评估 | 工作区加临时目录 |
| Turbo | 关闭 | 无限制放行 | 整个文件系统 |

企业账号使用旧权限体系，设置里不显示权限预设。细节见 [settings.md](references/settings.md)。

## 高频问答

问：计划卡片上没有 `Proceed` 按钮怎么办。

答：把计划审阅策略设成 `Always Proceed` 时，卡片可能不出现按钮，直接在消息框回复 `proceed`。

问：为什么点 Allow 之后同样的命令还问。

答：`command` 规则按词前缀字面匹配。命令里出现 `$(...)`、反引号、重定向或非字面命令名时，前缀匹配整体失效，只有整行逐字命中才放行。

问：`localhost:3000` 放行了，`localhost:8080` 为什么还拦。

答：浏览器授权按端口隔离。要放开全部端口，规则里只写 `localhost`。

## CLI 本机实况

本机 `agy` 不在 PATH，直接敲命令会失败。不要据此断言 CLI 不可用，按下面三步核实。

1. 查 PATH 与默认安装位，确认是否已装：
   ```bash
   where agy
   ls "$LOCALAPPDATA/agy/bin" 2>/dev/null
   ```
2. 未安装时用官方脚本安装，Windows 走 PowerShell：
   ```powershell
   irm https://antigravity.google/cli/install.ps1 | iex
   ```
3. 装完关掉终端重开，再跑 `agy --version` 验证。

未安装期间，凡是 CLI 专有能力（`-p` headless、`--output-format`、`agy acp`）只能作对照说明，不能说成本机可用。

## 快捷键十条

完整表见 [shortcuts.md](references/shortcuts.md)。macOS 用 Cmd，Windows 与 Linux 换成 Ctrl。

| 动作 | macOS | Windows 与 Linux |
| :--- | :--- | :--- |
| 会话检索 | Cmd 加 K | Ctrl 加 K |
| 文件检索 | Cmd 加 P | Ctrl 加 P |
| 命令面板 | Cmd 加 Shift 加 P | Ctrl 加 Shift 加 P |
| 新会话 | Cmd 加 N | Ctrl 加 N |
| 聚焦输入框 | Cmd 加 L | Ctrl 加 L |
| 查找 | Cmd 加 F | Ctrl 加 F |
| 开关概览 | Cmd 加 Option 加 O | Ctrl 加 Alt 加 O |
| 开关侧栏 | Cmd 加 Shift 加 B | Ctrl 加 Shift 加 B |
| 分屏右与下 | Cmd 加 D 与 Cmd 加 Shift 加 D | Ctrl 加 D 与 Ctrl 加 Shift 加 D |
| 打开设置 | Cmd 加 , | Ctrl 加 , |

## 措辞约定

- 品牌与模型名保留英文：Gemini、Gemini Helium、Claude、GPT、Orchestrator、Antigravity、Lyria 4、Gemini Transcribe 1、Gemini Decision 2。
- 思考档位保留英文：Low、Medium、High、Extra、Extra High、Max。
- 2.42.0 新增：Settings 重组为 Preferences、Agent、System 三组（含独立 Voice 与 Permissions 页），浏览器拾取器支持 `Add to Chat`，图片支持捏合缩放，对话内自动化渲染为交互卡片，插件待审显示 `Needs review`，MCP 确认可展开 `Show tool arguments`。
- 2.39.0 新增：Workspaces、Computer Use、Banked Resets、Remote MCP URL 与线程书签。
- 界面控件名首次出现给英文原文，之后可用中文简称。
- 不把英文句子逐词直译，先看它在界面里承担什么动作。

## 自检

回答前过一遍三条。

1. 用户问的功能是否真的存在于当前版本（2.42.0），有没有版本门槛。
2. 给的键位是不是当前平台那一列，别把 Cmd 写给 Windows 用户。
3. 提到的 CLI 能力有没有标注本机未安装，有没有给验证命令。
