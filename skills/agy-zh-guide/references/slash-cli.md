# 斜杠命令与 CLI 实况

App 与 CLI 在消息框或提示框输入 `/` 触发菜单，继续输入即过滤。技能会自动转成同名命令，插件技能以 `<plugin>:<skill>` 命名。

## 一、本机实况先看这条

本机 PATH 里没有 `agy`，`where agy` 返回空。凡涉及 CLI 专有能力（`-p`、`--output-format`、`agy acp`、`agy plugin`）的内容只能作对照说明，不能说成本机可用。

三步核实。

```bash
where agy
ls "$LOCALAPPDATA/agy/bin" 2>/dev/null
```

```powershell
irm https://antigravity.google/cli/install.ps1 | iex
```

装完关掉终端重开，跑 `agy --version`。默认落点为 `C:\Users\<username>\AppData\Local\agy\bin`。首次启动要求选配色、渲染模式并确认工作区信任。

## 二、规划与澄清

| 命令 | 用途 | 可用面 |
| :--- | :--- | :--- |
| `/plan` | 只读探索、澄清需求、产出可审阅实施计划 | App、CLI、IDE 扩展、IDE |
| `/grill-me` | 逐题访谈，每题给推荐答案 | App、CLI、IDE 扩展、IDE |
| `/run-workflow` | 由代理写并运行 Python 脚本编排大量代理 | App、CLI |

`/plan /grill-me <task>` 可以叠加，先访谈再出计划。

`/run-workflow` 执行前必须批准脚本。脚本可用函数为 `phase`、`log`、`agent`、`parallel`、`pipeline`、`trajectory`；执行完毕后可通过 `a.conversation_id` 获取子代理会话 ID。

## 三、委派与多代理

| 命令 | 用途 | 套餐 | 可用面 |
| :--- | :--- | :--- | :--- |
| `/goal` | 目标模式，未对齐证据不结束 | 全套餐 | App、CLI、IDE |
| `/boost` | 多代理深度推理流水线 | 付费 | App、CLI、IDE |
| `/swarm` | 协调者拆活给具名工作者与校验者 | 全套餐 | App、CLI |
| `/swarm board` | 全屏打开蜂群看板 | 全套餐 | CLI |
| `/teamwork` | 里程碑制项目，带四类把关角色 | 付费 | App、CLI、IDE |
| `/browser` | 把网页任务交给 browser 子代理 | 全套餐 | App、CLI、IDE |
| `/automation` | 引导创建常驻定时自动化 | 全套餐 | 仅 App |
| `/schedule` | 会话内一次性定时器或 cron 循环 | 全套餐 | App、CLI、IDE |
| `/remote-control` | 开关当前终端会话的远程控制 | 全套餐 | CLI |

`/goal` 同一会话只允许一个目标，新目标取消旧目标，没有迭代上限。

`/swarm` 是预览态且额度消耗高（`disable-model-invocation: true`，仅支持用户显式调用），禁用与 `invoke_subagent` 混用。

`/automation` 写入 `~/.gemini/config/sidecars/<automation-id>/sidecar.json`，新建默认暂停；2.39.0 新增 `--reuse-conversation`（置于 cron 表达式之后），支持在同一未归档会话连续续跑。

`contrib/skills/document_deliverables` 为 2.39.0 新增内置技能，规范 `.xlsx`、`.docx`、`.pptx`、`.pdf` 的原地模板编辑、表格公式与渲染核验。

`/schedule` 随会话消亡，`IsDaemon` 可跨任务续跑。

## 四、辅助问答与可视化

| 命令 | 用途 | 可用面 | 备注 |
| :--- | :--- | :--- | :--- |
| `/btw` | 只读分支回答旁支问题 | App、CLI、IDE | CLI 1.5.0 以上，App 2.32.0 以上 |
| `/codesearch` | 工作区代码检索 | CLI | 别名 `/cs`、`/search` |
| `/voice` | 语音对话或听写 | CLI | `live` 与 `dictate` 两个子命令 |
| `/generative_ui` | 生成可交互 HTML 组件 | 仅 App | CLI 无此命令 |
| `/antigravity-guide` | 依官方文档回答用法 | App、CLI | 内置技能 |

`/btw` 不污染主会话上下文，答案出现在独立的侧问标签里。

## 五、会话与上下文

| 命令 | 用途 | 别名 |
| :--- | :--- | :--- |
| `/compact` | 把已发生对话压成检查点 | 无 |
| `/context` | 上下文占用可视化面板 | 无 |
| `/resume` | 会话选择器 | `/switch`、`/conversation` |
| `/fork` | 复制会话到并行分支 | `/branch` |
| `/rewind` | 回滚到先前消息 | `/undo` |
| `/clear` | 清屏并重置上下文 | `/new` |
| `/rename` | 重命名当前会话 | 无 |
| `/diff` | 交互式差异查看器 | 无 |
| `/artifact` | 产物审阅面板 | 无 |
| `/tasks` | 任务管理器 | 无 |
| `/agents` | 代理管理器 | 无 |
| `/copy` | 复制最近回复 | 无 |
| `/add-dir` | 把目录加入工作区 | 无 |
| `/open` | 用系统默认编辑器打开路径 | 无 |

`/compact` 只有位于消息开头才生效。App 2.21.0 以上，CLI 1.2.15 以上。

`/diff` 有三个视图：`All Changes`、`Per Turn`、`Commit Tree`。行内按 C 写评论。

`/artifact` 等同 Ctrl 加 R。

## 六、配置与账户

| 命令 | 用途 | 备注 |
| :--- | :--- | :--- |
| `/learn` | 把本轮纠正沉淀为规则或技能 | 先出提案产物 |
| `/agy-customizations` | 加载定制参考 | 内置技能 |
| `/mcp-app-development` | MCP Apps 开发指南 | 仅 App |
| `/plugin` | 插件管理器 | 别名 `/plugins` |
| `/model` | 选模型并持久化 | 带参时单次覆盖 |
| `/effort` | 设置推理强度 | 档位 `low` 至 `max`（App 界面实机含 `Extra High`） |
| `/permissions` | 交互式权限规则管理 | 三个作用域 |
| `/config` | 交互式设置面板 | 别名 `/settings` |
| `/keybindings` | 快捷键编辑器 | 无 |
| `/statusline` | 开关或设置状态行 | 无 |
| `/title` | 开关终端窗口标题 | 无 |
| `/skills` | 浏览已加载技能 | `reload` 重新扫描 |
| `/hooks` | 查看已加载钩子 | 无 |
| `/mcp` | MCP 服务器管理面板 | 无 |
| `/usage` | 额度用量 | 别名 `/quota` |
| `/credits` | 额度余额与购买 | 企业账号不显示 |
| `/changelog` | 终端内发行说明 | 无 |
| `/logout` | 断开账号并清令牌 | 无 |
| `/feedback` | 反馈面板 | 无 |
| `/help` | 帮助与命令清单 | 输入 `?` 亦可 |
| `/exit` | 关闭 TUI | 别名 `/quit` |

`/learn` 的落点有三个：`AGENTS.md`、`.agents/rules/<name>.md`、`.agents/skills/<name>/SKILL.md`。

`/plugin` 的交互面板用 Tab 切 `Discover` 与 `Installed`，Ctrl 加 S 装卸，Space 启停。

## 七、CLI 子命令

| 子命令 | 用途 |
| :--- | :--- |
| `agy` | 在当前目录起 TUI |
| `agy -i "prompt"` | 带初始提示进交互模式 |
| `agy -p "prompt"` | 单次非交互输出 |
| `agy acp` | 起 ACP 服务器，走 stdin 与 stdout 的 JSON-RPC |
| `agy plugin install` | 装插件，支持 GitHub 地址 |
| `agy plugin list` | 列出已装插件 |
| `agy plugin enable` | 启用插件 |
| `agy plugin disable` | 禁用插件 |
| `agy plugin uninstall` | 卸载插件 |
| `agy plugin validate` | 校验插件，可加 `--strict` 与 `--json` |
| `agy plugin import` | 从旧扩展目录迁移 |
| `agy remote-control` | 起远程控制守护进程 |

主要启动参数。

| 参数 | 作用 |
| :--- | :--- |
| `--mode` | 四档执行模式 |
| `--model` | 指定模型 |
| `--effort` | 指定思考档位 |
| `--add-dir` | 追加工作区目录，可重复 |
| `-c` 或 `--continue` | 续最近的会话 |
| `--conversation` | 指定会话 |
| `--output-format` | text、json、stream-json |
| `--input-format` | text、stream-json |
| `--json-schema` | 结构化输出约束 |
| `--print-timeout` | 默认 0，表示不限 |
| `--sandbox` | 开沙箱 |
| `--disable-slash-commands` | 关闭斜杠命令 |

## 八、四种执行模式

| 模式 | 文件改动 | 终端命令 | 适用 |
| :--- | :--- | :--- | :--- |
| `default` | 改动前暂停，给内联差异 | 询问 | 谨慎重构 |
| `accept-edits` | 工作区内自动批准 | 询问 | 连续改文件 |
| `auto` | 自动批准 | 沙箱内自动跑，沙箱外自动评估 | 自主工作流 |
| `plan` | 不直接改，自动加 `/plan` 前缀 | 只读探索 | 陌生架构 |

`auto` 需沙箱可用，企业账号不可用。不可用时 Shift 加 Tab 循环会从 `accept-edits` 直接跳到 `plan`。

会话内按 Shift 加 Tab 循环，右下状态栏确认当前模式。1.5.7 起默认进 `auto`，不可用时进 `default`。

## 九、配置文件位置

| 文件 | 路径 |
| :--- | :--- |
| 主设置 | `~/.gemini/antigravity-cli/settings.json` |
| 快捷键 | `~/.gemini/antigravity-cli/keybindings.json` |
| 钩子 | `~/.gemini/config/hooks.json` 或工作区 `.agents/hooks.json` |
| MCP | `~/.gemini/config/mcp_config.json` 或工作区 `.agents/mcp_config.json` |
| 插件 | `~/.gemini/config/plugins/<plugin>/` 或工作区 `.agents/plugins/<plugin>/` |
| 技能 | 工作区 `.agents/skills/<name>/` 与 `~/.gemini/config/skills/` |
| 日志 | `%USERPROFILE%\.gemini\antigravity-cli\log\cli-*.log` |

`settings.json` 稀疏持久化，只写非默认值，权限位 0600。`hooks` 键写在 `settings.json` 里永不加载，必须放独立的 `hooks.json`。

## 十、headless

`-p` 单次运行，正文走 stdout，诊断走 stderr。

| 输出格式 | 结构 |
| :--- | :--- |
| `text` | 纯文本 |
| `json` | 单个信封，含 `conversation_id`、`status`、`response`、`usage` |
| `stream-json` | NDJSON，一次 `init`、多条 `step_update`、一次 `result` |

`--input-format stream-json` 必须与 `--output-format stream-json` 配对，每行形如 `{"event":"user","message":{"content":"..."}}`。

`num_turns`、`usage`、`duration_seconds` 是累计值，只有 `response` 属于当前轮。

状态值为 `SUCCESS`、`ERROR`、`CANCELED`、`INTERRUPTED`、`INVALID`、`WAITING`、`RUNNING`。

需要审批但拿不到审批时软拒绝，运行继续并以 0 退出，同时提示如何放行。

## 十一、技能转命令

CLI 把每个技能自动转成同名斜杠命令，例如技能 `deploy-staging` 生成 `/deploy-staging`。

运行中新增技能需 `/skills reload` 或开新会话。插件技能以 `<plugin>:<skill>` 命名，不与自有技能冲突。

App 内可以 `/<skill-name>` 显式调用，也可以不指定，由代理按描述自行命中。

## 十二、中英对照

| 英文 | 中文 |
| :--- | :--- |
| headless | 无头模式 |
| accept-edits | 自动接受编辑 |
| stream-json | 流式 JSON |
| scope | 作用域 |
| preview | 预览态 |
| side question | 侧问 |
| Swarm Board | 蜂群看板 |
| Improvement Round | 改进轮次 |
