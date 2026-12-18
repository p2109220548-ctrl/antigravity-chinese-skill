# 核心中英术语表

术语表有两个用途。一是回答问题时统一说法，二是桌面端中文覆盖引擎的词典来源。

线上词典本体在插件的 `bin/glossary.zh.json`，本文件是它的说明与扩展规范。

## 一、不译清单

下列词在任何位置都保留英文原文，不音译、不意译。

| 类别 | 保留词 | 理由 |
| :--- | :--- | :--- |
| 模型家族 | Gemini、Gemini Helium、Gemini Flash、Gemini Pro、Claude、GPT、Lyria 4、Gemini Transcribe 1、Gemini Decision 2 | 官方产品名，翻译后无法与界面搜索匹配 |
| 编排角色 | Orchestrator、Planner 的模型名 | Orchestrator 是产品概念，硬译会与"编排器"混淆 |
| 思考档位 | Low、Medium、High、Extra、Extra High、Max | 与设置项及选择器字面绑定，翻译后无法对照 |
| 产品与协议 | Antigravity、MCP、API、CLI、SDK、SSH、Git、GitHub、VS Code | 通用缩写与商标 |
| 工作区概念 | Worktree | Git 术语，中文社区普遍不译 |

Planner 与 Executor 属于界面角色名，可以译成"规划器"与"执行器"，但首次出现要带上英文原文。

## 二、界面骨架

| 英文 | 中文 | 备注 |
| :--- | :--- | :--- |
| New Conversation | 新建会话 | 左栏顶部 |
| Conversation History | 会话历史 | 左栏第二项 |
| Automations | 自动化 | 原 Scheduled Tasks |
| Projects | 项目 | 左栏第四项 |
| Customizations | 定制 | 技能与插件的总入口 |
| Settings | 设置 | 左栏底部 |
| Inbox | 收件箱 | 通知与待办 |
| Marketplace | 插件市场 | 定制页签之一 |
| Installed | 已安装 | 定制页签之一 |
| Outside of Project | 独立会话 | 独立会话落点 |

## 三、会话与输入

| 英文 | 中文 |
| :--- | :--- |
| Add Context | 添加上下文 |
| Mentions | 提及 |
| Quote | 引用 |
| Selected text | 选中文本 |
| Terminal output | 终端输出 |
| Voice mode | 语音模式 |
| Start Voice mode | 开始语音模式 |
| End Voice mode | 结束语音模式 |
| Select Model | 选择模型 |
| Reasoning effort | 推理强度 |
| Plan mode | 计划模式 |

常见输入框与设置项补充：`New chat` 译"新建对话"，`Input Box` 译"输入框"，`Queued messages` 译"排队消息"，`Queue` 译"排队发送"，`Send Immediately` 译"立即发送"。

## 四、侧栏与概览

| 英文 | 中文 |
| :--- | :--- |
| Side Panel | 侧边面板 |
| Overview | 概览 |
| Toggle Overview Panel | 切换概览面板 |
| Subagents | 子代理 |
| Background Tasks | 后台任务 |
| Goals | 目标 |
| Documents | 文档 |
| Artifacts | 产物 |
| Links | 链接 |
| Modified Files | 已修改文件 |
| Uploads | 上传 |
| See all | 查看全部 |
| Customize Sections | 自定义分区 |
| Split Right | 向右分屏 |
| Split Down | 向下分屏 |

## 五、产物与审阅

| 英文 | 中文 | 说明 |
| :--- | :--- | :--- |
| Artifact | 产物 | 结构化交付物 |
| Implementation Plan | 实施计划 | 改代码前的计划卡 |
| Walkthrough | 走查报告 | 完成后的总结卡 |
| Proceed | 继续 | 计划卡主按钮 |
| Review Changes | 审阅更改 | 差异面板入口 |
| All Changes | 全部更改 | 差异视图一 |
| Per Turn | 按轮次 | 差异视图二 |
| Commit Tree | 提交树 | 差异视图三 |
| Accept all | 全部接受 | 批量操作 |
| Reject all | 全部拒绝 | 批量操作 |
| Request changes | 请求修改 | 审阅结论 |
| Comments | 评论 | 胶囊标签计数 |

`Artifact` 统一译"产物"，不用"制品"或"工件"，避免与构建产物混淆。

## 六、权限与安全

| 英文 | 中文 |
| :--- | :--- |
| Permission Preset | 权限预设 |
| Request Review | 逐次审阅 |
| Default | 默认 |
| Auto | 自动 |
| Turbo | 极速 |
| Always Ask | 始终询问 |
| Always Proceed | 始终继续 |
| Always Allow | 始终允许 |
| Allow Once | 允许一次 |
| Deny | 拒绝 |
| Ask | 询问 |
| Skip | 跳过 |
| Sandbox | 沙箱 |
| Unsandboxed | 非沙箱 |
| Plan Review Policy | 计划审阅策略 |

`Turbo` 译"极速"而不是"涡轮"，因为它在界面里表达的是最宽松的放行档位。

## 七、多代理

| 英文 | 中文 |
| :--- | :--- |
| Swarm | 蜂群协作 |
| Swarm Board | 蜂群看板 |
| Coordinator | 协调者 |
| Worker | 工作者 |
| Verifier | 校验者 |
| Teamwork | 团队协作 |
| Sentinel | 哨兵 |
| Project Orchestrator | 项目编排器 |
| Critic | 评审者 |
| Challenger | 质疑者 |
| Auditor | 审计者 |
| Success Auditor | 成效审计者 |
| Milestone | 里程碑 |
| Boost | 深度推理 |
| DeepCoder | 深度编码者 |
| DeepInvestigator | 深度调查者 |
| Improvement Round | 改进轮次 |
| Scoping | 范围界定 |

## 八、状态词

| 英文 | 中文 | 出现位置 |
| :--- | :--- | :--- |
| Running | 运行中 | 子代理与任务 |
| Idle | 空闲 | 子代理 |
| Killed | 已终止 | 子代理 |
| Pending | 待处理 | 任务队列 |
| Waiting | 等待中 | 授权与依赖 |
| Completed | 已完成 | 任务 |
| Failed | 失败 | 任务与运行 |
| Canceled | 已取消 | 用户中断 |
| Interrupted | 已中断 | 系统中断 |
| Enabled | 已启用 | 插件与技能 |
| Disabled | 已禁用 | 插件与技能 |

子代理三态固定为 Running、Idle、Killed。被杀的子代理不可复活，其临时工作树会被清理。

## 九、动作与对话框

| 英文 | 中文 |
| :--- | :--- |
| Continue | 继续 |
| Finish | 结束 |
| Done | 完成 |
| Retry | 重试 |
| Cancel | 取消 |
| Save | 保存 |
| Apply | 应用 |
| Reset | 重置 |
| Rename | 重命名 |
| Duplicate | 复制副本 |
| Archive | 归档 |
| Expand | 展开 |
| Collapse | 收起 |
| More actions | 更多操作 |
| No results found | 未找到结果 |
| Type to search | 输入关键词搜索 |

`Done` 与 `Finish` 语义接近，分别译"完成"与"结束"，避免同一界面出现两个"完成"。`Raw` 与 `Preview` 并排时译"原文"，不译"原始"。

## 十、浏览器与远程

| 英文 | 中文 |
| :--- | :--- |
| Browser Use | 浏览器操作 |
| Built-in Browser | 内置浏览器 |
| External Browser | 外部浏览器 |
| Browser actuation rules | 浏览器操作规则 |
| Browser JavaScript execution policy | 浏览器 JavaScript 执行策略 |
| Take screenshot | 截图 |
| Remote Agents | 远程代理 |
| Remote Control | 远程控制 |
| Connect over SSH | 通过 SSH 连接 |
| Stop SSH Server | 停止 SSH 服务器 |
| Disconnected | 已断开连接 |
| Reconnecting | 正在重连 |
| Connection lost | 连接已丢失 |
| Computer Use | 电脑操作 |
| Banked Resets | 结余重置额度 |
| Best of N | 多路择优（Best of N） |
| Checkpoint | 检查点 |
| Preferences | 偏好设置 |
| From settings | 沿用设置 |
| Needs review | 待审阅 |
| Show tool arguments | 显示工具参数 |
| Pinch to zoom | 捏合缩放 |
| Text direction | 文本方向 |
| Reveal | 显示文件 |
| Voice dictation | 语音听写 |
| Mute Tab | 标签页静音 |

## 十一、翻译四条约定

1. 短标签优先四字以内，超过六字要重写而不是硬压。
2. 同一英文只对应一个中文，同一中文尽量只对应一个英文。
3. 按钮用动宾结构，例如"审阅更改"；状态用名词或形容词，例如"运行中"。
4. 译文不出现尖括号与 HTML 片段，避免被渲染成标签。

## 十二、词典扩充流程

1. 先在实机界面里截取真实文案，确认它是独立叶子文本节点。
2. 判断该文案是否会出现在输入框、编辑器、会话标题或项目名里，会则放弃收录。
3. 在 `bin/glossary.zh.json` 的 `entries` 追加一条，写 `en`、`zh`、`cat`。
4. 跑 `node bin/zh_overlay.mjs --dry-run`，确认无重复键、无空值、无保留词冲突。
5. 词条数只增不减，删除词条要同步改 `meta.version`。

字段约束。

| 字段 | 约束 |
| :--- | :--- |
| `en` | 与界面字面完全一致，含大小写与标点，长度不超过 240 |
| `zh` | 纯文本，不含尖括号 |
| `cat` | 取 sidebar、composer、permission、settings、artifact、panel、swarm、browser、remote、status、action、editor、plugin 之一 |

## 十三、易错对照

| 易混写法 | 正确写法 | 说明 |
| :--- | :--- | :--- |
| 制品 | 产物 | Artifact 的固定译名 |
| 涡轮 | 极速 | Turbo 档位 |
| 工作流程 | 工作流 | Workflow 的固定译名 |
| 子代理人 | 子代理 | 与界面 `Subagents` 对齐 |
| 侧边栏 | 侧边面板 | Side Panel 与左侧栏要区分 |
| 会画 | 会话 | 输入法常见错字 |
