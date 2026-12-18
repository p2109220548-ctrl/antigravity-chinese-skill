---
name: antigravity-chinese-skill
description: >-
  Google Antigravity 中文工作台与非侵入汉化套件。当用户需要打开中文工作台、排查脑区会话轨迹与上下文 Token 占用、
  检查工作区健康度、切换 Antigravity 桌面或 IDE 为简体中文、安全还原英文或部署 --watch 防掉与 --harvest 采词时使用。
---

# 反重力中文工作台（antigravity-chinese-skill）

当前版本 `v0.6.0`。本套件提供零依赖 Node.js MCP 双语工作台、零改包桌面端汉化覆盖、中文规则速查以及配套自检工具。

## 组件清单

| 模块 | 路径 | 作用 |
| :--- | :--- | :--- |
| 工作台配置与服务端 | `mcp_config.json`、`bin/workbench_mcp.mjs` | 零依赖 Node 22+ stdio MCP，暴露工作台、健康检查与 App 内置体检工具 |
| 双语工作台界面 | `bin/workbench.html` | 5 页签 MCP App 界面（总览、轨迹、上下文、词典、生态），支持中英切换 |
| 中文常驻规则 | `rules/AGENTS.md` | 约束最终输出与交付文档使用简体中文，保留模型原生思考链 |
| 全局操作指南技能 | `skills/agy-zh-guide/SKILL.md` | 解释桌面端布局、设置项、权限预设、斜杠命令、CLI 与快捷键 |
| 四层汉化决策技能 | `skills/agy-localize/SKILL.md` | 按 L0 规则、L1 语言包、L2 CDP 覆盖、L3 拒绝改包处理请求 |
| 覆盖与守护引擎 | `bin/zh_overlay.mjs` | 零依赖 CDP 注入，支持 `--launch`、`--attach`、`--watch`、`--harvest` 与 `--restore` |
| 中文界面词典 | `bin/glossary.zh.json` | 4,028 条实机与官方更新词条、55 项保留术语，适配 Antigravity 2.42.0 |
| 安装同步脚本 | `bin/sync_plugin.py` | 同步到 `~/.gemini/config/plugins/antigravity-chinese-skill` 并逐文件校验 SHA-256 |
| 离线自检器 | `bin/validate_plugin.py` | 纯标准库校验清单、钩子、MCP、技能、代理与规则，支持 `--strict` 与 `--json` |
| 只读评审代理 | `agents/report-auditor.md` | 交付前独立评审，只读不写，输出等级、阻塞项与核验清单 |
| 持续集成 | `.github/workflows/ci.yml` | Linux 与 Windows 双平台跑语法、4 步 MCP 冒烟、离线自检与敏感扫描 |

## 安装为 Antigravity 插件

```bash
python3 bin/sync_plugin.py --dry-run
python3 bin/sync_plugin.py
python3 bin/sync_plugin.py --verify-only
```

Windows 把 `python3` 换成 `python`。安装后在 Customizations 页面启用 `antigravity-chinese-skill`（反重力中文工作台 · ZH Workbench）。

## MCP 工作台工具

| 工具名称 | 调用权限 | 作用 |
| :--- | :--- | :--- |
| `zh_workbench` | 用户与模型 | 打开中英双语 5 页签工作台，支持按 `view`、`locale` 与 `trace_id` 定位 |
| `zh_workspace_health` | 用户与模型 | 只读检查工作区 Markdown 断链、疑似密钥、`plugin.json`、`hooks.json` 与技能目录 |
| `wb_refresh` | 仅看板 App | 重新扫描脑区会话、工作区、词典与守护端口并刷新快照 |
| `wb_action` | 仅看板 App | 执行 `refresh`、`probe_overlay`、`inspect_trace`、`context_audit` 与 `health_check` |
| `wb_context_audit` | 仅看板 App | 扫描工作区、插件与内建技能描述字符与 Token 占用及 MCP 清单 |

## 启动桌面端 L2 实时汉化

1. 先做离线自检：`node bin/zh_overlay.mjs --dry-run`。
2. 退出桌面端并开启守护：`node bin/zh_overlay.mjs --launch --watch --port 9333`。
3. 调试端口已开时附着：`node bin/zh_overlay.mjs --attach --port 9333`。
4. 只读采词：`node bin/zh_overlay.mjs --harvest --port 9333 --out harvest.json`。
5. 不重启恢复英文：`node bin/zh_overlay.mjs --restore --port 9333`。

## 交付前自检

```bash
node bin/zh_overlay.mjs --dry-run
python3 bin/validate_plugin.py . --strict --json
```

第一条覆盖词典、44 条隔离用例与 21 条采词过滤用例，第二条按官方 Schema 校验整包与 MCP 配置。

需要第三方复核时，把终稿路径、用户原始诉求与实测证据交给 `agents/report-auditor.md`。

## 安全红线

1. 绝不修改安装目录内的 `app.asar` 或二进制文件，不破坏应用签名。
2. 绝不直接改写 `~/.gemini/config/config.json`，插件启停交由 Customizations 页面管理。
3. 绝不强制模型思考链使用中文，避免影响复杂推理质量。
4. 绝不结束正在运行的 Antigravity 进程；检测不到调试端口时只给重启指引。
5. 输入框、代码编辑器、终端、正文、思考块、会话标题与项目名严格隔离不翻译。
6. `--harvest` 与 `workbench_mcp.mjs` 全程只读，不修改用户文件或残留全局变量。
