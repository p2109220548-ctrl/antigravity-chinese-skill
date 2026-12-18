# 设置、权限与沙箱

官方把设置作用域分四类：Global（全局）、Project（项目）、Standalone conversations（独立会话）、Miscellaneous（其他）。

入口有三个：Cmd 或 Ctrl 加逗号、左栏底部的 `Settings`、项目旁的齿轮图标。默认按当前是否打开项目决定落点。

## 一、全局设置（2.42.0 重组为三组）

`2.42.0` 起设置导航重组为 `Preferences`（偏好设置）、`Agent`（代理）与 `System`（系统）三组，并拆出独立的 `Voice`（语音）与 `Permissions`（权限）页面，原桌面控制项收归 `General`（通用）。

| 英文 | 中文 | 归属或内容 |
| :--- | :--- | :--- |
| Preferences | 偏好设置 | 顶层分组：外观、通用、语音等个人偏好 |
| Agent | 代理 | 顶层分组：权限预设、模型与代理行为 |
| System | 系统 | 顶层分组：系统级控制、终端与高级选项 |
| Interface layout | 界面布局 | Knowledge Work 与 Software Engineering 二选一 |
| Account settings | 账户设置 | 认证会话管理与 `Enable Telemetry`（启用遥测） |
| Global permissions | 全局权限 | 权限预设四档（会话内可临时覆盖，标记 `From settings` 表示沿用设置），加细粒度规则 |
| Appearance | 外观 | 主题、面板布局与 `Chat Layout` 下的上下文额度指示器 |
| Browser | 浏览器 | 链接打开方式、下载位置、操作规则与 16 类密码库域名阻断 |
| Voice | 语音 | 独立页面：语音模式与听写（`Voice dictation`）配置 |
| Models & Usage | 模型与用量 | 额度查看（切回应用及打开面板时每 5 秒自动刷新）、超额开关、`Banked Resets`、`Orchestrator Settings` |
| Terminal | 终端 | 开发者子分区 |
| Workspaces | 工作区 | 开发者子分区（2.39.0 并列呈现 Workspaces 与 Projects，支持独立覆盖全局权限） |
| Labs | 实验功能 | 开发者子分区 |

Knowledge Work 布局下，Terminal、Workspaces、Labs 折进 `Advanced Settings`（高级设置）。

`Interface layout` 只在个人 Google 账号且 2.30.0 以上才出现。两种布局共用同一套代理、模型、权限、技能、MCP 与插件，切换只改显示哪些控件。

`Orchestrator Settings` 里可分别指定 Planner（规划器）与 Executor（执行器）的模型与思考档位。Orchestrator 本身不可调思考档位。

## 二、项目设置

| 英文 | 中文 | 内容 |
| :--- | :--- | :--- |
| Folders | 文件夹 | 本地文件夹清单，自动识别 Git |
| Agent settings | 代理设置 | 权限预设，默认 `Inherit Global`（继承全局） |
| Project-level permissions | 项目级权限 | 项目内累积的授权 |
| Customizations | 定制 | 合并全局与项目定制，逐文件夹列出技能 |

新建会话时可选 `Local`（本地）或 `Worktree`（工作树）两种工作区形态。

企业账号使用旧权限体系，`Agent settings` 里显示的是终端执行策略、项目外文件访问策略与沙箱开关，不显示权限预设。

## 三、权限四档

权限引擎把每次敏感操作表达为 `action(target)`，跨 Deny、Ask、Allow 三张表评估。优先级是 Deny 高于 Ask，Ask 高于 Allow。

| 预设 | 终端沙箱 | 终端命令 | 文件访问 | MCP 与网页 |
| :--- | :--- | :--- | :--- | :--- |
| Request Review | 关闭 | 一律询问 | 仅工作区 | 询问 |
| Default | 开启 | 沙箱内放行，沙箱外询问 | 工作区加临时目录 | 询问 |
| Auto | 开启 | 沙箱内放行，沙箱外自动评估 | 工作区加临时目录 | 询问 |
| Turbo | 关闭 | 无限制放行 | 整个文件系统 | 放行 |

四条使用事实。

1. 预设之上叠加用户规则，用户规则优先于预设。
2. `Auto` 在 macOS 与 Linux 需 2.23.0 以上，Windows 需 2.26.0 以上，且沙箱必须可用。
3. 企业账号不能用 `Auto`。
4. 沙箱不可用时默认回落到 `Request Review`。

## 四、规则语法

支持的动作与目标格式。

| 动作 | 目标写法 | 例 |
| :--- | :--- | :--- |
| `read_file` | 路径或路径前缀 | `read_file(~/notes)` |
| `write_file` | 路径或路径前缀 | `write_file(~/workspace/my-project)` |
| `read_url` | 域名 | `read_url(github.com)` |
| `execute_url` | 域名 | `execute_url(localhost)` |
| `download_url` | 域名 | `download_url(example.com)` |
| `command` | 词前缀 | `command(git status)` |
| `mcp` | 服务器名或服务器加工具名 | `mcp(github/create_issue)` 与 `mcp(github/*)` |

`command` 默认按词前缀字面匹配，正则要加 `regex:` 前缀。

前缀匹配会在下列写法下整体失效，只有整行逐字命中或整条正则命中才放行，否则回落询问。

- 命令替换：`$(...)`、反引号、`<(...)`、`$((...))`。
- 花括号展开与非字面命令名。
- 输出重定向。
- 可执行子命令的参数，例如 `git -c core.pager=<cmd>` 与 `tar --to-command`。

两条隐式规则：写权限包含读权限，拒绝读同时拒绝写。

交互授权卡片允许在点 Allow 前直接编辑目标字符串放大范围，终端命令不支持改范围。

## 五、沙箱

| 平台 | 实现 | 前提 |
| :--- | :--- | :--- |
| Linux | 内核命名空间隔离 | 隐藏宿主进程并切断网络 |
| macOS | `sandbox-exec` 的 Seatbelt 配置 | 系统自带 |
| Windows | AppContainer 与进程安全环境 | Windows 11 24H2 加 2026 年 8 月更新 |

默认可见范围。

- 可写：工作区、临时目录、常见构建缓存。
- 可读：`/usr`、`/etc` 等系统目录。
- 阻断：`~/.ssh` 与 `.env`。
- 未显式挂载的路径不可见。
- 网络默认断开，`read_url` 放行的域名进入出站白名单。

## 六、浏览器设置

| 英文 | 中文 | 取值 |
| :--- | :--- | :--- |
| Open Links In | 链接打开方式 | Built-in Browser 或 External Browser |
| Download Location | 下载位置 | 默认 `~/Downloads` |
| Browsing History | 浏览历史 | 可清除 |
| Browser Actuation Rules | 浏览器操作规则 | 站点白名单已整合进统一 `Site Access` / `Approved Sites`，含 `Browser File Downloads`（清空列表不会放行全部域名） |
| Browser Javascript Execution Policy | 浏览器 JavaScript 执行策略 | 仅 Chrome DevTools MCP 时显示，三档 |

JavaScript 执行策略三档为 `Request Review`（逐次审阅）、`Always Proceed`（始终继续）、`Disabled`（已禁用）。

站点导航授权按端口隔离。`localhost:3000` 的授权不覆盖 `localhost:8080`；要放开全部端口，规则里只写 `localhost`。

敏感 Google 子域永远需要单独规则，包括 `mail.google.com`、`docs.google.com`、`drive.google.com`、`calendar.google.com`、`chat.google.com`、`console.cloud.google.com`。

下载受 `download_url` 约束，可执行文件与活动标记类型一律阻断，含 `.exe`、`.dmg`、`.pkg`、`.msi`、`.bat`、`.cmd`、`.ps1`、`.sh`、`.dll`、`.so`、`.dylib`、`.html`、`.svg`、`.xml`、`.wasm`。

## 七、计划审阅策略

`Plan Review Policy` 只有两个取值，容易和权限预设混淆。

| 取值 | 界面显示 | 行为 |
| :--- | :--- | :--- |
| Request review | Always Ask | 默认推荐，计划或差异处停下等批准 |
| Always proceed | Always Proceed | 不让代理越过计划，`/plan` 仍等批准 |

选 `Always Proceed` 时计划卡片可能没有 `Proceed` 按钮，此时在消息框回复 `proceed`。

## 八、2.39.0 新增安全与配置项

- **Computer Use 授权**：`Computer app access` 按应用放行，编辑、终端、密码与系统设置常驻拦截。
- **敏感提权提示**：触及受保护操作时可触发一次性管理员 UAC 提权询问。
- **Chrome Profile 复用**：在安全允许下选择本地 `Chrome profile` 复用登录态（企业与学校受管配置自动排除）。
- **Network Secrets 网络密钥**：在全局设置登记代理密钥，环境变量内仅注入假占位符，真值仅对白名单域名由代理注入。
- **远程 MCP 服务器**：支持通过 URL 直接添加远程 MCP 服务器，提供 `Copy OAuth redirect URI` 登记与过期重连。
- **Banked Resets（结余重置额度）**：额度耗尽时可手动兑换 1 次重置（优先扣除最早过期额度，剩余 ≥20% 时不可兑）。

## 九、快捷键与其他

`Shortcuts`（快捷键）页是快捷键总表的唯一权威来源。`Feedback`（反馈）页是反馈表单入口。

设置损坏时进入 Settings Error 屏，三个选项。

1. 退出并手工修正文件。
2. 本次用默认值继续。
3. 用默认覆盖，原文件另存为带时间戳的 `.corrupted` 副本。

## 十、常见定位问答

问：想让代理少问几句，改哪一项。

答：改 `Global permissions` 的权限预设。想保留询问但减少范围，用 `Always Allow` 细化规则，不要直接上 Turbo。

问：项目里改了权限，为什么全局也跟着变。

答：项目级 `Agent settings` 默认 `Inherit Global`。要项目独立，先解除继承再改。

问：终端命令写了允许还老是被问。

答：命令里含重定向、命令替换或花括号展开时前缀匹配失效，改用 `regex:` 规则或整行字面命中。

## 十一、中英对照

| 英文 | 中文 |
| :--- | :--- |
| Preferences | 偏好设置 |
| Agent | 代理 |
| System | 系统 |
| Voice | 语音 |
| Models & Usage | 模型与用量 |
| From settings | 沿用设置 |
| Global permissions | 全局权限 |
| Project-level permissions | 项目级权限 |
| Permission Preset | 权限预设 |
| Request Review | 逐次审阅 |
| Default | 默认 |
| Auto | 自动 |
| Turbo | 极速 |
| Inherit Global | 继承全局 |
| Terminal sandbox | 终端沙箱 |
| Unsandboxed | 非沙箱 |
| Plan Review Policy | 计划审阅策略 |
| Browser Actuation Rules | 浏览器操作规则 |
| Advanced Settings | 高级设置 |
