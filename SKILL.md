---
name: antigravity-chinese-skill
description: >-
  Google Antigravity 中文插件与非侵入汉化 Skill 套件。当用户想把 Antigravity 桌面端或 IDE 界面切换为简体中文、
  询问英文界面设置项与快捷键位置、需要安全还原英文或升级客户端，或希望部署零改包 CDP 实时汉化与 --watch 防掉守护
  （3,983 条词典、43 条隔离选择器、动态配额与 2.39.0 界面适配）时使用。
---

# Antigravity 中文助手（antigravity-chinese-skill）

本 Skill 套件为 Google Antigravity 提供零侵入中文界面覆盖、中文交互规则与桌面端/IDE/CLI 操作速查。

## 能力组成

| 模块 | 路径 | 作用 |
| :--- | :--- | :--- |
| 全局操作指南技能 | `skills/agy-zh-guide/SKILL.md` | 解释桌面端布局、设置项、权限预设、斜杠命令、CLI 与快捷键 |
| 四层汉化决策技能 | `skills/agy-localize/SKILL.md` | 按 L0（规则技能）/ L1（IDE 语言包）/ L2（CDP 覆盖）/ L3（拒绝改包）处理汉化请求 |
| 常驻中文规则 | `rules/AGENTS.md` | 约束最终输出与交付文档使用简体中文，保持模型原生思考链 |
| L2 运行时覆盖引擎 | `bin/zh_overlay.mjs` | 零 npm 依赖 Node.js CDP 注入脚本（v2.2.0），支持 `--launch`、`--attach`、`--watch`、`--status`、`--restore`、`--dry-run` |
| 中文界面词典 | `bin/glossary.zh.json` | 3,983 条实机与插件市场词典、51 项保留英文术语（适配 Antigravity 2.39.0） |
| 插件安装同步脚本 | `bin/sync_plugin.py` | 同步到 `~/.gemini/config/plugins/antigravity-chinese-skill` 并逐文件校验 SHA-256 |

## 安装为 Antigravity 插件

```bash
python bin/sync_plugin.py --dry-run
python bin/sync_plugin.py
python bin/sync_plugin.py --verify-only
```

安装后在 Antigravity 的 Customizations 页面启用 `antigravity-chinese-skill`（或访问 `customization://antigravity-chinese-skill`）。

## 启动桌面端 L2 实时汉化

1. 先执行词典与隔离逻辑离线自检：
   ```bash
   node bin/zh_overlay.mjs --dry-run
   ```
2. 完全退出 Antigravity（含系统托盘），执行启动并持续防掉守护：
   ```bash
   node bin/zh_overlay.mjs --launch --watch --port 9333
   ```
3. 若客户端已带 `--remote-debugging-port=9333` 运行，直接附着或守护：
   ```bash
   node bin/zh_overlay.mjs --attach --port 9333
   node bin/zh_overlay.mjs --watch --port 9333
   ```
4. 需要不重启恢复英文界面时执行：
   ```bash
   node bin/zh_overlay.mjs --restore --port 9333
   ```

## 安全红线

1. 绝不修改 Antigravity 安装目录内的 `app.asar` 或二进制文件，不破坏应用签名。
2. 绝不直接改写 `~/.gemini/config/config.json`，插件启停交由 Customizations 页面管理。
3. 绝不强制模型思考链（Thinking）使用中文，避免影响复杂推理质量。
4. 绝不结束正在运行的 Antigravity 进程；检测不到调试端口时只给出退出重启指引。
5. 输入框、代码编辑器、终端、Markdown 正文、Thinking 块、会话标题与项目名严格隔离不翻译。
