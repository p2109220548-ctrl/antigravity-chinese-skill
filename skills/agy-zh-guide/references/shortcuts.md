# 快捷键对照表

macOS 一列用 Cmd 与 Option。Windows 与 Linux 一列把 Cmd 换成 Ctrl、把 Option 换成 Alt，其余不变。

官方形态是按键相加，写作 `Cmd+K`。中文说明里统一写成"Cmd 加 K"，避免读者把加号当成连字符。

## 一、检索与导航

| 动作 | macOS | Windows 与 Linux | 说明 |
| :--- | :--- | :--- | :--- |
| 会话检索 | Cmd 加 K | Ctrl 加 K | 按标题、项目、文件夹与全文检索 |
| 文件检索 | Cmd 加 P | Ctrl 加 P | 匹配文件名与路径，不匹配内容 |
| 命令面板 | Cmd 加 Shift 加 P | Ctrl 加 Shift 加 P | 搜索并执行当前视图命令 |
| 项目切换 | Cmd 加 Shift 加 K | Ctrl 加 Shift 加 K | 可选"项目之外" |
| 查找 | Cmd 加 F | Ctrl 加 F | 会话、文件、产物、差异内查找 |
| 打开设置 | Cmd 加 , | Ctrl 加 , | 直接进 Settings |

命令面板有四个分类，空搜索框输入 `>` 可直接切到 Commands。

默认的"打开键盘快捷键"绑定为 Option 加 Cmd 加斜杠（Windows 与 Linux 为 Alt 加 Ctrl 加斜杠）。

## 二、会话与输入

| 动作 | macOS | Windows 与 Linux | 说明 |
| :--- | :--- | :--- | :--- |
| 新会话 | Cmd 加 N | Ctrl 加 N | 同项目内新建 |
| 聚焦输入框 | Cmd 加 L | Ctrl 加 L | 光标跳到消息框 |
| 上一条会话 | Option 加上箭头 | Alt 加上箭头 | 按侧栏顺序 |
| 下一条会话 | Option 加下箭头 | Alt 加下箭头 | 按侧栏顺序 |
| 引用选中文本 | Cmd 加 I | Ctrl 加 I | 生成引用胶囊 |
| 语音听写 | Ctrl 加 M | Ctrl 加 M | 消息框麦克风 |

## 三、面板与标签

| 动作 | macOS | Windows 与 Linux | 说明 |
| :--- | :--- | :--- | :--- |
| 开关概览 | Cmd 加 Option 加 O | Ctrl 加 Alt 加 O | 会话右上角面板 |
| 开关侧栏 | Cmd 加 Shift 加 B | Ctrl 加 Shift 加 B | 右侧标签容器 |
| 新建标签 | Cmd 加 T | Ctrl 加 T | 侧边面板内 |
| 关闭标签 | Cmd 加 W | Ctrl 加 W | 关闭当前标签 |
| 恢复标签 | Cmd 加 Shift 加 T | Ctrl 加 Shift 加 T | 回到原位置与滚动点 |
| 最大化面板 | Cmd 加 Shift 加 M | Ctrl 加 Shift 加 M | 覆盖式展开 |
| 切到下一个标签 | Ctrl 加 Tab | Ctrl 加 Tab | 跨平台一致 |
| 切到上一个标签 | Ctrl 加 Shift 加 Tab | Ctrl 加 Shift 加 Tab | 跨平台一致 |

## 四、分屏

| 动作 | macOS | Windows 与 Linux |
| :--- | :--- | :--- |
| 向右分屏 | Cmd 加 D | Ctrl 加 D |
| 向下分屏 | Cmd 加 Shift 加 D | Ctrl 加 Shift 加 D |

分屏后每个窗格有独立的概览开关与独立上下文。

## 五、语音模式

仅语音模式生效，普通输入状态下按了没反应。

| 动作 | macOS | Windows 与 Linux |
| :--- | :--- | :--- |
| 静音麦克风 | Option 加 M | Alt 加 M |
| 静音代理播报 | Shift 加 Option 加 M | Alt 加 Shift 加 M |

## 六、CLI 键位

`agy` 在终端里跑，键位与桌面端不同，不要混用。

| 动作 | 键 |
| :--- | :--- |
| 循环执行模式 | Shift 加 Tab |
| 打开产物审阅 | Ctrl 加 R |
| 打开蜂群看板 | Alt 加 S |
| 粘贴剪贴板媒体 | Ctrl 加 V |
| 中断当前轮 | Esc |
| 退出 TUI | Ctrl 加 D |

自定义键位写在 `~/.gemini/antigravity-cli/keybindings.json`，动作为键，值为键序列数组。空数组即禁用该动作，删除文件恢复默认。

## 七、IDE 与编辑器

Antigravity IDE 与 VS Code 扩展共用一套编辑器级绑定。

| 动作 | macOS | Windows 与 Linux | 说明 |
| :--- | :--- | :--- | :--- |
| 开关聊天 | Cmd 加 L | Ctrl 加 L | 选中代码时会加入提示 |
| 新会话 | Cmd 加 Shift 加 L | Ctrl 加 Shift 加 L | 编辑器内新建 |
| 接受聚焦改动 | Option 加 Enter | Alt 加 Enter | 内联差异 |
| 拒绝聚焦改动 | Option 加 Shift 加 Enter | Alt 加 Shift 加 Enter | 内联差异 |
| 中断生成 | Esc | Esc | 通用 |

Antigravity IDE 另有 Supercomplete 与 Tab-to-Jump 两个编辑器能力。

- Supercomplete 的文件级建议用 Tab 接受、Esc 忽略。
- Tab-to-Jump 在预测的下一个编辑点显示提示，按 Tab 跳过去。
- 相关设置项为 Suggestions in Editor、Tab Speed、Tab to Jump。

## 八、冲突与排查

| 现象 | 原因 | 处理 |
| :--- | :--- | :--- |
| Cmd 加 K 没反应 | 焦点在编辑器内，键被编辑器吃掉 | 先点会话区再按 |
| 分屏键无效 | 当前窗格已最大化 | 先按最大化键退出 |
| 恢复标签回到错误位置 | 原文件已被删除或改名 | 属预期，恢复只保位置不保内容 |
| 语音静音键无效 | 不在语音模式 | 先 `Start Voice mode` |
| 终端里 Shift 加 Tab 无变化 | 当前会话运行中 | 等本轮结束再切模式 |

## 九、记法建议

初学者只需记住四组。

1. 三检索：会话 Cmd 加 K、文件 Cmd 加 P、命令 Cmd 加 Shift 加 P。
2. 两面板：概览 Cmd 加 Option 加 O、侧栏 Cmd 加 Shift 加 B。
3. 两分屏：Cmd 加 D 与 Cmd 加 Shift 加 D。
4. 一设置：Cmd 加逗号。

其余键位按需在 `Shortcuts` 页查，它是唯一权威来源。
