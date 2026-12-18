# 桌面端运行时覆盖

本文件说明 `bin/zh_overlay.mjs`（v2.4.0）的工作原理、六个子命令、防掉守护、隔离边界与词典维护。

## 一、为什么只能是运行时

本机是薄 Electron 壳加 `language_server` 内嵌 Hub UI 的结构。

| 组件 | 体量（2.42.0 实测） | 承载内容 |
| :--- | :--- | :--- |
| `resources/app.asar` | 约 8.3 MB | 窗口、菜单、托盘、原生弹窗 |
| `resources/bin/language_server.exe` | 约 252 MB | Hub 页面、设置、会话、浏览器代理 |

前端产物以压缩形式嵌在 Go 二进制的 `embed.FS` 里，磁盘上没有可直接改写的文本文件。

结论：任何覆盖主界面的方案都必须在渲染进程里做，这是 L2 的存在理由。

## 二、连接链路

```text
zh_overlay.mjs
  fetch http://127.0.0.1:9333/json/list      取调试目标
  new WebSocket(wsUrl)                        连上渲染进程
  Runtime.evaluate(注入源码)                  在页面里装运行时
```

只用到两个 Node 原生能力：全局 `fetch` 与全局 `WebSocket`。不装任何 npm 包，不依赖 `ws` 与 `puppeteer`。

## 三、六个子命令

### `--dry-run`

不出网，不连浏览器。做五件事。

1. 解析词典，检查空值、重复英文键、超长条目、保留词冲突。
2. 跑 44 条隔离与动态模板用例，验证命中、大小写兜底、长说明句、动态配额、2.39.0–2.42.0 动态标签与跳过分支。
3. 检查隔离选择器是否覆盖必需的面。
4. 用 `new Function` 解析运行时源码，确认语法可执行。
5. 检查运行时是否含 `WeakMap`、`MutationObserver`、`queueMicrotask`、`attrOriginals`。

改完词典必须先跑这一条。

### `--launch`

先探测端口或检测 `Antigravity.exe` 进程。若未运行，则脱离控制台启动（避免输出干扰），等主窗口稳定后再自动执行 `--attach`。

若已有进程在运行且未开启调试端口，脚本只打印退出重开指引，绝不结束现有进程。

### `--status`

读 `/json/list`，列出全部调试目标，并探测所有匹配页面里是否已装运行时。

### `--attach`

选出全部匹配的页面目标（`page` / `webview` / `iframe`），连上，注入运行时，返回文本与属性统计。

### `--watch`

常驻监听模式，支持单用或配合 `--launch --watch` 与 `--attach --watch`。

脚本通过临时目录 PID 锁防止重复启动，按 `--interval`（默认 2000 毫秒）定期巡检调试目标。一旦后端重载或新开子面板导致页面标记缺失，立即自动补注。

### `--restore`

对所有匹配页面调用 `restore()`，把每个被改过的文本节点和属性（`placeholder` / `title` / `aria-label`）写回原文，断开观察器，删除全局标记。

页面重载后运行时自然消失，此时 `--restore` 会返回"无需还原"，属正常。

## 四、端口与启动

默认端口 9333。应用必须带 `--remote-debugging-port` 启动。

```powershell
node bin/zh_overlay.mjs --launch --port 9333
```

三条硬要求。

1. 必须完全退出后再启动，托盘图标也要退出，否则参数不生效。
2. 端口只监听回环地址，不对外暴露。
3. 工具不会结束正在运行的进程，检测不到端口时只打印指引。

## 五、隔离边界

### 整棵子树跳过

选择器命中任一祖先即跳过整个子树。

| 类别 | 选择器要点 |
| :--- | :--- |
| 输入控件 | `input`、`textarea`、`select`、`option` |
| 可编辑区 | `[contenteditable]` 且不为 false |
| 多行输入 | `[role="textbox"]`、`[aria-multiline="true"]` |
| 代码编辑器 | `.monaco-editor`、`.monaco-diff-editor` |
| 终端 | `.xterm`、`.xterm-screen` |
| 代码与预格式 | `pre`、`code`、`kbd`、`samp`、`var` |
| Markdown 正文 | `[data-markdown-root]`、`.markdown-body` |
| 模型思考块 | 含 thinking 或 thought 的测试标识与类名 |
| 会话标题 | 含 conversation-title 的标识与类名 |
| 项目名 | 含 project-name 或 projectName 的标识与类名 |
| 消息流 | `[role="log"]`、`[role="article"]` |
| 非渲染内容 | `script`、`style`、`noscript`、`template`、`svg`、`canvas`、`iframe` |

### 单节点级跳过

| 条件 | 原因 |
| :--- | :--- |
| 文本为空或纯空白 | 无意义 |
| 长度超过 240 | 属正文而非控件标签 |
| 词数超过 45 | 属段落正文 |
| 以协议头开头 | 是链接 |
| 形如文件路径 | 是数据 |
| 命中保留词 | 品牌、键帽与档位不译 |
| 词典未收录 | 不猜 |

### 替换方式

文本节点整串相等才替换（含受控的多词/首字母大写小字面兜底），不做子串替换。

对用量时间窗（如 `5h limit`、`Resets in ...`）、运行耗时（`Worked for ...`）、相对时间（`3m ago`）与折叠计数（`Show 11 More`）提供受控模板匹配。

属性翻译仅触及隔离区外的 `placeholder`、`title`、`aria-label`，绝不读取或改写输入框 `.value`。对 `New` 区分徽标（`新`）与新建按钮（`新建`）。

原文首尾空白保留，中间连续空白压成一个空格后比对。

原文存进 `WeakMap`，还原时逐个写回，不在页面里留中间态字符串。

## 六、观察器

用 `MutationObserver` 监听 `childList`、`subtree`、`characterData` 与 `attributes`（`attributeFilter: ['placeholder', 'title', 'aria-label']`）。

节流策略两层。

1. `queueMicrotask` 把同一轮微任务里的多条变更合成一次调度。
2. 两次实际扫描间隔不小于 50 毫秒，避免连续重渲染时反复全树扫描。

字符数据变更的处理有两点细节。

- 若新值与上次写入值相同，说明是自己写的，直接忽略。
- 若节点已被改过又被外部改写，先清掉存档再重新判定。

## 七、词典维护

词典在 `bin/glossary.zh.json`，结构为 `meta` 加 `preserve` 加 `entries`。

| 字段 | 约束 |
| :--- | :--- |
| `meta.maxTextLength` | 未命中精确词典时的单条英文字符上限，默认 240 |
| `meta.maxEntryLength` | 精确命中词典（如插件市场长简介）的字符上限，默认 500 |
| `meta.maxWords` | 未命中精确词典时的单条英文词数上限，默认 45 |
| `preserve` | 不译清单，命中即跳过 |
| `entries[].en` | 与界面字面完全一致 |
| `entries[].zh` | 纯文本，不含尖括号 |
| `entries[].cat` | 分类，用于统计 |

扩充流程。

1. 实机截取真实文案，确认是独立叶子文本节点。
2. 判断它是否会出现在输入框、编辑器、标题或项目名里。
3. 追加条目，跑 `--dry-run`。
4. 通过后 `--attach` 验证，再 `--restore` 复验可还原。

词条只增不减。删除要同步升 `meta.version`。

## 八、覆盖率预期

按官方界面结构估算，L2 的可达面集中在四类。

| 区域 | 预期覆盖 |
| :--- | :--- |
| 左栏六项与定制页签 | 高 |
| 设置页标签与按钮 | 高 |
| 权限卡片按钮 | 高 |
| 概览分区标题 | 中高 |
| 侧边面板标签操作 | 中高 |
| 设置项与权限说明长句 | 高（v2.0.0 已放宽至 240 字符 / 45 词） |
| 会话标题与项目名 | 零，主动排除 |

覆盖率高不等于全中文。刻意留英文的三类是有意为之：正文、数据、品牌。

## 九、故障排查

| 现象 | 排查顺序 |
| :--- | :--- |
| 端口未开放 | 是否带参数启动，是否完全退出过（含托盘图标） |
| 终端红字 `Failed to list WSL distros` | 本机未装 WSL 时的正常启动探测，与注入无关；用 `--launch` 或 `Win+R` 可免刷屏 |
| 无页面目标 | 主窗口是否加载完成 |
| 注入成功但无变化 | 文案是否在词典里，是否被隔离规则挡住 |
| 反复跳回英文 | 记录文案与所在区域，判断是否重渲染 |
| 还原不彻底 | 是否有页面自身写入的中文，与本工具无关 |
| 注入后界面卡顿 | 立即 `--restore`，再查是否有超大子树被反复扫描 |

## 十、与社区方案的差异

| 维度 | 本工具 | 常见社区做法 |
| :--- | :--- | :--- |
| 依赖 | 零 npm 包 | 常需 puppeteer 或 ws |
| 安装包 | 不改 | 部分方案整包替换 |
| 还原 | 页面内一键还原 | 关进程或重装 |
| 隔离 | 选择器加长度加词数三重 | 多为选择器单重 |
| 词典 | 结构化 JSON 加校验（4,028 条实机与官方更新词条） | 多为散落映射表 |
| 进程处置 | 永不结束进程 | 部分方案会重启应用 |

## 十一、自动启动

不必每次手敲 `--launch`。运行一次 `powershell -File bin/install_autostart.ps1`，开始菜单与桌面的 Antigravity 快捷方式会改走 `bin/zh_autostart.vbs`，先无窗口执行 `--launch --notify --port 9333`（返回 0 后再后台拉起 `--watch`），遇占锁先唤醒已运行窗口，异常时弹出明确提示。原快捷方式备份为 `.lnk.agybak`，`-Uninstall` 可还原。

另有 `hooks/ensure_overlay.py`：会话启动时若 9333 已开放，就后台拉起 `--watch`（PID 锁防重复）。若应用不是经快捷方式启动、端口未开放，两者都不会动它，也不会结束进程。

## 十二、使用检查清单

1. 先 `--dry-run`，确认 44 条用例全过。
2. 未启动 Antigravity 时建议用 `--launch --watch`（或已带端口时运行 `--watch`）保持防掉守护。
3. `--attach` 后肉眼核对三处：左栏、设置页（含说明长句）、权限卡片。
4. 关一个标签再开，确认观察器与 `--watch` 守护跟上新节点。
5. `--restore` 后确认文本与属性全部回英文，再决定是否长期使用。
