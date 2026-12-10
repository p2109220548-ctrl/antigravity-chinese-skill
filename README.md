<div align="center">

# Antigravity Chinese Skill · 反重力中文助手

**为 Google Antigravity 提供零改包中文界面覆盖、中文交互规则与全功能速查 Skill 套件**

零 npm 依赖 · 不碰 `app.asar` · 不破签名 · 官方更新自动存活 · 支持一键还原英文

*Developed by 鼠鼠shushuu · MIT License*

</div>

---

## 解决什么问题

截至 Antigravity Desktop `2.39.0`，官方仍未内置界面语言切换选项。许多改包方案会替换安装目录下的 `app.asar`，导致每次官方静默更新后汉化失效，在 macOS 上还会破坏签名校验。

`antigravity-chinese-skill` 采用 **L0 规则技能 + L1 语言包指引 + L2 CDP 运行时覆盖** 的非侵入方案：完全不修改安装包，只通过本地调试端口在渲染层替换界面标签，关闭窗口或执行 `--restore` 即可恢复原貌。

---

## 核心特性

| 特性 | 说明 |
| :--- | :--- |
| **零侵入与零依赖** | 不修改 `app.asar` 与二进制，仅依赖 Node.js 22+ 原生 `fetch` 与 `WebSocket`，无需 `npm install` |
| **完整词典与动态解析** | 内置 `3,983` 条实机与市场词典，适配 `2.39.0` 面板、倒计时、`Worked for`、`Show N More` 等动态模板 |
| **防掉守护与三重隔离** | `--watch` 自动检测新窗口补注；43 条文本与 33 条属性选择器保护编辑器、输入区与会话标题 |
| **原生思维链不受损** | `rules/AGENTS.md` 只要求最终回复、计划与交付文档使用简体中文，保持模型原生思考推理 |
| **开箱即用双技能** | 内含 `agy-zh-guide`（界面、设置、权限、CLI、快捷键速查）与 `agy-localize`（四层汉化决策与排障） |

---

## 四层汉化方案对照

| 层级 | 实现方式 | 适用对象 | 是否改安装包 | 回滚成本 |
| :---: | :--- | :--- | :---: | :--- |
| **L0** | 插件规则、中文技能与术语表 | 对话输出与操作指引 | 否 | 页面内关闭开关 |
| **L1** | OpenVSX 简体中文语言包加 `locale` 设置 | Antigravity IDE / VS Code 扩展 | 否 | 删除 `locale` 键 |
| **L2** | `zh_overlay.mjs` 本地 CDP DOM 覆盖 | Antigravity 桌面端界面 | 否 | `--restore` 或重启 |
| **L3** | 修改 `app.asar` 静态补丁（本套件默认拒绝） | 安装包文件 | 是 | 需覆盖重装 |

---

## 快速开始

### 环境要求

- **Node.js 22+**：运行 `bin/zh_overlay.mjs`（内置 `fetch` 与 `WebSocket`）。
- **Python 3.10+**：可选，运行 `bin/sync_plugin.py` 自动安装与哈希校验。
- **Google Antigravity**：桌面端已实机验证 `2.39.0`（历史已验证 `2.36.0`）。

### 第一步：安装为 Antigravity 插件或 Skill

你可以克隆仓库后运行同步脚本，将插件安装到全局配置目录 `~/.gemini/config/plugins/antigravity-chinese-skill`：

```bash
git clone https://github.com/p2109220548-ctrl/antigravity-chinese-skill.git
cd antigravity-chinese-skill
python bin/sync_plugin.py --dry-run
python bin/sync_plugin.py
```

也可以把本仓库整体放入项目 `.agents/skills/antigravity-chinese-skill/`，或单独复制 `skills/agy-zh-guide` 与 `skills/agy-localize` 到 `~/.gemini/config/skills/`。

安装完成后，在 Antigravity 的 **Customizations** 页面 **Installed** 页签启用 **反重力中文助手**（或访问链接 `customization://antigravity-chinese-skill`）。

### 第二步：开启 L2 桌面端中文界面

1. **先做离线自检**（不出网、不连接浏览器）：

   ```bash
   node bin/zh_overlay.mjs --dry-run
   ```

2. **完全退出 Antigravity**（确认系统托盘图标也已退出），启动并开启 `--watch` 防掉守护：

   ```bash
   node bin/zh_overlay.mjs --launch --watch --port 9333
   ```

   如果 Antigravity 已经带 `--remote-debugging-port=9333` 启动，可直接附着或守护：

   ```bash
   node bin/zh_overlay.mjs --attach --port 9333
   node bin/zh_overlay.mjs --watch --port 9333
   ```

3. **检查状态或一键还原英文**：

   ```bash
   node bin/zh_overlay.mjs --status --port 9333
   node bin/zh_overlay.mjs --restore --port 9333
   ```

---

## 仓库目录结构

```text
antigravity-chinese-skill/
├── README.md                              项目说明与快速上手
├── SKILL.md                               AI Agent 根目录 Skill 入口
├── LICENSE                                MIT 开源协议
├── plugin.json                            Antigravity 插件清单
├── assets/
│   └── logo.svg                           矢量徽标
├── rules/
│   └── AGENTS.md                          中文回复与术语规范
├── bin/
│   ├── zh_overlay.mjs                     零依赖 CDP 覆盖与守护引擎（v2.2.0）
│   ├── glossary.zh.json                   3,983 条中文词典与 51 项保留词表
│   └── sync_plugin.py                     插件安装与 SHA-256 校验脚本
├── skills/
│   ├── agy-zh-guide/                      中文操作指南技能与 5 份参考文档
│   └── agy-localize/                      四层汉化与回滚技能与 3 份参考文档
└── docs/
    ├── Antigravity_完全使用操作指南.md       桌面端/IDE/CLI/MCP 完整中文手册
    └── Antigravity_汉化调研与架构分析.md     客户端架构解剖与社区方案对比
```

---

## 已知边界与注意事项

- **调试端口启动**：无调试端口运行时，`--launch` 仅给重启指引，不强杀进程。
- **后台防掉重注**：`--watch` 每 2 秒轮询窗口状态，仅在目标未注入时自动补注。
- **刻意保留英文**：模型名、快捷键与思考档位（含 `Extra High`）保持原文。
- **三重内容隔离**：会话标题、项目名、正文、编辑器、终端与输入框均被隔离。
- **规则生效时机**：启用插件即时加载技能；`rules/AGENTS.md` 于下一新会话生效。

---

## 扩展文档

- [操作指南](docs/Antigravity_完全使用操作指南.md)：界面、权限、@ 引用、工作区、Swarm 与 MCP 手册。
- [调研与架构分析](docs/Antigravity_汉化调研与架构分析.md)：Electron 薄壳架构解剖与社区方案对比。

---

## 开源许可

本项目采用 [MIT License](LICENSE) 开源。
