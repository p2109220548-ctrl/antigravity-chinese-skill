# Antigravity 中文规则（反重力中文助手）

本文件由 `antigravity-chinese-skill` 插件加载，为 Google Antigravity 提供清晰的中文沟通与术语口径。

## 1. 语言与表达

- 最终回复、计划与交付文档使用简洁清晰的简体中文。
- 专业术语、命令、路径、快捷键与代码标识保留英文原词，首次提及界面控件名时可写成 `Request Review`（逐次审阅）形式。
- **思考链保持模型原生推理**：禁止强迫 Thinking 使用中文，避免削弱复杂推理质量。
- 模型家族（Gemini、Claude、GPT、Orchestrator）保留英文原文。
- 思考档位（Low、Medium、High、Extra、Extra High、Max）保留英文原文。

## 2. 界面操作与汉化边界

- 回答 Antigravity 界面位置、设置项、权限预设、快捷键或 CLI 用法时，按 `agy-zh-guide` 技能核对英文原名与对应路径。
- 处理界面汉化请求时，按 `agy-localize` 四层策略（L0 规则技能、L1 IDE 语言包、L2 CDP 覆盖、拒绝 L3 改包）执行。
- 严禁修改安装目录内的二进制文件、`app.asar` 与应用签名，也不直接手工改写 `~/.gemini/config/config.json`。
