# Antigravity 完全使用操作指南

面向实际操作者的中文手册，覆盖桌面端、CLI、IDE 与 Python SDK 四个表面。

| 项目 | 取值 |
| :--- | :--- |
| 版本基线 | Antigravity App 2.39.0，CLI 以官方文档为准（本机未安装） |
| 核对日期 | 2026-12-11 |
| 本机状态 | 桌面端已安装，CLI 与 IDE 未安装 |
| 事实来源 | 官方文档 67 页、本机只读审计、插件源码与实测 |
| 适用读者 | 按图操作的中文用户与二次开发者 |

阅读建议：第一次使用按第一到第五章顺序读。要做定制跳到第六与第七章。要多代理协同读第八章。遇到报错直接查第九章。

## 第一章 定位与本机画像

Antigravity 是一个把多个后台 agent 放在同一张桌面上指挥的工作台，四个表面共用同一套 agent 内核。

### 1.1 它是什么

官方把 Antigravity 定义为跨多个产品面的原生 agent 助手，包含桌面指挥中心、终端、编辑器与编程 SDK。

App 与 CLI 运行同一个 agent，官方明确多数功能在两端通用。差异集中在界面承载方式，不在能力内核。

桌面端的定位是图形化指挥中心。它同时编排多个后台 agent，审阅可视化差异与实施计划，并内建浏览器与远程窗口。

### 1.2 四个表面

| 表面 | 安装形态 | 主要界面 | 适用场景 |
| :--- | :--- | :--- | :--- |
| 桌面端 App | 独立安装包，支持 Windows 10 64 位与 11、macOS 13 以上、Linux glibc 2.28 以上 | 左栏加对话画布，另有侧边面板与概览 | 图形化指挥，多 agent 并行与审阅 |
| CLI `agy` | 脚本安装，落在 `~/.local/bin/agy` 或 `C:\Users\<username>\AppData\Local\agy\bin` | 终端 TUI，含状态行、差异、看板与任务面板 | 键盘优先、远程 SSH、CI 与脚本化 |
| 独立 IDE 与 IDE 扩展 | 独立安装包；扩展覆盖 VS Code、Visual Studio、JetBrains、Android Studio、Zed、Xcode 与 Eclipse | 编辑器加右侧 Agent 面板 | 内联补全与内联差异审阅 |
| Python SDK | `pip install google-antigravity`，需 Python 3.10 以上 | 无界面，代码内 `Agent` 与 `LocalAgentConfig` | 自建 agent、嵌入自有应用与 CI |

四者的能力分布不同。App 独有 Knowledge Work 布局、内建浏览器、语音模式与产物可视化审阅。

CLI 独有 headless、`stream-json`、ACP 服务器与 `agy plugin` 子命令链。

独立 IDE 独有 Supercomplete 与 Tab-to-Jump 两类编辑器补全。SDK 独有可编程的策略、子代理、触发器与会话持久化。

SDK 的最小可用面是三步。先 `pip install google-antigravity` 并设 `GEMINI_API_KEY`，再用 `Agent` 与 `LocalAgentConfig` 进入异步上下文，最后 `await agent.chat(prompt)` 取回复。

操作路径：桌面端安装包从 `antigravity.google/download` 获取。Windows 装 CLI 用 `irm https://antigravity.google/cli/install.ps1 | iex`，装完重开终端跑 `agy --version`。

### 1.3 本机实测画像

| 项目 | 实测值 | 说明 |
| :--- | :--- | :--- |
| 应用版本 | 2.39.0 | `Antigravity.exe` 文件版本与实机一致 |
| 安装目录 | `%LOCALAPPDATA%\Programs\antigravity\` | 主程序为 `Antigravity.exe` |
| `version` 文件 | `44.9.1` | 打包器运行时标记，非应用版本 |
| Hub 端口 | 随机高端口 | 取自 `~\.gemini\antigravity\daemon\hub_*.json` |
| 界面宿主 | `resources\bin\language_server.exe` | 223,221,400 字节的 Go 单文件二进制 |
| CLI | 未安装 | `where agy` 为空，PATH 无 `agy` |
| Antigravity IDE | 未安装 | `~\.gemini\antigravity-ide` 不存在 |
| VS Code 扩展 | 未安装 | 扩展目录无 Antigravity 条目 |

本机是薄 Electron 壳加厚 Go 单体的结构。窗口、菜单与托盘由 Electron 负责，Hub 界面由 `language_server.exe` 的内嵌资源提供。

`app.asar` 在 2.39.0 约 7.3 MB（7,337,891 字节），同样只承载主进程与预加载壳层，不含 Hub 前端代码。

`locales\` 下 55 个 `.pak` 只覆盖 Chromium 原生表面，例如文本框右键菜单与 PDF 预览，不覆盖 Hub 界面。

### 1.4 四条常见误区

1. **界面英文不等于不支持中文**。提示、规则、技能与产物都可以写中文。
2. **不要强迫 Thinking 用中文**。只约束回复、计划与文档的语言。
3. **`agy` 不在 PATH 只说明未安装**。装完重开终端即可用。
4. **模型选择器没有 Fast 档**。速度差异来自模型与思考档位。

### 1.5 避坑提示

- **分清层次**：界面语言是界面层，内容语言是提示与产物层。
- **规则只写一处**：回复与文档用简体中文，思考链保持原样。
- **先验证再判断**：装 CLI 前跑 `where agy`，不要凭 PATH 猜。

## 第二章 第一次启动与界面全景

第一次启动只需要三件事：登录账号、挂载项目文件夹、认清左栏六项与右侧两块面板。

### 2.1 启动、登录与工作区挂载

首次启动走 Google 账号 OAuth。企业账号改用 Gemini Enterprise 许可，登录时选择 GCP 项目与区域。

Agent 在项目里工作。项目定义三样东西：可访问的文件夹、生效的设置、可用的权限。

新建项目时可选 `Local` 或 `Worktree`。Worktree 让 agent 在隔离的 Git 工作树里改动，主工作区保持干净。

一个项目可以挂多个文件夹，让同一轮对话跨多个代码库工作。新建会话时也可选 `Local` 或 `Worktree`。

操作路径：左栏 `Projects` 与 `Workspaces` 在 2.39.0 并列支持；右侧加号提供本地项目、`New Remote Project` 与 `SSH Host` 三个入口，也支持 `New Workspace...` 与 `Move to Workspace`。

### 2.2 左侧栏六项

左栏顺序固定，从上到下依次是新建会话、会话历史、自动化、项目、定制与设置。

| 英文 | 中文 | 点开之后 |
| :--- | :--- | :--- |
| `New Conversation` | 新建会话 | 在当前项目里开一轮新对话 |
| `Conversation History` | 会话历史 | 按项目与时间排序的会话列表 |
| `Automations` | 自动化 | 定时任务的创建与管理 |
| `Projects` | 项目 | 项目清单，加号可建三类项目 |
| `Customizations` | 定制 | 技能、规则、插件与 MCP 的入口 |
| `Settings` | 设置 | 全局与项目设置 |

`Customizations` 内有两个页签。`Marketplace` 是插件市场，`Installed` 是已安装列表，可逐项启用、禁用与卸载。

### 2.3 对话画布与消息框

中部是消息流，底部是消息框。空消息框的占位文案原文为 `Ask anything, @ to mention, / for actions`。

消息框内从左到右是模型选择器、权限预设选择器、麦克风与 `Start Voice mode` 按钮。

输入 `/` 打开命令菜单，输入 `@` 打开引用菜单。两者都支持继续输入过滤。

### 2.4 @ 引用

单独一个 `@` 只列 Rules 与 Conversation 两类。继续输入会按模糊匹配收窄到分类、文件、文件夹与当前会话的产物。

| 可引用对象 | 操作方式 | agent 收到什么 |
| :--- | :--- | :--- |
| 文件与文件夹 | 输入 `@` 加名称片段，方向键选择，`Enter` 或 `Tab` 确认 | 完整路径，需要时自行读取 |
| 规则 | 选 Rules 或输入 `@rules:` | 规则全文 |
| 历史会话 | 选 Conversation 或输入 `@conversation:` | 标题与 ID，需要细节时读记录 |
| 选中文本 | 选中后点 Quote，或按 `Cmd` 或 `Ctrl` 加 `I` | 被引用的原文 |
| 行区间 | 在文件或差异中选中后 Quote | 路径与行号，不送选中文字 |
| 产物片段 | 在产物中选中后 Quote | 产物名称与所选文字 |
| 终端输出 | 在集成终端选中后 Quote | 所选输出，最多最后 8 KB |
| 子代理消息 | 打开该子代理会话，在其消息框输入 | 只发给该子代理，不进主对话 |

行区间引用的胶囊标签形如 `bookmarks.js #L13-17`。终端引用的胶囊标签形如 `terminal:bash`。

### 2.5 侧边面板

侧边面板以标签页承载产物、文件、差异、终端、子代理会话、网页与侧问。

| 操作 | 方式 |
| :--- | :--- |
| 重排标签 | 直接拖动 |
| 切换标签 | `Ctrl` 加 `Tab` 或 `Ctrl` 加 `Shift` 加 `Tab` |
| 关闭标签 | `Cmd` 或 `Ctrl` 加 `W`，右键可关其他或左右侧标签 |
| 恢复关闭的标签 | `Cmd` 或 `Ctrl` 加 `Shift` 加 `T`，回到原位置与滚动点 |
| 最大化面板 | `Cmd` 或 `Ctrl` 加 `Shift` 加 `M` |
| 新建标签 | `Cmd` 或 `Ctrl` 加 `T` |

从搜索或文件树打开的文件是斜体预览标签。下一次打开会替换它，双击可固定成常规标签。

### 2.6 概览面板

概览在会话右上角，默认展开，折叠状态按会话记忆。

顶部一行是 `Review`、`Files`、`Terminal` 与 `Plugins` 四项。`Review` 显示增删行总数。

下侧分区依次为子代理、后台任务、目标、文档、产物、链接、已修改文件与上传。后两项默认隐藏。

每区最多显示四项。`See all` 展开全部，三点菜单里的 `Customize Sections` 可逐区勾选。

`Knowledge Work` 布局下，概览在产出前保持隐藏。该布局去掉 `Review` 与 `Terminal`，`Files` 显示为 `Folders`。

### 2.7 产物审阅

产物是 agent 为完成任务并沟通进度而生成的结构化交付物，涵盖实施计划、代码差异、架构图、图片与浏览器录屏。

| 产物类型 | 出现时机 | 关键动作 |
| :--- | :--- | :--- |
| `Implementation Plan` | 改代码前 | 点 `Proceed` 放行 |
| `Diff` | 每轮改动后 | 逐行接受、拒绝或留言 |
| `Walkthrough` | 任务完成后 | 阅读总结与截图 |
| 图片与录屏 | 需要说明界面变化时 | 拖选区域加评论 |

实施计划在改代码前请求审阅，与审阅策略无关。点卡片上的 `Proceed` 才继续。

对计划、差异或交付物可以留行内评论。评论暂存为胶囊标签，随下一条消息送出，也可在 `Proceed` 时一并提交。

`Walkthrough` 是完成后的总结性产物。`/plan` 会要求在其中嵌入截图与可用的录屏。

审阅策略在 `Settings` 的 `General` 下，名为 `Plan Review Policy`。它只有两个取值。

| 取值 | 界面显示 | 行为 |
| :--- | :--- | :--- |
| `Request review` | `Always Ask` | 默认推荐，在计划或差异处停下等批准 |
| `Always proceed` | `Always Proceed` | 不让 agent 越过计划，`/plan` 时仍等批准 |

选 `Always Proceed` 时计划卡片可能没有 `Proceed` 按钮。此时在消息框回复 `proceed`。

### 2.8 内置浏览器

浏览器有两种后端，按账号类型自动选择。

| 账号 | 后端 | 前提 |
| :--- | :--- | :--- |
| 个人 Google 账号 | 内置浏览器 | App 2.30.0 以上，无需安装 Chrome |
| 企业与商业账号 | Chrome DevTools MCP | App 内直接可用，IDE 需 2.6.0 以上 |

App 内直接描述任务，或运行 `/browser <task>`。CLI 与 IDE 需先在 `chrome://inspect/#remote-debugging` 打开允许远程调试。

Chrome 弹窗要在 60 秒内点 `Allow`，超时需重来。

站点导航受 `execute_url` 约束。未批准域名会暂停并弹出 `Allow executing actions on this URL?`。

文件上传每次都要一次性确认，即使 `Turbo` 预设。单任务上限 20 个文件，每个 50 MiB，合计 100 MiB。

支付页与身份提供方页面禁止 agent 操作。支付、登录与未批准跨域 iframe 在截图与快照中自动打码。

### 2.9 分屏、远程与 SSH

`More actions` 菜单的 `Split` 提供 `Split Right` 与 `Split Down`。每个窗格有独立的概览开关与独立上下文。

| 能力 | 执行位置 | 门槛 |
| :--- | :--- | :--- |
| Remote Agents | Google 托管的隔离远端 | 仅 Google AI Pro 与 Ultra 个人账号 |
| Remote Control | 你自己的桌面机或 CLI 实例 | 在 `Settings` 的 `Application` 打开 `Enable Remote Control` |
| Connect over SSH | 远端 64 位 Linux 主机 | 本机 App 2.33.0 以上，远端开 TCP 转发 |

Remote Agents 会话不加载本机 MCP、插件与技能，也不支持 `/btw`、`/voice` 与 `!` 直跑命令。

SSH 窗口标题带 `(SSH: <host>)` 前缀。关闭窗口不会断开远端 agent，只有 `Stop SSH Server` 才停止。

### 2.10 名称与视图澄清

`Agent Manager` 是桌面端的既有称呼。官方概览页把它定义为独立桌面指挥中心。

现行文档描述的区域是左栏六项、对话画布、概览与侧边面板。官方没有三栏收件箱视图的说明。[官方未说明]

`Inbox` 只在与侧栏会话归档相关的语境里出现，切换入口与视图细节均无文档。[官方未说明]

### 2.11 避坑提示

- **先确认项目**：项目外会话落在本地 scratch 目录，权限另算。
- **看总数**：`Review` 只给增删行总数，不区分单轮。
- **SSH 别误关**：关窗口不断连，停服务才断。

## 第三章 模型体系、思考档位与额度

模型决定单步推理深度，Orchestrator 决定规划与执行的分工，额度决定能跑多久。

### 3.1 模型家族

模型选择器在消息框下方。可选模型与套餐绑定，切换后在本会话内保持。

| 模型 | Free 与 Plus | Google AI Pro | Google AI Ultra | Enterprise |
| :--- | :--- | :--- | :--- | :--- |
| Gemini 4 Neon | 不可用 | 可用 | 可用 | 可用 |
| Gemini 4 Carbon | 不可用 | 可用 | 可用 | 可用 |
| Gemini 4 Argon | 不可用 | 可用 | 可用 | 可用 |
| Gemini 4 Hydrogen | 可用 | 可用 | 可用 | 可用 |
| Orchestrator | 不可用 | 可用 | 可用 | 可用 |
| Gemini 3.8 Flash | 可用 | 可用 | 可用 | 可用 |
| Gemini 3.7 Flash | 不可用 | 不可用 | 不可用 | 可用 |
| Gemini 3.6 Flash | 不可用 | 不可用 | 不可用 | 可用 |
| Gemini 3.1 Pro | 不可用 | 不可用 | 不可用 | 可用 |
| Claude Sonnet 5.5 | 不可用 | 可用 | 可用 | 可用 |
| Claude Opus 5.5 | 不可用 | 可用 | 可用 | 可用 |
| Claude Sonnet 4.6 | 可用 | 可用 | 不可用 | 不可用 |
| Claude Opus 4.6 | 可用 | 可用 | 不可用 | 不可用 |
| GPT-OSS-120b | 可用 | 可用 | 可用 | 不可用 |

注：`Gemini 4 Neon`、`Gemini 4 Carbon`、`Gemini 4 Argon` 与 `Orchestrator` 在 Pro 列仅对付费 Pro 或符合条件的高端设备试用开放。

注：两个 Claude 5.5 模型需要非试用的 Pro 订阅，选择器里标注 thinking。

`Gemini 4 Hydrogen` 在所有套餐可用，是 Free、Plus 与标准 Pro 试用的默认模型。

`Gemini 4 Neon` 位于包含它的套餐的选择器顶部，也是这些套餐新会话的默认模型。

Gemini 4 Argon、Gemini 3.8 Flash、GPT-OSS-120b 与 Claude 4.6 两行将在 2026-11-30 下线。

### 3.2 思考档位

| 档位 | 界面标签 | CLI 取值 | 可用模型 |
| :--- | :--- | :--- | :--- |
| 低 | `Low` | `low` | 多数可调 Gemini 模型 |
| 中 | `Medium` | `medium` | 多数可调 Gemini 模型，默认值 |
| 高 | `High` | `high` | 多数可调 Gemini 模型 |
| 极高 | `Extra` / `Extra High` | `xhigh` | `Gemini 4 Neon` 与 `Gemini 4 Hydrogen` |

多数可调 Gemini 模型提供 `Low`、`Medium` 与 `High`。`Medium` 是默认值。

`Gemini 4 Neon` 与 `Gemini 4 Hydrogen` 多出第四档 `Extra`（界面显示 `Extra High`），对应 CLI `xhigh`。

2.39.0 新增 `Guided model selection` 推荐档位开关、`Banked Resets` 结余重置兑换与 `Best of N` 多路对战。

档位随会话延续。agent 运行中切模型，当前轮仍用旧模型直到本轮结束。

### 3.3 Orchestrator

Orchestrator 在一条会话里配对两个模型。规划模型探索代码库并写计划，执行模型搜索、改文件、跑构建与测试。

| 角色 | 职责 | 可选模型 |
| :--- | :--- | :--- |
| 规划模型 | 探索代码库、写计划、复核进度 | `Gemini 4 Neon`、`Gemini 4 Carbon`、`Gemini 4 Argon`、`Claude Opus 5.5` |
| 执行模型 | 搜索、改文件、跑构建与测试 | `Gemini 4 Hydrogen`、`Claude Sonnet 5.5` |

执行模型遇到两次验证失败、接口行为不符或计划未定的设计选择时，控制权交回规划模型。

App 在 `Settings` > `Models` > `Orchestrator Settings` 设置默认的规划与执行模型。悬停选择器里的 `Orchestrator` 只改当前会话。

CLI 用 `/model` 选 `Orchestrator` 行，左右方向键切换 `Planner`。`--effort` 对 Orchestrator 无效。

Gemini Enterprise 固定为 `Gemini 4 Carbon` 配 `Gemini 4 Hydrogen`，两者都用 `High`。

### 3.4 选型规律

| 场景 | 建议 | 理由 |
| :--- | :--- | :--- |
| 功能开发、修 bug、重构、多文件调试 | `Orchestrator` | 规划质量高，执行更快 |
| 复杂分布式设计、并发竞态、跨仓库迁移 | Neon、Carbon 或 Argon | 每步都要最大推理深度 |
| 包升级、去重、脚手架、补单测、写文档 | `Gemini 4 Hydrogen` | 无需独立规划阶段 |
| 网页操作与检查 | `browser` 子代理 | 默认跑 Gemini Flash |
| 旁支问题不污染主会话 | `/btw` | 独立只读分支 |

模型选择器里没有名为 `Fast` 的档位。日常说的高快低耗，对应 Flash 系模型与 `Low` 档位。

`Tab Speed` 里的 `Fast` 是编辑器补全速度，与模型选择无关。

### 3.5 额度与限流

额度按套餐分层。Ultra 每五小时刷新一次，周限额最高。付费 Pro 同样每五小时刷新，直到触及周限额。

Free 与 Plus 按周刷新，可用 `Gemini 4 Hydrogen` 与 `Gemini 3.8 Flash`。

额度消耗与实际工作量相关。简单任务能跑更多轮，复杂任务单轮消耗更多。

Pro 与 Ultra 可购买 AI credits 作为超额用量。`Settings` 的 `AI Credit Overages` 有 `Never` 与 `Always` 两个取值。

用量在 `Settings` 页面查看。CLI 用 `/usage` 查看，别名 `/quota`。`/credits` 显示余额与购买入口。

`/usage` 在 JetBrains、Android Studio、Zed 与 Xcode 扩展里也可用。

- **先看余量**：`/usage` 显示额度用量，再决定是否开重活。
- **拆小任务**：额度按实际工作量计，复杂任务单轮更贵。
- **重活给 Flash**：浏览器子代理默认 Flash，批量任务同理。
- **少开并行**：`/swarm` 是预览态，额度消耗快。
- **压缩上下文**：`/compact` 释放上下文，减少重复读取。

### 3.6 避坑提示

- **别写死模型名**：四个家族 2026-11-30 下线，脚本与规则要复核。
- **浏览器子代理只跑 Flash**：额度耗尽会停下询问，不会自动换模型。
- **企业账号没有超额入口**：`AI Credit Overages` 不显示。

## 第四章 核心交互：斜杠命令与快捷键

斜杠命令负责切换工作模式，快捷键负责少点鼠标。两者的权威清单都在产品内。

### 4.1 触发机制

在消息框或提示框输入 `/` 打开命令菜单，继续输入即过滤。输入 `@` 打开引用菜单。

CLI 会把每个技能自动转成同名斜杠命令。技能 `deploy-staging` 生成 `/deploy-staging`。

插件技能以 `<plugin>:<skill>` 命名，不与自有技能冲突。App 内也可用 `/<skill-name>` 显式调用。

不指定命令时，agent 按技能描述自行命中。

### 4.2 规划与委派

| 命令 | 作用 | 可用面 |
| :--- | :--- | :--- |
| `/plan` | 只读探索、澄清需求、产出实施计划 | App、CLI、IDE 与全部扩展 |
| `/grill-me` | 逐题访谈，每题给推荐答案 | App、CLI、IDE 与全部扩展 |
| `/goal` | 目标模式，未对齐证据不结束 | App、CLI、IDE 与全部扩展 |
| `/boost` | 多 agent 深度推理流水线 | App、CLI、IDE，需付费套餐 |
| `/swarm` | 协调者拆活给具名 worker 与 verifier | App、CLI，全套餐 |
| `/teamwork` | 里程碑制项目，带四类把关角色 | App、CLI、IDE，需付费套餐 |
| `/run-workflow` | 由 agent 写并运行 Python 脚本编排 agent | App、CLI |
| `/browser` | 把网页任务交给 `browser` 子代理 | App、CLI、IDE 与全部扩展 |
| `/automation` | 引导创建常驻定时自动化 | 仅 App |
| `/schedule` | 会话内一次性定时器或 cron 循环 | App、CLI、IDE 与全部扩展 |

`/plan /grill-me <task>` 可以叠加，先访谈再出计划。

`/goal` 同一会话只允许一个目标，新目标取消旧目标，没有迭代上限。

`/swarm` 是预览态，额度消耗快。企业账号需管理员放开。

`/teamwork` 先做范围界定访谈，工作目录默认 `~/teamwork_projects/{PROJECT_NAME}`。

`/automation` 写入 `~/.gemini/config/sidecars/<automation-id>/sidecar.json`，新建默认暂停。

2.39.0 新增 `--reuse-conversation`（紧跟 cron），可续接同一未归档会话；触发有 10% 抖动且不超过 15 分钟。

`/schedule` 随会话消亡，`IsDaemon` 可跨任务续跑。

### 4.3 辅助与可视化

| 命令 | 作用 | 可用面 |
| :--- | :--- | :--- |
| `/btw` | 只读分支回答旁支问题 | App 2.32.0 以上、CLI 1.5.0 以上 |
| `/codesearch` | 工作区代码检索 | CLI，别名 `/cs` 与 `/search` |
| `/voice` | 语音对话或听写 | CLI，含 `live` 与 `dictate` |
| `/generative_ui` | 生成可交互 HTML 组件 | 仅 App |
| `/mcp-app-development` | 加载 MCP Apps 开发指南 | 仅 App |
| `/antigravity-guide` | 依官方文档回答用法 | App、CLI |
| `/learn` | 把本轮纠正沉淀为规则或技能 | App、CLI、IDE 与全部扩展 |
| `/plugin` | 插件管理器，别名 `/plugins` | App、CLI、IDE 与全部扩展 |
| `/mcp` | MCP 服务器管理面板 | CLI |

`/btw` 不污染主会话上下文，答案出现在独立的侧问标签里。

`/learn` 的落点有三个：`AGENTS.md`、`.agents/rules/<name>.md` 与 `.agents/skills/<name>/SKILL.md`。

`/plugin` 的交互面板用 `Tab` 切 `Discover` 与 `Installed`，`Ctrl` 加 `S` 装卸，`Space` 启停。

### 4.4 会话与上下文

| 命令 | 作用 | 备注 |
| :--- | :--- | :--- |
| `/compact` | 把已发生对话压成检查点 | 只有位于消息开头才生效 |
| `/context` | 上下文占用可视化面板 | CLI |
| `/resume` | 会话选择器 | 别名 `/switch` 与 `/conversation` |
| `/fork` | 复制会话到并行分支 | 别名 `/branch` |
| `/rewind` | 回滚到先前消息 | 别名 `/undo` |
| `/clear` | 清屏并重置上下文 | 别名 `/new` |
| `/diff` | 交互式差异查看器 | 三视图，行内按 `C` 写评论 |
| `/artifact` | 产物审阅面板 | 等同 `Ctrl` 加 `R` |
| `/tasks` | 任务管理器 | 含后台 shell、定时器与子代理 |
| `/agents` | 代理管理器 | 可看子代理私有思考与工具输出 |

`/compact` 需要 App 2.21.0 以上或 CLI 1.2.15 以上。

`/diff` 的三个视图是 `All Changes`、`Per Turn` 与 `Commit Tree`。

### 4.5 配置与账户

| 命令 | 作用 | 备注 |
| :--- | :--- | :--- |
| `/model` | 选择模型并持久化 | 带提示词时只覆盖单次 |
| `/effort` | 设置推理强度 | 档位 `low` 至 `max`，因模型而异 |
| `/permissions` | 交互式权限规则管理 | 含 Global、Project 与 Shared |
| `/config` | 交互式设置面板 | 别名 `/settings` |
| `/keybindings` | 快捷键编辑器 | 文件为 `~/.gemini/antigravity-cli/keybindings.json` |
| `/skills` | 浏览已加载技能 | `/skills reload` 重新扫描 |
| `/hooks` | 查看已加载钩子 | 新钩子写入全局文件 |
| `/usage` | 额度用量 | 别名 `/quota` |
| `/credits` | 额度余额与购买入口 | 企业账号不显示 |
| `/logout` | 断开账号并清理令牌 | 使用 API key 认证时无效 |
| `/help` | 帮助与命令清单 | 输入 `?` 亦可 |
| `/exit` | 关闭 TUI | 别名 `/quit`，`Ctrl` 加 `D` 等效 |

其余 CLI 命令补齐如下。

| 命令 | 作用 |
| :--- | :--- |
| `/rename` | 重命名当前会话 |
| `/copy` | 复制最近回复、第 n 条回复或最近 `/btw` 答案 |
| `/add-dir` | 把目录加入当前工作区 |
| `/open` | 用系统默认编辑器打开路径 |
| `/statusline` | 开关或设置状态行 |
| `/title` | 开关终端窗口标题 |
| `/changelog` | 终端内查看 CLI 发行说明 |
| `/feedback` | 打开反馈面板 |
| `/remote-control` | 为当前终端会话开关 Remote Control |

`settings.json` 里的 `hooks` 键永不加载，钩子必须放独立的 `hooks.json`。

### 4.6 快捷键全表

官方形态是按键相加，写作 `Cmd+K`。中文说明统一写成 Cmd 加 K，避免把加号当成连字符。

macOS 列用 `Cmd` 与 `Option`。Windows 与 Linux 列把 `Cmd` 换成 `Ctrl`，把 `Option` 换成 `Alt`。

| 动作 | macOS | Windows 与 Linux |
| :--- | :--- | :--- |
| 会话检索 | `Cmd` 加 `K` | `Ctrl` 加 `K` |
| 文件检索 | `Cmd` 加 `P` | `Ctrl` 加 `P` |
| 命令面板 | `Cmd` 加 `Shift` 加 `P` | `Ctrl` 加 `Shift` 加 `P` |
| 项目切换 | `Cmd` 加 `Shift` 加 `K` | `Ctrl` 加 `Shift` 加 `K` |
| 查找 | `Cmd` 加 `F` | `Ctrl` 加 `F` |
| 设置 | `Cmd` 加 `,` | `Ctrl` 加 `,` |
| 新会话 | `Cmd` 加 `N` | `Ctrl` 加 `N` |
| 聚焦输入框 | `Cmd` 加 `L` | `Ctrl` 加 `L` |
| 上一条会话 | `Option` 加上箭头 | `Alt` 加上箭头 |
| 下一条会话 | `Option` 加下箭头 | `Alt` 加下箭头 |
| 引用选中文本 | `Cmd` 加 `I` | `Ctrl` 加 `I` |
| 语音听写 | `Ctrl` 加 `M` | `Ctrl` 加 `M` |
| 开关概览 | `Cmd` 加 `Option` 加 `O` | `Ctrl` 加 `Alt` 加 `O` |
| 开关侧栏 | `Cmd` 加 `Shift` 加 `B` | `Ctrl` 加 `Shift` 加 `B` |
| 新建标签 | `Cmd` 加 `T` | `Ctrl` 加 `T` |
| 关闭标签 | `Cmd` 加 `W` | `Ctrl` 加 `W` |
| 恢复标签 | `Cmd` 加 `Shift` 加 `T` | `Ctrl` 加 `Shift` 加 `T` |
| 最大化面板 | `Cmd` 加 `Shift` 加 `M` | `Ctrl` 加 `Shift` 加 `M` |
| 切到下一个标签 | `Ctrl` 加 `Tab` | `Ctrl` 加 `Tab` |
| 切到上一个标签 | `Ctrl` 加 `Shift` 加 `Tab` | `Ctrl` 加 `Shift` 加 `Tab` |
| 向右分屏 | `Cmd` 加 `D` | `Ctrl` 加 `D` |
| 向下分屏 | `Cmd` 加 `Shift` 加 `D` | `Ctrl` 加 `Shift` 加 `D` |
| 语音静音麦克风 | `Option` 加 `M` | `Alt` 加 `M` |
| 语音静音 agent | `Shift` 加 `Option` 加 `M` | `Alt` 加 `Shift` 加 `M` |

CLI 在终端里跑，键位与桌面端不同，不要混用。

| 动作 | CLI 键位 |
| :--- | :--- |
| 循环执行模式 | `Shift` 加 `Tab` |
| 打开产物审阅 | `Ctrl` 加 `R` |
| 打开蜂群看板 | `Alt` 加 `S` |
| 粘贴剪贴板媒体 | `Ctrl` 加 `V` |
| 中断当前轮 | `Esc` |
| 退出 TUI | `Ctrl` 加 `D` |

IDE 与 VS Code 扩展共用一套编辑器级绑定。

| 动作 | macOS | Windows 与 Linux |
| :--- | :--- | :--- |
| 开关聊天 | `Cmd` 加 `L` | `Ctrl` 加 `L` |
| 新会话 | `Cmd` 加 `Shift` 加 `L` | `Ctrl` 加 `Shift` 加 `L` |
| 接受聚焦改动 | `Option` 加 `Enter` | `Alt` 加 `Enter` |
| 拒绝聚焦改动 | `Option` 加 `Shift` 加 `Enter` | `Alt` 加 `Shift` 加 `Enter` |
| 中断生成 | `Esc` | `Esc` |

`Settings` 的 `Shortcuts` 页是快捷键总表的唯一权威来源。打开键盘快捷键的默认绑定是 `Option+Cmd+/`。

Supercomplete 的文件级建议按 `Tab` 接受，按 `Esc` 忽略。Tab-to-Jump 在预测的编辑点按 `Tab` 跳过去。

`Tab Speed` 可选 `Fast` 与 `Slow`。`Fast` 是默认值。

### 4.7 CLI 四种执行模式

会话内按 `Shift` 加 `Tab` 循环，右下状态栏与提示框占位文案确认当前模式。

| 模式 | 文件改动 | 终端命令 | 适用 |
| :--- | :--- | :--- | :--- |
| `default` | 改动前暂停，给内联差异 | 询问 | 谨慎重构与敏感改动 |
| `accept-edits` | 工作区内自动批准 | 询问 | 连续改文件但仍想逐条批命令 |
| `auto` | 自动批准 | 沙箱内自动跑，沙箱外自动评估 | 自主工作流 |
| `plan` | 不直接改，自动加 `/plan` 前缀 | 只读探索 | 陌生架构与复杂多步功能 |

`auto` 需沙箱可用。macOS 与 Linux 需 1.3.5 以上，Windows 需 1.4.4 以上，企业账号不可用。

沙箱不可用时，`Shift` 加 `Tab` 循环会从 `accept-edits` 直接跳到 `plan`。

1.5.7 起默认进 `auto`，不可用时进 `default`。

### 4.8 高效提示词习惯

- **先规划再动手**：用 `/plan` 只读探索，确认计划后再改文件。
- **用引用代替粘贴**：`@` 引用文件与行区间，比贴整段代码省上下文。
- **截关键输出**：终端引用最多带最后 8 KB，排错时选关键段。
- **旁支问题走 `/btw`**：答案在独立标签，不污染主会话。
- **长会话先压缩**：在消息开头跑 `/compact`，把已发生对话压成检查点。

### 4.9 避坑提示

- **`/compact` 位置要对**：写在中段不生效，必须放消息开头。
- **切目标会取消旧目标**：`/goal` 前先确认旧目标已收尾。
- **运行中不能切模式**：终端里 `Shift` 加 `Tab` 要等本轮结束。
- **编辑器会吃掉键位**：`Cmd` 加 `K` 无效时先点会话区。

## 第五章 权限边界与安全护栏

权限系统把每一次敏感操作拆成动作加目标，再按拒绝、询问、允许三张表依次裁决。

### 5.1 权限模型

每次敏感操作表达为 `action(target)`，例如 `command(git status)` 或 `read_url(github.com)`。

优先级固定：拒绝高于询问，询问高于允许。

预设之上叠加用户规则，用户规则优先于预设。

隐式规则两条：写权限包含读权限，拒绝读同时拒绝写。

### 5.2 权限四档

操作路径：全局在 `Settings` > `Global permissions`，项目级在项目的 `Agent settings`。

| 预设 | 终端沙箱 | 终端命令 | 文件访问 | MCP 与网页 |
| :--- | :--- | :--- | :--- | :--- |
| `Request Review` | 关闭 | 一律询问 | 仅工作区 | 询问 |
| `Default` | 开启 | 沙箱内放行，沙箱外询问 | 工作区加临时目录 | 询问 |
| `Auto` | 开启 | 沙箱内放行，沙箱外自动评估 | 工作区加临时目录 | 询问 |
| `Turbo` | 关闭 | 无限制放行 | 整个文件系统 | 放行 |

`Auto` 在 macOS 与 Linux 需 2.23.0 以上，Windows 需 2.26.0 以上。它要求沙箱可用，企业账号不可用。

沙箱不可用时，默认回落到 `Request Review`。

企业账号使用旧权限体系，不显示权限预设，只显示终端执行策略、项目外文件访问策略与沙箱开关。

### 5.3 规则语法

| 动作 | 目标写法 | 示例 |
| :--- | :--- | :--- |
| `read_file` | 路径或路径前缀 | `read_file(~/notes)` |
| `write_file` | 路径或路径前缀 | `write_file(~/workspace/my-project)` |
| `read_url` | 域名 | `read_url(github.com)` |
| `execute_url` | 域名 | `execute_url(localhost)` |
| `download_url` | 域名 | `download_url(example.com)` |
| `command` | 词前缀 | `command(git status)` |
| `mcp` | 服务器名或工具名 | `mcp(github/*)` |
| `unsandboxed` | 词前缀 | `unsandboxed(git status)` |

`unsandboxed` 仅企业与商业账号可用。其他账号会忽略该规则并给出警告。

`command` 默认按词前缀字面匹配。正则要加 `regex:` 前缀。

下列写法会让前缀匹配整体失效，只有整行逐字或整条正则命中才放行，否则回落询问。

- 命令替换：`$(...)`、反引号、`<(...)`、`$((...))`。
- 花括号展开与非字面命令名。
- 输出重定向。
- 可执行子命令的参数，例如 `git -c core.pager=<cmd>` 与 `tar --to-command`。

交互授权卡片允许在点 `Allow` 前编辑目标字符串放大范围。终端命令不支持改范围。

### 5.4 终端沙箱

| 平台 | 实现 | 前提 |
| :--- | :--- | :--- |
| Linux | 内核命名空间隔离 | 隐藏宿主进程并切断网络 |
| macOS | `sandbox-exec` 的 Seatbelt 配置 | 系统自带 |
| Windows | AppContainer 与进程安全环境 | Windows 11 24H2 加 2026 年 8 月更新 |

沙箱默认只能写工作区、临时目录与常见构建缓存，可读 `/usr`、`/etc` 等系统目录。

`~/.ssh` 与 `.env` 被阻断，未显式挂载的路径不可见。

网络默认断开，`read_url` 放行的域名进入出站白名单。

### 5.5 浏览器护栏

站点导航受 `execute_url` 约束。未批准域名会暂停并弹出 `Allow executing actions on this URL?`。

授权卡片提供三个选项：只允许这一次、本会话允许该域名、始终允许该域名。拒绝就是不点允许。

`localhost`、`127.0.0.1` 与 `[::1]` 按端口隔离。要放开全部端口，规则里只写 `localhost`。

敏感 Google 子域永远需要单独规则，包括 `mail.google.com`、`docs.google.com`、`drive.google.com`、`calendar.google.com`、`chat.google.com` 与 `console.cloud.google.com`。

下载受 `download_url` 约束。可执行文件与活动标记类型一律阻断。

| 阻断类型 | 扩展名 |
| :--- | :--- |
| 可执行文件 | `.exe`、`.dmg`、`.pkg`、`.msi`、`.bat`、`.cmd`、`.ps1`、`.sh` |
| 动态库 | `.dll`、`.so`、`.dylib` |
| 活动内容 | `.html`、`.svg`、`.xml`、`.wasm` |

身份提供方与支付页禁止 agent 操作。支付、登录与未批准跨域 iframe 在截图与快照中自动打码。

2.39.0 将权限与站点规则合并为统一的 `Site Access` / `Approved Sites`，支持 `Browser File Downloads` 按站点记白名单。

同时新增 `Computer Use`（`Computer app access` 逐应用放行，编辑器、终端、密码与系统设置常驻拦截）、一次性 UAC 提权与 `Network Secrets`。

### 5.6 MCP 权限

MCP 权限用 `mcp(server/tool)`、`mcp(server/*)` 或 `mcp(*)` 表达，默认 `Ask`。

`mcp(github/create_issue)` 只放行单个工具，`mcp(github/*)` 放行该服务器的全部工具。

### 5.7 CLI 工具权限

`toolPermission` 有四个取值，与执行模式分开设置。

| 取值 | 行为 |
| :--- | :--- |
| `request-review` | 默认值，写文件、跑命令与访问网页前都要批准 |
| `proceed-in-sandbox` | 沙箱内命令自动跑，出沙箱才询问 |
| `strict` | 所有非读取类工具调用都要询问，且覆盖 `auto` 模式 |
| `always-proceed` | 全部放行，等同 `--dangerously-skip-permissions` |

`strict` 与 `always-proceed` 都会覆盖 `auto` 模式的自动批准。

工作区外的读写由 `allowNonWorkspaceAccess` 单独控制，默认关闭。

### 5.8 避坑提示

- **前缀匹配有边界**：含重定向或命令替换的命令，改用 `regex:`。
- **先收窄再放行**：想让 agent 少问，先收窄作用域，不要直接上 `Turbo`。
- **项目会继承全局**：`Agent settings` 默认 `Inherit Global`，改项目前先看继承。
- **`Turbo` 代价最高**：关闭沙箱并放开整个文件系统，只在受控项目里用。

## 第六章 定制化五支柱

定制系统的入口只有两处：工作区的 `.agents/` 与个人的 `~/.gemini/config/`。

### 6.1 发现路径与优先级

| 定制类型 | 工作区路径 | 个人路径 |
| :--- | :--- | :--- |
| 规则 | `.agents/rules/*.md`、`AGENTS.md`、`GEMINI.md` | `~/.gemini/config/rules/*.md` 与同名根文件 |
| 技能 | `.agents/skills/<name>/SKILL.md` | `~/.gemini/config/skills/<name>/SKILL.md` |
| 自定义 agent | `.agents/agents/<name>.md` | `~/.gemini/config/agents/<name>.md` |
| 插件 | `.agents/plugins/<plugin-folder>/` | `~/.gemini/config/plugins/<plugin-folder>/` |
| 钩子 | `.agents/hooks.json` | `~/.gemini/config/hooks.json` |
| MCP | `.agents/mcp_config.json` | `~/.gemini/config/mcp_config.json` |

自定义 agent 也接受 `agents/<name>/agent.md` 形式。

同名优先级从高到低为：仓库内个人目录、工作区、个人 `~/.gemini/config/`、内置。

CLI 的 `~/.gemini/antigravity-cli/skills/` 与 `~/.gemini/skills/` 高于全部，且不被清单的 `exclude` 隐藏。

规则不互相替换，全部加载。

向上只找到仓库根，即含 `.git` 的目录，不向下搜索子目录。

每类目录只扫一层。`rules/security/api-keys.md` 与 `skills/database/migrate-schema/` 会被跳过。

目录名兼容 `.agent/`、`_agents/` 与 `_agent/`。新项目用 `.agents/`。

清单文件 `skills.json`、`rules.json`、`agents.json` 与 `plugins.json` 支持 `entries`、`inherits` 与 `exclude`。

清单不支持通配符，`~` 不展开。共享仓库可用 `personal_customization_dir` 按人分目录。

### 6.2 Rules

`AGENTS.md` 与 `GEMINI.md` 按目录作用域生效，2.39.0 允许可选 YAML frontmatter（仅提 `description` 或 `summary`）。

另新增内置 `contrib/skills/document_deliverables` 技能，规范 Office 与 PDF 交付自检。

`rules/` 下每个 `.md` 必须以 YAML frontmatter 声明合法 `trigger`。缺失或写成 `alwaysOn` 会被静默丢弃。

| 触发值 | 行为 | 必填字段 |
| :--- | :--- | :--- |
| `model_decision` | 只注入路径与描述，相关时才读全文 | `description` |
| `always_on` | 每轮全文进入系统提示 | 无 |
| `glob` | 命中 `globs` 里的模式时激活 | `globs` |
| `manual` | 不自动加载，只有 `@` 提及时进入消息 | 无 |

文件内引用有两种写法。以 `@[label]` 后接 `(path)` 的语法在评估与限长前把目标内容内联，`@filename` 只把路径改写成绝对路径。

单文件上限 24,000 字节，超出即截断。

所有全局与 `always_on` 规则共享 20,000 token 预算。超限时最大的文件降级为路径指针。

### 6.3 Skills

技能是开放标准，一个目录加必需的 `SKILL.md`，可选 `scripts/`、`examples/` 与 `resources/`。

frontmatter 只有两个字段。`name` 可选，缺省取目录名；`description` 必填并用于判断是否启用。

渐进披露分三步：每轮只见名称与描述，判定相关后读完整 `SKILL.md`，再按指令执行。

插件内技能另有 `disable-model-invocation`、`license` 与 `compatibility`。`name` 必须与父目录同名，长度 1 至 64 字符。

### 6.4 Workflows

Workflows 在 Antigravity IDE 处于弃用状态，单文件上限 12,000 字符。

迁移到技能需要手工步骤。自动迁移命令 `/migrate-workflows` 仅在 App 2.12.0 及以上可用。

新项目直接用技能承载流程，不再新建 Workflows 文件。

### 6.5 Hooks

`hooks.json` 以钩子名映射事件数组。六个事件覆盖会话、工具与模型调用三个阶段。

| 事件 | 触发时机 | matcher 目标 | 典型输出 |
| :--- | :--- | :--- | :--- |
| `SessionStart` | 新会话首次模型调用前，只一次 | 忽略 | `injectSteps` |
| `PreToolUse` | 工具执行前 | 工具名，支持正则 | `decision`、`reason`、`overwrite`、`permissionOverrides` |
| `PostToolUse` | 工具完成后 | 工具名 | 空对象或 `overwriteResult`（覆盖结果文本） |
| `PreInvocation` | 调用模型前 | 忽略 | `injectSteps`、`terminationBehavior` |
| `PostInvocation` | 每次模型调用完成后 | 忽略 | `injectSteps`、`terminationBehavior` |
| `Stop` | 执行循环终止时 | 忽略 | `decision` 与 `reason` |

`PreToolUse` 的 `decision` 可取 `allow`、`auto_approve`、`deny`、`ask`、`force_ask` 与 `deny_unless_prior_grant`。

处理器字段为 `type`、`command` 与 `timeout`。`type` 当前只支持 `command`，`timeout` 默认 30 秒。

输入经 stdin 传 JSON，公共字段含 `conversationId`、`workspacePaths`、`transcriptPath`、`artifactDirectoryPath`、`modelName` 与 `lastUserInput`。

`transcriptPath` 指向 `<app_data_dir>/brain/<conversationId>/.system_generated/logs/transcript.jsonl`。

`<app_data_dir>` 在 App 为 `~/.gemini/antigravity`，CLI 为 `~/.gemini/antigravity-cli`，IDE 为 `~/.gemini/antigravity-ide`。

注入的 `systemMessage` 与 `userMessage` 会留在会话历史里。

`PreInvocation` 每次模型调用前触发，可按 `invocationNum == 0` 或 `scratch/.hook_state.json` 去抖动。用户钩子 fail open，策略钩子 fail closed。

插件内钩子须以 0 退出并输出 JSON。非零退出只记日志，并按失败放行。

```json
{
  "session-brief": {
    "SessionStart": [
      {
        "type": "command",
        "command": "python hooks/brief.py",
        "timeout": 5
      }
    ]
  }
}
```

### 6.6 Plugins

插件把技能、MCP 服务器、子代理、规则与钩子打包成一个带版本的单位。

| 组件 | 默认路径 | 作用 |
| :--- | :--- | :--- |
| 技能 | `skills/<name>/SKILL.md` | 按需加载或 `/<name>` 显式调用 |
| MCP 服务器 | `mcp_config.json` | 远端 HTTPS 或本地 stdio |
| 子代理 | `agents/<name>.md` | 专用系统提示、模型档位与工具白名单 |
| 规则 | `rules/AGENTS.md` 或 `rules/<name>.md` | 常开或按 glob 与描述触发 |
| 钩子 | `hooks.json` | 同步 shell 或提示评估 |

清单 `plugin.json` 必填 `name`，格式为小写 kebab-case。

Marketplace 另需 `displayName`、`description`、`version`、`logo` 与 `author`。`suggestedPrompts` 最多三条。

路径变量有三个。`${PLUGIN_ROOT}` 指向只读插件根，`${PLUGIN_DATA}` 指向可写数据目录，`${VARIABLE_NAME}` 取用户凭据。

安装后声明 `variables` 的插件默认禁用，填值后才启用。只声明 `oauth` 的插件安装即启用。

CLI 管理用 `agy plugin install`、`list`、`enable`、`disable`、`uninstall` 与 `validate`。

`agy plugin validate` 分 Error、Warning 与 Note 三级。`--strict` 让 Warning 也算失败，`--json` 输出机器可读结果。

### 6.7 五支柱怎么选

| 需求 | 用哪个 | 理由 |
| :--- | :--- | :--- |
| 长期语言与风格约束 | Rules | 每轮注入，稳定生效 |
| 可复用流程与脚本 | Skills | 按需加载，省上下文 |
| 事件前后自动动作 | Hooks | 能拦工具并注入上下文 |
| 打包分发与版本化 | Plugins | 带清单与版本 |
| 承载旧 Workflows | Skills | Workflows 已弃用 |

### 6.8 避坑提示

- **frontmatter 写错会静默失效**：`trigger` 必须是下划线写法。
- **目录只扫一层**：多套一层子目录就加载不到。
- **钩子路径不能带空格**：Windows 下由 `cmd /c` 执行。
- **规则下个会话才生效**：当前会话不会热更新。

## 第七章 MCP 与 MCP Apps

MCP 负责把外部工具接进 agent，MCP Apps 负责把工具结果变成可点的界面。

### 7.1 配置结构

操作路径：CLI 跑 `/mcp` 查看连接状态与实时日志，配置文件按下面的路径放置。

配置文件放 `~/.gemini/config/mcp_config.json` 或 `<workspace>/.agents/mcp_config.json`。

每个服务器只选一种传输：本地 `command` 或远端 `serverUrl`。

```json
{
  "mcpServers": {
    "local-tools": {
      "command": "node",
      "args": ["server.js"],
      "timeoutSeconds": 600
    },
    "remote-tools": {
      "serverUrl": "https://example.com/mcp"
    }
  }
}
```

远端必须是 Streamable HTTP，也接受 `url` 字段。旧的 HTTP 加 SSE 与 `httpUrl` 字段不受支持。

同名服务器先运行者保有名字。改配置后需要重启该服务器。

### 7.2 可选字段

| 字段 | 作用 |
| :--- | :--- |
| `args` | 传给 `command` 的参数 |
| `env` | 服务器进程的环境变量 |
| `cwd` | 服务器进程的工作目录 |
| `headers` | 远端请求头 |
| `authProviderType` | 设为 `google_credentials` 时走 ADC |
| `oauth` | 含 `clientId` 与可选的 `clientSecret` |
| `disabled` | 停用该服务器 |
| `enabledTools` | 只启用列出的工具 |
| `disabledTools` | 停用列出的工具 |
| `tools` | 逐工具设置 `eager` 与 `background` |
| `timeoutSeconds` | 覆盖连接与调用超时 |

### 7.3 超时

默认连接与列举工具 5 分钟，每次工具调用 3 分钟。

`timeoutSeconds` 填正数同时替换两者，填负数关闭两者，填 0 或省略保持默认。

180 秒是默认的单次调用上限。长任务要在服务器配置里显式放大。

### 7.4 惰性加载与预加载

工具默认惰性装载。连接时把每个工具的 JSON schema 写到 `<app-data-dir>/mcp/<serverName>/<toolName>.json`。

系统提示只列工具名。agent 需要时读 schema，再经 `call_mcp_tool` 调用。

标 `"eager": true` 的工具以 `mcp_<serverName>_<toolName>` 形式预注册进原生工具声明。

写盘失败时，该服务器全部工具自动转为 eager。

| 方式 | 优点 | 代价 |
| :--- | :--- | :--- |
| 惰性加载 | 省上下文，工具多也不挤 | 多一次读 schema 的往返 |
| 预加载 | 调用路径短，参数校验早 | 每个工具常驻系统提示 |

### 7.5 OAuth 与凭据

凭据解析顺序为手动 `oauth.clientId`、CIMD、DCR。

Antigravity 的 CIMD 地址是 `https://antigravity.google/oauth/client-metadata.json`，回调是 `https://antigravity.google/oauth-callback`。

令牌存于 `~/.gemini/antigravity/mcp_oauth_tokens.json`。

`authProviderType` 设为 `google_credentials` 时走 ADC。

### 7.6 MCP Apps 四个落点

MCP Apps 只在 App 2.34.0 及以上渲染。客户端在 `initialize` 时声明 `capabilities.extensions["io.modelcontextprotocol/ui"]`。

CLI 与 IDE 照常执行工具，但只读纯文本 `content`。

| 落点 | 声明方式 | 行为 |
| :--- | :--- | :--- |
| 对话内联卡 | `_meta.ui.resourceUri` | 替换折叠的工具步骤卡，最高 800 px |
| 侧边面板 | `aux_pane` 入口 | 在会话旁打开，每个工具一个标签 |
| 全页 | `global` 入口 | 从左栏 `Plugins` 打开，不带会话能力 |
| 文件查看器 | `file` 入口 | 替换声明扩展名的内置查看器 |

```json
{
  "_meta": {
    "ui": { "resourceUri": "ui://acme-cloud/deployments.html" },
    "com.google.antigravity/ui": {
      "entrypoints": [
        { "type": "aux_pane", "title": "Acme Deployments" },
        { "type": "global", "title": "Acme Deployments" }
      ]
    }
  }
}
```

`file` 入口的工具对模型永久隐藏，并必须提供 `extensions` 数组。

`aux_pane` 与 `global` 入口的工具不在对话内联渲染。

扩展名统一转小写并补前导点。第一个声明该扩展名的启用服务器胜出。

### 7.7 可见性与宿主限制

`_meta.ui.visibility` 取 `["app"]` 的工具只供界面使用，模型看不到。

`file` 入口不受 `visibility` 影响，始终对模型隐藏。

CLI 忽略 `visibility`，会把列出的工具全部暴露给模型。

| 限制项 | 上限或行为 |
| :--- | :--- |
| HTML 与文件读写 | 10 MiB |
| 持久化工具结果 | 1 MiB |
| 单视图并发 `tools/call` | 24（2.39.0 从 4 提升） |
| 隐藏后台帧 | LRU 保留 5 |
| 内联卡高度 | 默认 150 px，最高 800 px |
| 关闭视图 | 不发 `ui/resource-teardown` |
| iframe | 默认拒绝，且不持久化存储 |

### 7.8 避坑提示

- **写盘失败会全部转 eager**：工具多时反而挤占上下文。
- **工具列表为空先查路径**：`command` 指向的解释器与脚本要存在。
- **同名服务器先到先得**：改名或停用重复项后再连。
- **远端只认 Streamable HTTP**：旧 SSE 写法会被拒绝。

## 第八章 多智能体协同

原生子代理负责分工，`/swarm` 负责并行拆活。

### 8.1 四种编排

| 编排 | 触发 | 结构 | 时程 | 套餐 |
| :--- | :--- | :--- | :--- | :--- |
| 子代理 | 自动委派或 `@` 提及 | 各自后台运行，向发起者回报 | 秒至分钟 | 全套餐 |
| `/boost` | 立即开始 | 编排器加深度编码者，逐轮验证 | 秒至小时 | 付费 |
| `/swarm` | 立即开始 | 协调者拆活，worker 与 verifier 协作 | 分钟至小时 | 全套餐 |
| `/teamwork` | 先做范围访谈 | 哨兵加项目编排器，四类角色把关 | 小时至天 | 付费 |

### 8.2 原生子代理

内置子代理有三个。`research` 只读调研代码库，`browser` 操作与检查网页，`self` 克隆调用者的系统指令与工具。

父代理调用 `invoke_subagent` 生成一个并发会话，带独立角色与初始提示。

自定义 agent 的 YAML 字段含 `name`、`description`、`tools`、`mainAgent`、`subagent`、`model`、`commandExecutionPolicy`、`mcpServers`、`skills` 与 `plugins`。

`tools` 是白名单，`send_message` 始终包含。省略文件编辑与 shell 工具即可得到只读评审者。

`model` 可取 `inherit`、`flash_lite`、`flash` 或 `pro`。`commandExecutionPolicy` 可取 `off`、`auto`、`eager` 或 `sandbox`。

子代理三态为 `Running`、`Idle` 与 `Killed`。闲置者收到消息会自动唤醒并保留上下文。

被杀的子代理不可复活，其临时工作树会被清理。嵌套深度上限 10 层。

`tools` 写错未映射的工具名可能导致子代理挂起，这是官方标注的已知问题。

### 8.3 Swarm 与 Teamwork

`/swarm` 由协调者拆活，具名 worker 与 verifier 在共享留言板用 `@` 协作。闲置成员不消耗 token。

CLI 用 `/swarm board` 或 `Alt` 加 `S` 打开全屏留言板。

worker 默认与主会话同模型，也可指定其他模型。并发改同一仓库时，可给每个 worker 独立工作副本。

`/teamwork` 先做范围界定访谈，随后进入里程碑制执行。

| 完整性模式 | 严格度 | 主要约束 |
| :--- | :--- | :--- |
| `development` | 宽松 | 只查伪造产出与空壳实现 |
| `demo` | 中等 | 禁止拷贝开源核心逻辑，禁止外包核心工作 |
| `benchmark` | 最严 | 全从零实现，仅用语言标准库 |

### 8.4 什么时候用哪个

| 情形 | 选择 | 理由 |
| :--- | :--- | :--- |
| 一个只读代码调研 | 子代理 `research` | 秒级回报，不占主上下文 |
| 三个以上独立工作包 | `/swarm` | 并行拆活，互不阻塞 |
| 单会话内规划加执行 | `Orchestrator` | 不拆会话，交接自动 |
| 里程碑制长项目 | `/teamwork` | 多角色逐段把关 |

### 8.5 反重力中文工作台插件（antigravity-chinese-skill）

插件代号 `antigravity-chinese-skill`，展示名为“反重力中文工作台 · ZH Workbench”。安装到 `~/.gemini/config/plugins/antigravity-chinese-skill` 后即可在 Customizations 页面启停。

插件内置常驻中文规则、`agy-zh-guide` 与 `agy-localize` 两套中文技能、零依赖 Node.js MCP 看板 `bin/workbench_mcp.mjs`、L2 覆盖引擎 `bin/zh_overlay.mjs`（含 3,983 条词典与 `--harvest` 采词）以及只读评审代理 `agents/report-auditor.md`。

语言规则只要求最终回复、计划与交付文档用简体中文，思考链保持模型原生推理。

### 8.6 避坑提示

- **上下文隔离**：子代理看不到主会话历史，输入材料与约束要一次写全并给清绝对路径。
- **超时按体量设置**：长任务给足执行预算，避免任务中途被超时中断。
- **只读成员最适合并行**：调研与审校类子代理不写盘，最后由主代理统一汇总。

## 第九章 汉化路线与故障排查

汉化按层选择，排错按链路从外到内，先确认现象再动手改配置。

### 9.1 汉化四层

官方没有界面语言开关。界面控件、菜单与设置页为英文，中文只出现在内容层。

| 层 | 手段 | 覆盖 | 风险 | 默认 |
| :--- | :--- | :--- | :--- | :--- |
| L0 | 插件规则、中文技能、术语表 | 内容层 | 无 | 启用 |
| L1 | IDE 语言包与 `argv.json` | VS Code 工作台 | 低 | 可选 |
| L2 | CDP 运行时 DOM 覆盖 | 桌面端界面文案 | 中 | 可选 |
| L3 | 改 `app.asar` | 菜单与弹窗 | 高 | 拒绝 |

L0 改规则、技能与术语表，不动界面。它不会让任何按钮变中文。

L1 只覆盖 VS Code 工作台。Agent 面板、模型管理、欢迎页与会话标题不在语言包词条里。L1 只对 Antigravity IDE 与 VS Code 扩展生效，本机未安装 IDE，当前环境用不到这一层。

L1 的落地是安装 `ms-ceintl.vscode-language-pack-zh-hans`，并在用户数据目录的 `argv.json` 写入 `"locale": "zh-cn"`。

L2 是唯一能覆盖 Hub 主界面的手段，需要带调试端口启动应用。工具是插件自带的 `bin/zh_overlay.mjs`（v2.2.0），推荐用 `--launch --watch --port 9333` 启动并常驻防掉守护，或单次 `--attach --port 9333` 注入。

L3 只能改到约 32 条菜单与托盘文案、4 个本地页面与若干消息框。官方更新会整包覆盖。

四层的完整命令、词典规范与回滚步骤以汉化专题文档为准，本手册只给选层判据。

### 9.2 高频故障排查

| 现象 | 原因 | 处理 |
| :--- | :--- | :--- |
| MCP 工具调用 180 秒被中断 | 默认单次调用上限 3 分钟 | 调大该服务器的 `timeoutSeconds` |
| 工具列表里缺少某个 MCP 工具 | 惰性装载或服务器未连接 | 查 `/mcp` 状态与 schema 目录 |
| 远端 MCP 连不上 | 用了旧 SSE 或 `httpUrl` | 改用 `serverUrl` 的 Streamable HTTP |
| 外网请求全部失败 | 代理未生效或节点不可用 | 先测本机代理端口，再试直连 |
| 账号显示免费版 | 账号归属地或支付方式不受支持 | 换支持区账号或订阅 |
| 钩子输出乱码 | Windows 控制台代码页不匹配 | 输出单行 JSON，中文按 ASCII 转义 |
| 钩子不执行 | `hooks.json` 放错层级或路径带空格 | 放插件根，路径不留空格 |
| 插件列表看不到 | 目录名或 `name` 被占用 | 改名或卸载同名插件 |
| MCP 服务器显示未连接 | 解释器路径或脚本缺失 | 核对 `command` 路径与服务器脚本 |
| `agy` 命令找不到 | 未安装或未重开终端 | 跑 `where agy`，装后重开终端 |
| 计划卡片没有 `Proceed` | 审阅策略为 `Always Proceed` | 在消息框回复 `proceed` |
| 允许过的命令还被问 | 命令含重定向或命令替换 | 改用 `regex:` 或整行字面命中 |
| `localhost:8080` 被拦 | 授权按端口隔离 | 规则里只写 `localhost` |
| 沙箱不可用 | 系统版本不足 | Windows 需 11 24H2 加 2026 年 8 月更新 |
| 设置打不开并进错误屏 | 配置文件损坏 | 临时用默认值继续，或用默认覆盖并留副本 |

“账号显示免费版”一行的归因来自中文社区实测，不是官方结论。其余各行均可追溯到官方文档或本机审计。

### 9.3 排错顺序

日志入口有两处。CLI 在 `%USERPROFILE%\.gemini\antigravity-cli\log\cli-*.log`，Hub 在 `%APPDATA%\Antigravity\logs\language_server.log`。

1. **看状态**：`/mcp`、`/usage`、`/tasks` 与 `Settings` 对应页。
2. **查路径**：解释器、脚本、插件目录与日志文件是否存在。
3. **读日志**：先看错误码与最后几行，再决定是否加日志。
4. **复现最小样本**：一个工具、一条命令、一个文件。
5. **改一处验一处**：不并发改多个配置，避免无法归因。

### 9.4 避坑提示

- **先选层再动手**：L0 不会改界面，L2 需要带调试端口启动。
- **别把密钥写进配置**：`plugin.json`、`sidecar.json` 与 `hooks.json` 都会被读取。
- **插件只加面板**：不能替换 Hub 左栏、设置页与标题栏。
