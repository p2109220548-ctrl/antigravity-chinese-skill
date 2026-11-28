# Google Antigravity 汉化方案调研与插件研发验收报告

> 对象：Antigravity 桌面端 2.36.0，安装包运行时标记 44.9.1。
> 调研与实测时间：2026-11-29，数据为本机只读盘点与当日公开检索快照。
> 配套文档：操作指南见同目录 `Antigravity_完全使用操作指南.md`，导航页见 `README.md`。

## 一、执行摘要与结论

### 1.1 带数字的结论速览

| 编号 | 结论 | 关键证据 | 核验状态 |
| :---: | :--- | :--- | :--- |
| 1 | 官方三条产品线均无中文界面 | 67 页官方文档无语言页，Settings 四类无语言项 | 官方文档级核验 |
| 2 | 官方已承认在改，无时间表 | 负责人 2026-11-28 回应亚洲开发者催更 | 社区搬运与对账 |
| 3 | IDE 有官方语言包，桌面端没有 | 微软简体语言包 1.131.0 可装，只覆盖 VS Code 工作台 | 接口实测 HTTP 200 |
| 4 | 桌面端界面不在 `app.asar` 内 | 6.7 MB 薄壳对照 214 MB Go 二进制 | 本机逆向盘点 |
| 5 | 社区主线是非侵入注入 | 活跃高星项目以 CDP 注入与规则层为主 | 15 仓 README 实拉 |
| 6 | 本套件 L0–L2 验证通过 | 20 个安装文件（全包 22 项），3,415 词条，29 条自检全过 | 本地与 E2E 实测 |

### 1.2 四个核心问题的直接回答

- **官方现状**：三条产品线无界面语言切换，中文只能出现在内容层，界面控件仍为英文。
- **社区优劣**：补丁派星数领先，官方更新后失效；无损覆盖派活跃度高，改包成本为零。
- **本机限制**：薄 Electron 壳加厚 Go 单体，Hub 正文在内嵌资源里，改 `app.asar` 只能碰到边角。
- **本次交付**：`antigravity-chinese-skill` 把中文规则、操作指南技能与 L2 桌面端覆盖引擎装进一个整包。

### 1.3 三条选型建议

- **日常使用**：启用 `antigravity-chinese-skill`，走 L0 内容层，零风险，官方更新不受影响。
- **IDE 用户**：加装微软简体语言包并写 `locale` 键，覆盖工作台菜单与设置页。
- **桌面端强需求**：接受常驻注入进程，用 `zh_overlay.mjs` 走 L2，随时可关闭还原。

## 二、官方支持现状与本地安装逆向盘点

### 2.1 67 页官方文档的语言现状

抓取范围为 antigravity.google 官方文档 Markdown 镜像，67 个页面全部返回 HTTP 200，缓存体量约 1.6 MB。四个角度的排查结果一致指向同一结论。

| 排查角度 | 结果 | 来源页面 |
| :--- | :--- | :--- |
| 文档全量索引 | 列 App、CLI、IDE、SDK、Learn 等条目，无 language 或 locale 页 | `llms.txt` |
| Settings 分类 | 只列 Global、Project、Standalone conversations、Miscellaneous 四类，无语言项 | `/docs/settings` |
| CLI 配置键全表 | 逐键列出 `agentMode`、`colorScheme`、`verbosity` 等，无 locale 键 | `/docs/cli/reference` |
| FAQ 语言条目 | 唯一相关问答是支持哪些编程语言，与界面语言无关 | `/docs/faq` |

官方处处以提示语言驱动行为，例如用自然语言描述任务、Voice mode 中英口述。这些都属于内容层语言，不含界面层切换。

**2026-11-28 官方表态。** 负责人 Varun Mohan 在回应亚洲开发者催更时表示正在为非英语使用者改进产品，未公布时间表与支持语种。该信息来自小红书社区搬运与对账，属二手来源，等级标记为社区核验。

### 2.2 本机安装结构实证

盘点对象为 `%LOCALAPPDATA%\Programs\antigravity\`，全程只读，未启动新服务，未改写文件。

| 路径 | 体量或取值 | 性质判定 |
| :--- | :--- | :--- |
| `version` | `44.9.1` | 打包器写入的运行时标记，非应用版本 |
| `resources\app.asar` | 6,729,546 字节，1,167 个条目 | Electron 主进程与预加载脚本，未加密 |
| asar 内 `package.json` | 版本 `2.36.0`，入口 `dist/main.js` | 应用版本，与语言服务器日志一致 |
| `resources\app.asar\dist\` | 176 个文件，2,636,816 字节 | TypeScript 编译产物，CommonJS 明文 |
| `resources\bin\language_server.exe` | 214,456,320 字节 | Go 单文件二进制，Hub 界面宿主 |
| `locales\` | 55 个 `.pak`，`zh-CN.pak` 为 592,069 字节 | Chromium 资源包，非应用文案 |
| `resources\app-update.yml` | `provider: generic` | 自动更新整体替换 `resources` |

应用依赖只列 7 项，`dist/` 之外没有前端资源目录。这说明 Hub 界面不在 asar 内。

### 2.3 界面住在 214 MB 二进制里

语言服务器日志给出四条直接证据：`Serving UI bundle from embedded assets`，出处为 `server.go:2358`；HTTPS 端口 50071；HTTP 端口 50072；`Using bundled agy-node`。

二进制符号 `agy_hub_web_bundle.GetFS` 指向 Go 的 `embed.FS`。全盘搜索 `sourceMappingURL`、`import(`、`type="module"` 三组特征均命中 0。

这说明前端产物以压缩形式内嵌，磁盘上不存在可直接按文本改写的副本。

Electron 侧只剩窗口、菜单、托盘、权限与本地代理四类职责。启动参数清单 `baseLsArgs` 里没有任何语言或地区参数，`languageServer.js` 也没有向子进程注入 locale 环境变量。

### 2.4 `zh-CN.pak` 的覆盖边界

55 个 pak 均为版本 5 资源包，内容为 Chromium 与 Chrome 自带界面。抽样计数如下。

| 资源包 | 命中示例 | 命中次数 |
| :--- | :--- | ---: |
| `zh-CN.pak` | 书签 | 171 |
| `zh-CN.pak` | 下载内容 | 42 |
| `zh-CN.pak` | 撤销 | 11 |
| `en-US.pak` | Undo | 10 |
| `en-US.pak` | Toggle Developer Tools | 0 |

pak 只覆盖文本框右键菜单、PDF 查看器、拼写检查与部分系统对话框。应用未传 `--lang`，`dist/` 全库没有任何 locale 调用，因此补一份 pak 对产品界面无效。

### 2.5 直接改 `app.asar` 的双重代价

**覆盖面。** asar 里可改的文案经统计为 907 条、22,849 字符，来自 80 个 JS 文件的引号字面量。真正落到界面的部分只有菜单与托盘约 32 条、四个本地页面、若干原生消息框。Hub 主界面、左栏、设置页三者全部不可达。

**完整性。** 替换 `app.asar` 会让 Google 签名失效。macOS 上即使版本完全匹配，也可能提示应用已损坏。Windows 上 `electron-updater` 会在退出时静默覆盖 `resources`，重开必然回到英文。

**定位键。** 菜单补丁按 `'File'`、`'View'`、`'Help'` 三个英文标签查找子菜单。官方改名即静默失效，且没有任何报错。

三条合起来，改包派的性价比在本机架构下极低。这也是本方案把 L3 列为默认拒绝的技术依据。

## 三、社区汉化生态全景调研

### 3.1 全球语言包现状

IDE 侧存在一条官方正路。`open-vsx.org` 的 `ms-ceintl` 简体语言包实测返回 HTTP 200，版本 1.131.0，声明 `engines.vscode` 为 `^1.131.0`，发布时间 2026-07-28，下载量 4,025,498。

语言包走 VS Code 的 NLS 机制，只认 VS Code 自己的词条。Antigravity 的 Agent 面板、模型管理、欢迎页、会话标题由 Google 自行开发，不在词条表内。多篇实操文的一致描述是文件菜单变中文，右侧 Agent 面板仍是英文。

### 3.2 GitHub 15 个高星仓库实拉分流

观测时间 2026-11-29 00:18，经代理逐仓拉取 `README.md` 核验原理与边界。星数为检索时点快照。

| 仓库 | 星数 | 路线 | 核心边界 |
| :--- | ---: | :--- | :--- |
| [antigravity-cn-community/Antigravity-Chinese-Localization](https://github.com/antigravity-cn-community/Antigravity-Chinese-Localization) | 3,663 | ASAR 整包替换 | 5,282 词条，适配 2.36.0，破签名 |
| [qqxpee/antigravity2-cn](https://github.com/qqxpee/antigravity2-cn) | 2,980 | ASAR 重打包 | 纯 Node 零依赖，带防覆盖自检 |
| [INK-Q/agy-fast](https://github.com/INK-Q/agy-fast) | 2,355 | 原生插件 | 零改包零 CDP，MCP 加 Hook 加 Rules |
| [WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools) | 2,312 | CDP 注入 | 不改包，附上下文圆环与会话分支 |
| [elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer) | 1,826 | ASAR 与 watch 双模 | 上下文看板，macOS 可免改盘 |
| [Anarcadia/chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) | 963 | CDP 加 Skill | 2,371 词条，多套皮肤，只读统计 |
| [yuexps/Antigravity-Hans](https://github.com/yuexps/Antigravity-Hans) | 819 | Go 单文件 CDP | 覆盖 App 与 IDE，零运行时依赖 |
| [nkjDSLcvanv/antigravity-codex-theme](https://github.com/nkjDSLcvanv/antigravity-codex-theme) | 704 | CDP 注入 | 2,100 余词条，含 Swarm 与右键菜单 |
| [MIMICTE/Antigravity-zh-CN](https://github.com/MIMICTE/Antigravity-zh-CN) | 686 | 桌面补丁 | Release 停 v2.21.1，跨 15 个小版本 |
| [yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese) | 319 | ASAR 加扩展加插件 | 覆盖面最宽，CLI 明确不改 |
| [QingniaoDawn/Antigravity-YiJianHanHua](https://github.com/QingniaoDawn/Antigravity-YiJianHanHua) | 284 | ASAR 等长替换 | 21,030 翻译单元，含原生右键菜单 |
| [yunjuanyunshu114-byte/antigravity-zh-plugin](https://github.com/yunjuanyunshu114-byte/antigravity-zh-plugin) | 185 | ASAR 追加注入 | 7,614 词条，失败自动回滚 |
| [guuguo/antigravity-zh-launcher](https://github.com/guuguo/antigravity-zh-launcher) | 154 | CDP 双图标启动器 | 9 国语言，原版与中文版并存 |
| [biTQ-m/awesome-antigravity-plugins](https://github.com/biTQ-m/awesome-antigravity-plugins) | 90 | 生态索引 | 收录 170 余原生插件与结构规范 |
| [air-rem/antigravity-guide](https://github.com/air-rem/antigravity-guide) | 67 | 中文排障文档 | 扫码、地区限制、TUN 与额度机制 |

15 个仓库中 13 个在 2026-11 仍有提交。`MIMICTE` 停在 2026-10（v2.21.1），`air-rem` 停在 2026-07。

表中链接为公开仓库地址，可直接打开核验。

### 3.3 两派优缺点对比

| 维度 | 补丁派 | 无损覆盖派 |
| :--- | :--- | :--- |
| 代表项目 | cn-community、qqxpee、MIMICTE | agy-powertools、chuanban、Hans、launcher |
| 星数量级 | 686 到 3,663 | 154 到 2,312 |
| 覆盖范围 | 菜单、托盘、原生弹窗、部分面板 | 渲染层可见文本，含 Hub 左栏 |
| 官方更新后 | 被静默覆盖，须重打补丁 | 无需处理 |
| 签名影响 | macOS 破签名，重签后更新被拦 | 无 |
| 回滚成本 | 需还原 asar 并核对哈希 | 关闭进程即还原 |
| 主要风险 | 版本错配白屏、备份污染 | 常驻进程、本地调试端口暴露 |

补丁派的优势是一次打包即可全量覆盖，视觉最完整。代价是把每次官方更新都变成一次维护事件。无损覆盖派的优势是可逆，代价是需要一个常驻进程与一个调试端口。

### 3.4 三平台抽样与用户共识

采集通道为本机 Edge CDP，关键词为 Google Antigravity 与 Antigravity 汉化。共取 85 条列表样本，其中 B 站 30 条、小红书 30 条、抖音 25 条。另取 B 站 10 条公开统计接口与 4 条热评、小红书 3 条图文详情做对账。

| BVID | 播放 | 收藏 | 收藏率 | 评论 | 主题 |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `BV1mR17ztE8z` | 28,156 | 3,722 | 13.22% | 149 | 装完必做六步与汉化 |
| `BV1nXyUzTEkh` | 19,057 | 1,322 | 6.94% | 136 | 隐藏技巧与必装插件 |
| `BV1xi1tzHETj` | 556 | 26 | 4.68% | 0 | 汉化与指挥 Codex |
| `BV1bJy6zoEk3` | 31,620 | 1,363 | 4.31% | 216 | 零基础上手 |
| `BV12ty6zHEvr` | 6,909 | 250 | 3.62% | 157 | 监控、汉化与迁移 |
| `BV1yXnF6bErx` | 171,708 | 6,007 | 3.50% | 1,325 | 登录与环境排障 |
| `BV1Uuypz6EKE` | 56,471 | 1,632 | 2.89% | 521 | 无资格与扫码排查 |
| `BV1fsyrzGEtC` | 97,161 | 2,662 | 2.74% | 858 | 双模型接力与工作流 |

四条跨平台共识。

- **Thinking 不要强制中文**：高赞反馈指出，强制思考链用中文会显著拉低复杂编码质量。
- **防封号与防破签名**：改包会破签名，跨区账号可能被判免费版并限制额度。
- **自动更新会覆盖汉化**：社区因此转向 CDP 注入与原生插件两条路径。
- **需要工具链配合**：单装语言包只改菜单，用户普遍追加代理、监控与规则层。

### 3.5 两个容易被忽略的失效模式

**版本锁死。** 旧版汉化包套到新客户端，表现为白屏或还原失败。选型时应先看 Release tag 与客户端版本号是否对齐，再看星数。

**分身仓库。** 检索中出现大量描述高度相似、命名风格一致的镜像仓。第三方实测文提示下载包是否被改动无从判断，这属于供应链风险，本次未做二进制比对。

## 四、四层分级汉化方案与选型决策

### 4.1 分层定义

| 层级 | 手段 | 覆盖 | 风险 | 可逆性 | 默认 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L0 | 中文规则、技能、术语表 | 内容层 | 无 | 无需回滚 | 启用 |
| L1 | IDE 语言包与 `argv.json` | VS Code 工作台 | 低 | 改回一个键 | 可选 |
| L2 | CDP 运行时 DOM 覆盖 | 桌面端界面文案 | 中 | 关闭进程即还原 | 可选 |
| L3 | 修改 `app.asar` | 菜单与少量弹窗 | 高 | 需备份还原 | 拒绝 |

### 4.2 选型理由

L0 解决的是模型说中文与术语统一，成本为零，收益最高。L1 解决 IDE 工作台，走微软官方通道，不动安装目录。L2 是唯一能覆盖桌面端主界面的手段，代价是一个常驻注入进程。L3 在本机架构下只能碰到 32 条菜单与四个本地页面，却要付出破签名与每次更新重放的成本。

四层的组合关系是叠加而非替代。日常使用只需要 L0，IDE 用户加 L1，桌面端强需求再加 L2。

L1 只对 Antigravity IDE 与 VS Code 扩展生效。本机未安装 IDE，日常环境里常驻的只有 L0。

### 4.3 决策路径

| 用户诉求 | 应做 |
| :--- | :--- |
| 让 AI 用中文回答 | 只做 L0，无需安装任何东西 |
| IDE 界面变中文 | 做 L1，装语言包并写 `locale` 键 |
| 桌面端按钮与设置变中文 | 做 L2，用 `zh_overlay.mjs` |
| 彻底改安装包 | 拒绝，说明签名与更新后果 |

## 五、本套件实现与覆盖边界

### 5.1 四层分工与组件

| 层级 | 载体 | 作用范围 | 说明 |
| :--- | :--- | :--- | :--- |
| L0 内容层 | `rules/AGENTS.md` + `skills/` | 回复语言、指南与术语 | 只约束输出，不强制中文 Thinking |
| L1 语言包 | OpenVSX 简体中文包 + `argv.json` | Antigravity IDE / VS Code 扩展 | 覆盖工作台原生菜单，不改 Agent 面板 |
| L2 运行时覆盖 | `bin/zh_overlay.mjs` + `bin/glossary.zh.json` | Antigravity 2.36.0 桌面端 Hub | 零 npm 依赖 CDP 注入，支持一键 `--restore` |
| L3 客户端改包 | 默认拒绝 | `app.asar` 与签名 | 仅提供只读自检清单，避免更新失效与破签 |

### 5.2 L2 覆盖引擎能力（v2.1.0）

- **词典规模**：3,415 条中英映射与 45 项保留英文术语，覆盖 13 类界面域与插件市场官方及合作方简介。
- **双阈值保护**：未收录长句按 240 字符与 45 词上限跳过；已收录的插件市场长简介放行至 500 字符。
- **动态模式适配**：覆盖 `5h limit`、`Resets in ...`、设置页刷新说明与 `% left`（输出 `65% 剩余`）。
- **物理隔离与可逆**：41 条文本与 31 条属性选择器保护编辑器、终端与会话标题，`--restore` 即时复原。

### 5.3 词典维护与版本升级

新增官方界面文案时，先在实机确认其为独立叶子文本节点且不在代码或输入区内。

验证安全后将词条追加至 `bin/glossary.zh.json`，运行 `node bin/zh_overlay.mjs --dry-run` 确认 29 条用例全过即可。

## 六、结论与信源清单

1. **安全优先**：日常使用推荐 L0，确需中文界面再用 L2 CDP 覆盖，避免 L3 改包破坏签名。
2. **已验证边界**：`zh_overlay.mjs` 与 `sync_plugin.py` 已在本地 `2.36.0` 与无头 Edge E2E 全项通过。
3. **未实测项**：Antigravity CLI 与独立 IDE 因本机未安装，仅依据官方文档与 OpenVSX 接口核验。
4. **快照时点**：15 个 GitHub 仓库星数、OpenVSX 下载量（`4,025,498`）及三平台数据均为 `2026-11-29` 快照。
