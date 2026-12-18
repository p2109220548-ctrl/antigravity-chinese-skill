# 桌面端界面与交互（Antigravity 2.42.0）

本文件回答"在哪、叫什么、点了会怎样"。设置与权限见 [settings.md](settings.md)，命令见 [slash-cli.md](slash-cli.md)。

## 一、左侧栏

自上而下固定六项，位置不要记混。

| 英文 | 中文 | 点开之后 |
| :--- | :--- | :--- |
| New Conversation | 新建会话 | 在当前项目里开一轮新对话 |
| Conversation History | 会话历史 | 按项目与时间排序的会话列表 |
| Automations | 自动化 | 定时任务的创建与管理 |
| Projects | 项目 | 项目清单，右侧加号有三个入口 |
| Customizations | 定制 | 技能、规则、插件、MCP 的统一入口 |
| Settings | 设置 | 全局与项目设置的入口 |

`Projects` 与 `Workspaces` 在 2.39.0 并列呈现。

`Projects` 右侧加号提供新建本地项目、New Remote Project 与 SSH Host；菜单也支持 `New Workspace...` 与 `Move to Workspace`。

`Customizations` 内部有两个页签：`Marketplace`（插件市场）与 `Installed`（已安装）。已安装列表可逐项启用、禁用与卸载；`2.42.0` 起被暂停待审的插件显示 `Needs review`（待审阅）徽标，含本地 Shell 钩子时重新启用会先弹窗展示 `Hook commands`（钩子命令）。

## 二、会话画布

中部是消息流，底部是消息框。空消息框的占位文案原文为 `Ask anything, @ to mention, / for actions`。

消息框内的控件从左到右。

1. 模型选择器，点开可选模型与思考档位。
2. 权限预设选择器，四档可选。
3. 麦克风按钮与 `Start Voice mode`（开始语音模式）。

输入 `/` 打开命令菜单，继续输入即过滤。输入 `@` 打开引用菜单。

每个会话右上角有 `Overview`（概览）开关，面板宽度可拖。

## 三、`@` 引用

单独一个 `@` 只列 Rules 与 Conversation 两类。继续输入会按模糊匹配收窄到分类、文件、文件夹与当前会话里的产物。

| 可引用对象 | 操作方式 | 代理收到什么 |
| :--- | :--- | :--- |
| 文件与文件夹 | `@` 加名称片段，方向键选择，Enter 或 Tab 确认 | 完整路径，需要时自行读取，不粘贴内容 |
| 规则 | 选 Rules 或输入 `@rules:` | 规则全文 |
| 历史会话 | 选 Conversation 或输入 `@conversation:` | 会话标题与 ID，需要细节时读已保存记录 |
| 选中文本 | 选中后点 Quote，或用 Cmd 加 L、Cmd 加 I | 被引用的原文 |
| 行区间 | 文件或差异中选中后 Quote | 文件路径与行号，不送选中文字 |
| 产物片段 | 产物内选中后 Quote | 产物名称与所选文字 |
| 终端输出 | 集成终端选中后 Quote | 所选输出，最多最后 8 KB，附终端名 |
| 子代理消息 | 打开该子代理会话，在其消息框输入 | 只发给该子代理，不进主对话 |

行的引用在界面里显示为胶囊标签，形如 `bookmarks.js #L13-17`。

终端引用的胶囊标签形如 `terminal:bash`。

## 四、媒体与文件

消息框的 `Add Context`（添加上下文）加号可加文件、文件夹与提及项。

语音模式说明中允许在消息里附文件，例如截图或日志。

内置浏览器工具栏有相机图标，对应 `Add screenshot to conversation`（将截图添加到会话），把当前视口快照附到下一条提示。

宿主侧渲染分工如下。

| 类型 | 渲染位置 | 能力 |
| :--- | :--- | :--- |
| PDF | 侧边面板 | 缩略图、翻页、缩放、适配页宽、搜索、下载 |
| `.ipynb` | 侧边面板 | Markdown、带执行计数的代码单元、图像与错误输出 |
| 图片产物 | 侧边面板 | 可拖选区域加评论 |

## 五、侧边面板

侧边面板以标签页承载产物、文件、差异、终端、子代理会话、网页与侧问。

| 操作 | 方式 |
| :--- | :--- |
| 重排标签 | 拖动 |
| 切换标签 | Ctrl 加 Tab 或 Ctrl 加 Shift 加 Tab |
| 关闭标签 | Cmd 或 Ctrl 加 W，右键可关闭其他或左右侧标签 |
| 恢复关闭的标签 | Cmd 或 Ctrl 加 Shift 加 T，回到原位置与滚动点 |
| 最大化面板 | Cmd 或 Ctrl 加 Shift 加 M |
| 新建标签 | Cmd 或 Ctrl 加 T |

从搜索或文件树打开的文件是斜体预览标签。下一次打开会替换它，双击可固定成常规标签。

## 六、概览面板

位置在会话右上角，默认展开，按会话记忆折叠状态。

顶部五个快捷入口为：`Review`（审阅，显示增删行总数）、`Files`（文件）、`Terminal`（终端）、`Plugins`（插件），以及 `2.41.1` 新增的内置浏览器入口。

下侧分区依次为 Subagents（子代理）、Background Tasks（后台任务）、Goals（目标）、Documents（文档）、Artifacts（产物）、Links（链接）、Modified Files（已修改文件）、Uploads（上传）。

后两项默认隐藏。每区最多显示四项，`See all`（查看全部）展开，三点菜单的 `Customize Sections`（自定义分区）逐区勾选。

Knowledge Work 布局下，概览在产出前保持隐藏，去掉 Review、Terminal 与自定义分区，`Files` 改称 `Folders`，聚焦文档、产物、链接、上传与后台任务。

## 七、产物审阅

产物是代理为完成任务并沟通进度而生成的结构化交付物，覆盖实施计划、代码差异、架构图、图片与浏览器录屏。

| 产物类型 | 何时出现 | 关键动作 |
| :--- | :--- | :--- |
| Implementation Plan（实施计划） | 改代码之前 | 点 `Proceed`（继续）放行 |
| Diff（差异） | 每轮改动后 | 逐行接受、拒绝或留言 |
| Walkthrough（走查报告） | 任务完成后 | 阅读总结与截图 |
| 图片与录屏 | 需要说明界面变化时 | 拖选区域加评论 |

实施计划与审阅策略无关，一律先请求审阅。点卡片上的 `Proceed` 才继续。

对计划、差异或交付物可留行内评论。评论暂存为胶囊标签，形如 `2 Comments`，随下一条消息送出，也可在 `Proceed` 时一并提交。

审阅策略在 Settings 的 General 下以 `Plan Review Policy` 呈现，两个取值。

| 设置里的名字 | 行为 |
| :--- | :--- |
| Always Ask | 默认推荐，计划或差异处停下等批准 |
| Always Proceed | 不让代理越过计划，用 `/plan` 时仍等批准 |

选 `Always Proceed` 时卡片可能没有 `Proceed` 按钮，此时在消息框回复 `proceed` 即可。

`Review Changes`（审阅更改）是差异面板的入口，面板内可切 `All Changes`、`Per Turn`、`Commit Tree` 三个视图。

## 八、Browser Use 与 Computer Use

两种网页后端并存，按账号类型自动选；2.39.0 另新增 `Computer Use`（电脑操作），用于本机桌面应用操控。

| 账号 | 后端 | 前提 |
| :--- | :--- | :--- |
| 个人 Google 账号 | 内置浏览器 | App 2.30.0 及以上，无需装 Chrome |
| 企业与商业账号 | Chrome DevTools MCP | App 内直接可用，IDE 需 2.6.0 以上 |

启动方式：App 内直接描述任务，或跑 `/browser <task>`。CLI 与 IDE 需先在 `chrome://inspect/#remote-debugging` 打开允许远程调试，再跑 `/browser`，Chrome 弹窗要在 60 秒内点允许。

护栏要点。

- 域名导航受 `execute_url` 约束，未批准域名会弹 `Allow executing actions on this URL`。
- `localhost` 按端口隔离，`localhost:3000` 的授权不覆盖 `localhost:8080`。
- 文件上传每次都要一次性确认，单任务上限 20 个文件、每个 50 MiB、合计 100 MiB。
- 支付页与身份提供方页面禁止代理操作。
- 浏览器子代理默认跑 Gemini Flash，额度耗尽时停下询问，不自动换模型。

站点授权规则与 Computer Use 逐应用授权（`Computer app access`，终端、编辑器、密码管理器与系统设置始终拦截）在 Settings 配置，见 [settings.md](settings.md)。

2.39.0 在会话区新增线程书签（`Bookmark thread`、`Copy thread link`）、`Quote in reply` 与 `Best of N` 多模型对战。

`2.40.0` 至 `2.42.0` 界面增强如下。

- **长对话与媒体浏览**：长会话上滚后显示 `Scroll to Top`（回到顶部）按钮；全屏灯箱与侧边面板图片支持触控板捏合缩放（`Pinch to zoom`）、双指平移与键盘缩放。
- **浏览器拾取与静音**：内置浏览器标签页支持 `Mute Tab`（标签页静音）；拾取页面元素后除留评论外，新增 `Add to Chat`（添加到会话）直接送入输入框。
- **上传与文件预览**：无法预览的本地文件在 `Download` 旁提供 `Reveal`（显示文件）按钮；文件上传确认弹窗支持列表展示路径与大小并一次批准多文件；文本方向切换（`Text direction`）移至文件查看器右上溢出菜单。
- **自动化与 MCP 交互**：对话内引用的定时自动化渲染为交互卡片，显示计划、时区与模型，本地已禁用项提供内联 `Enable`（启用）按钮；MCP 工具请求确认时可展开 `Show tool arguments`（显示工具参数）。

检查点支持 `Checkpoint (Intent Only)` 仅意图回退，回滚会话时不改写工作区当前文件。

## 九、分屏与多会话

`More actions`（更多操作）菜单的 Split 提供 `Split Right`（向右分屏）与 `Split Down`（向下分屏）。

每个窗格有独立的概览开关与独立的会话上下文。分屏适合把"读代码"与"写代码"两件事分开看。

## 十、远程三件套

| 能力 | 跑在哪 | 门槛 |
| :--- | :--- | :--- |
| Remote Agents | Google 托管远端 | 仅 Google AI Pro 与 Ultra 个人账号 |
| Remote Control | 你自己的机器 | 需在 Settings 的 Application 打开开关 |
| Connect over SSH | 远端 64 位 Linux | 本机 App 2.33.0 以上，远端开 TCP 转发 |

SSH 窗口标题带 `(SSH: <host>)` 前缀。关闭窗口不会断开远端代理，只有 `Stop SSH Server`（停止 SSH 服务器）才真正停止。

Remote Agents 会话不支持 print 模式、`/codesearch`、`/diff`、`/fork`、`/rewind`、`/btw`、`/voice`、`!` 直跑命令与 `@` 给子代理发消息，也不加载本机 MCP、插件与技能。

## 十一、中英对照小表

| 英文 | 中文 | 备注 |
| :--- | :--- | :--- |
| Side Panel | 侧边面板 | 右侧标签容器 |
| Overview | 概览 | 会话级汇总 |
| Artifact | 产物 | 结构化交付物 |
| Walkthrough | 走查报告 | 完成后的总结产物 |
| Proceed | 继续 | 计划卡片主按钮 |
| Review Changes | 审阅更改 | 差异面板入口 |
| Subagents | 子代理 | 概览分区之一 |
| Background Tasks | 后台任务 | 概览分区之一 |
| Customize Sections | 自定义分区 | 三点菜单 |
| Outside of Project | 项目之外 | 独立会话的落点 |
