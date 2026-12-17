#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Antigravity 插件离线自检器（纯标准库，可选 PyYAML）。

用法：
    python validate_plugin.py [plugin_dir] [--strict] [--json]

不依赖 `agy` CLI：直接按官方 Schema 校验 plugin.json、hooks.json、
mcp_config.json、skills/、agents/ 与 rules/，可在无 Antigravity 环境的
CI 中运行。`--strict` 把警告视为失败。

退出码：0 通过；1 存在错误，或严格模式下存在警告。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

PLUGIN_NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

ALLOWED_MANIFEST_KEYS = {
    "$schema",
    "name",
    "displayName",
    "description",
    "version",
    "disabled",
    "logo",
    "suggestedPrompts",
    "skills",
    "author",
    "homepage",
    "repository",
    "license",
    "keywords",
    "extensions",
}

LOGO_SUFFIXES = {".svg", ".png", ".jpg", ".jpeg", ".webp"}

HOOK_EVENTS_FLAT = {"SessionStart", "PreInvocation", "PostInvocation", "Stop"}
HOOK_EVENTS_TOOL = {"PreToolUse", "PostToolUse"}
HOOK_GROUP_KEYS = {"enabled"} | HOOK_EVENTS_FLAT | HOOK_EVENTS_TOOL

AGENT_MODELS = {"inherit", "flash_lite", "flash", "pro"}

WRITE_EXEC_TOOLS = {
    "write_file",
    "edit_file",
    "replace_file_content",
    "multi_replace_file_content",
    "write_to_file",
    "apply_patch",
    "delete_file",
    "create_file",
    "move_file",
    "copy_file",
    "run_command",
    "execute_command",
    "run_terminal_cmd",
    "kill_process",
}

READONLY_HINTS = re.compile(r"只读|read[- ]?only|禁止修改|不得修改|不可修改", re.IGNORECASE)

RULE_TRIGGERS = {"always_on", "model_decision", "glob", "manual"}

SCRIPT_SUFFIXES = ("py", "mjs", "cjs", "js", "ts", "sh", "ps1", "bat", "cmd")
SCRIPT_TOKEN_RE = re.compile(
    r"(?<![\w:/\\-])((?:\.{1,2}/)?[\w.\-]+(?:[/\\][\w.\-]+)*\.(?:%s))(?![\w.])"
    % "|".join(SCRIPT_SUFFIXES)
)

SECRET_PATTERNS = (
    ("Bearer 令牌", re.compile(r"(?i)\bbearer\s+[a-z0-9._\-]{12,}")),
    ("sk 密钥", re.compile(r"\bsk-[A-Za-z0-9_\-]{16,}")),
    ("Google API Key", re.compile(r"\bAIza[0-9A-Za-z\-_]{25,}")),
    ("GitHub 令牌", re.compile(r"\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}")),
    ("AWS Access Key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("PEM 私钥", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
)


class Report:
    """收集校验结果，按严重级别分类。"""

    def __init__(self, root: Path) -> None:
        self.root = root
        self.findings: list[dict] = []

    def add(self, severity: str, check: str, file: str, message: str) -> None:
        self.findings.append(
            {"severity": severity, "check": check, "file": file, "message": message}
        )

    def error(self, check: str, file: str, message: str) -> None:
        self.add("error", check, file, message)

    def warn(self, check: str, file: str, message: str) -> None:
        self.add("warning", check, file, message)

    def count(self, severity: str) -> int:
        return sum(1 for item in self.findings if item["severity"] == severity)


# ---------------------------------------------------------------------------
# JSON / JSONC
# ---------------------------------------------------------------------------


def _strip_trailing_commas(text: str) -> str:
    out: list[str] = []
    index = 0
    length = len(text)
    in_string = False
    while index < length:
        char = text[index]
        if in_string:
            out.append(char)
            if char == "\\" and index + 1 < length:
                out.append(text[index + 1])
                index += 2
                continue
            if char == '"':
                in_string = False
            index += 1
            continue
        if char == '"':
            in_string = True
            out.append(char)
            index += 1
            continue
        if char == ",":
            look = index + 1
            while look < length and text[look].isspace():
                look += 1
            if look < length and text[look] in "}]":
                index += 1
                continue
        out.append(char)
        index += 1
    return "".join(out)


def _strip_json_comments(text: str) -> str:
    out: list[str] = []
    index = 0
    length = len(text)
    in_string = False
    while index < length:
        char = text[index]
        if in_string:
            out.append(char)
            if char == "\\" and index + 1 < length:
                out.append(text[index + 1])
                index += 2
                continue
            if char == '"':
                in_string = False
            index += 1
            continue
        if char == '"':
            in_string = True
            out.append(char)
            index += 1
            continue
        if char == "/" and index + 1 < length and text[index + 1] == "/":
            while index < length and text[index] != "\n":
                index += 1
            continue
        if char == "/" and index + 1 < length and text[index + 1] == "*":
            index += 2
            while index + 1 < length and not (text[index] == "*" and text[index + 1] == "/"):
                index += 1
            index += 2
            continue
        out.append(char)
        index += 1
    return "".join(out)


def load_json(path: Path, rep: Report, check: str, label: str):
    try:
        raw = path.read_text(encoding="utf-8-sig")
    except OSError as exc:
        rep.error(check, label, "读取失败：%s" % exc)
        return None
    cleaned = _strip_trailing_commas(_strip_json_comments(raw))
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError as exc:
        rep.error(
            check,
            label,
            "JSON/JSONC 解析失败：第 %d 行第 %d 列，%s" % (exc.lineno, exc.colno, exc.msg),
        )
        return None


# ---------------------------------------------------------------------------
# YAML frontmatter（无 PyYAML 时用精简解析）
# ---------------------------------------------------------------------------


def split_frontmatter(text: str) -> tuple[str | None, str]:
    text = text.lstrip("\ufeff")
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return None, text
    for index in range(1, len(lines)):
        if lines[index].strip() in ("---", "..."):
            return "\n".join(lines[1:index]), "\n".join(lines[index + 1 :])
    return None, text


def _yaml_scalar(value: str):
    text = value.strip()
    if len(text) >= 2 and text[0] == text[-1] and text[0] in ("'", '"'):
        return text[1:-1]
    if text.startswith("[") and text.endswith("]"):
        inner = text[1:-1].strip()
        if not inner:
            return []
        return [_yaml_scalar(part) for part in inner.split(",")]
    lowered = text.lower()
    if lowered in ("true", "yes", "on"):
        return True
    if lowered in ("false", "no", "off"):
        return False
    if lowered in ("null", "none", "~"):
        return None
    return text


def _parse_flat_yaml(source: str) -> dict:
    result: dict = {}
    lines = source.splitlines()
    index = 0
    while index < len(lines):
        line = lines[index]
        if not line.strip() or line.lstrip().startswith("#"):
            index += 1
            continue
        match = re.match(r"^([A-Za-z0-9_$][\w$.-]*):(.*)$", line)
        if not match:
            index += 1
            continue
        key = match.group(1)
        rest = match.group(2).strip()
        index += 1
        if rest[:1] in (">", "|"):
            folded = rest[0] == ">"
            buffer: list[str] = []
            while index < len(lines) and (not lines[index].strip() or lines[index][:1] in " \t"):
                buffer.append(lines[index].strip())
                index += 1
            while buffer and not buffer[-1]:
                buffer.pop()
            joiner = " " if folded else "\n"
            result[key] = joiner.join(buffer).strip()
            continue
        if not rest:
            items: list = []
            look = index
            while look < len(lines):
                candidate = lines[look]
                if not candidate.strip():
                    look += 1
                    continue
                bullet = re.match(r"^\s*-\s+(.*)$", candidate)
                if bullet:
                    items.append(_yaml_scalar(bullet.group(1)))
                    look += 1
                    continue
                if candidate[:1] in " \t":
                    look += 1
                    continue
                break
            result[key] = items if items else None
            index = look
            continue
        result[key] = _yaml_scalar(rest)
    return result


def parse_frontmatter(source: str) -> dict:
    try:
        import yaml  # type: ignore
    except ImportError:
        yaml = None
    if yaml is not None:
        try:
            data = yaml.safe_load(source)
            if isinstance(data, dict):
                return {str(key): value for key, value in data.items()}
        except Exception:
            pass
    return _parse_flat_yaml(source)


# ---------------------------------------------------------------------------
# 命令内脚本路径与敏感值
# ---------------------------------------------------------------------------


def check_command_paths(command: str, root: Path, rep: Report, check: str, label: str) -> None:
    text = command.replace("${PLUGIN_ROOT}", ".").replace("\\", "/")
    for match in SCRIPT_TOKEN_RE.finditer(text):
        token = match.group(1)
        if token.startswith("./"):
            token = token[2:]
        if re.match(r"^[A-Za-z]:/", token) or token.startswith("/"):
            continue
        if "${" in token:
            continue
        target = (root / token).resolve()
        if not target.is_file():
            rep.error(check, label, "命令引用的脚本不存在：%s" % token)


def iter_strings(node, prefix: str = ""):
    if isinstance(node, dict):
        for key, value in node.items():
            child = "%s.%s" % (prefix, key) if prefix else str(key)
            yield from iter_strings(value, child)
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from iter_strings(value, "%s[%d]" % (prefix, index))
    elif isinstance(node, str):
        yield prefix, node


def scan_secret(value: str, rep: Report, check: str, label: str) -> None:
    if not isinstance(value, str) or "${" in value:
        return
    for name, pattern in SECRET_PATTERNS:
        if pattern.search(value):
            rep.error(check, label, "疑似明文凭据（%s），请改用变量引用" % name)
            return


# ---------------------------------------------------------------------------
# 各组件校验
# ---------------------------------------------------------------------------


def check_manifest(root: Path, rep: Report) -> None:
    candidates = (root / "plugin.json", root / ".antigravity-plugin" / "plugin.json")
    path = next((item for item in candidates if item.is_file()), None)
    if path is None:
        rep.error("manifest", "plugin.json", "缺少插件清单 plugin.json 或 .antigravity-plugin/plugin.json")
        return
    label = path.name if path.parent == root else ".antigravity-plugin/plugin.json"
    data = load_json(path, rep, "manifest", label)
    if data is None:
        return
    if not isinstance(data, dict):
        rep.error("manifest", label, "顶层必须是 JSON 对象")
        return

    unknown = sorted(set(data) - ALLOWED_MANIFEST_KEYS)
    if unknown:
        rep.warn("manifest", label, "含未知顶层字段：%s" % ", ".join(unknown))

    name = data.get("name")
    if not isinstance(name, str) or not PLUGIN_NAME_RE.match(name):
        rep.error("manifest", label, "name 必须是 kebab-case（^[a-z0-9]+(-[a-z0-9]+)*$）：%r" % (name,))

    version = data.get("version")
    if not isinstance(version, str) or not version.strip():
        rep.warn("manifest", label, "version 缺失或为空，安装客户端无法判断更新")

    prompts = data.get("suggestedPrompts")
    if prompts is not None:
        if not isinstance(prompts, list):
            rep.error("manifest", label, "suggestedPrompts 必须是数组")
        else:
            if len(prompts) > 3:
                rep.error("manifest", label, "suggestedPrompts 最多 3 项，当前 %d 项" % len(prompts))
            if any(not isinstance(item, str) or not item.strip() for item in prompts):
                rep.error("manifest", label, "suggestedPrompts 含空项或非字符串")

    logo = data.get("logo")
    if logo is not None:
        if not isinstance(logo, str) or not logo.strip():
            rep.error("manifest", label, "logo 必须是非空字符串")
        else:
            if re.match(r"^[A-Za-z]:", logo) or logo.startswith(("/", "\\")):
                rep.warn("manifest", label, "logo 应使用插件内相对路径：%s" % logo)
            else:
                suffix = Path(logo).suffix.lower()
                if suffix not in LOGO_SUFFIXES:
                    rep.warn("manifest", label, "logo 后缀不在 .svg/.png/.jpg/.jpeg/.webp：%s" % logo)
                if not (root / logo).is_file():
                    rep.warn("manifest", label, "logo 文件不存在：%s" % logo)


def _check_handler(handler, root: Path, rep: Report, where: str) -> None:
    if not isinstance(handler, dict):
        rep.error("hooks", where, "处理器必须是对象")
        return
    kind = handler.get("type")
    if kind is None:
        rep.warn("hooks", where, "处理器缺少 type，按 command 处理")
        kind = "command"
    if kind == "command":
        command = handler.get("command")
        if not isinstance(command, str) or not command.strip():
            rep.error("hooks", where, "command 处理器缺少 command 字符串")
            return
        check_command_paths(command, root, rep, "hooks", where)
    elif kind == "prompt":
        prompt = handler.get("prompt")
        if not isinstance(prompt, str) or not prompt.strip():
            rep.error("hooks", where, "prompt 处理器缺少 prompt 文本")
    else:
        rep.warn("hooks", where, "未知处理器类型：%s" % kind)


def _check_flat_event(event: str, handlers: list, root: Path, rep: Report, label: str) -> None:
    for index, handler in enumerate(handlers):
        where = "%s.%s[%d]" % (label, event, index)
        if isinstance(handler, dict) and ("matcher" in handler or "hooks" in handler):
            rep.error("hooks", where, "%s 应使用扁平处理器数组，不能再包 matcher/hooks" % event)
        _check_handler(handler, root, rep, where)


def _check_tool_event(event: str, entries: list, root: Path, rep: Report, label: str) -> None:
    for index, entry in enumerate(entries):
        where = "%s.%s[%d]" % (label, event, index)
        if not isinstance(entry, dict):
            rep.error("hooks", where, "条目必须是含 matcher 与 hooks 的对象")
            continue
        matcher = entry.get("matcher")
        if not isinstance(matcher, str) or not matcher.strip():
            rep.error("hooks", where, "缺少非空 matcher 字符串")
        inner = entry.get("hooks")
        if not isinstance(inner, list) or not inner:
            rep.error("hooks", where, "缺少非空 hooks 数组")
            continue
        for sub_index, handler in enumerate(inner):
            _check_handler(handler, root, rep, "%s.hooks[%d]" % (where, sub_index))


def check_hooks(root: Path, rep: Report) -> None:
    path = root / "hooks.json"
    if not path.is_file():
        return
    data = load_json(path, rep, "hooks", "hooks.json")
    if data is None:
        return
    if not isinstance(data, dict):
        rep.error("hooks", "hooks.json", "顶层必须是命名钩子组对象")
        return

    for group_name, group in data.items():
        label = "hooks.json#%s" % group_name
        if not isinstance(group, dict):
            rep.error("hooks", label, "钩子组必须是对象")
            continue
        unknown = sorted(set(group) - HOOK_GROUP_KEYS)
        if unknown:
            rep.warn("hooks", label, "含未知组字段：%s" % ", ".join(unknown))
        events = [key for key in group if key in HOOK_EVENTS_FLAT or key in HOOK_EVENTS_TOOL]
        if not events:
            rep.warn("hooks", label, "未声明任何生命周期事件")
        for event in events:
            handlers = group[event]
            if not isinstance(handlers, list):
                rep.error("hooks", label, "%s 必须是数组" % event)
                continue
            if event in HOOK_EVENTS_TOOL:
                _check_tool_event(event, handlers, root, rep, label)
            else:
                _check_flat_event(event, handlers, root, rep, label)


def check_mcp(root: Path, rep: Report) -> None:
    path = root / "mcp_config.json"
    if not path.is_file():
        return
    data = load_json(path, rep, "mcp", "mcp_config.json")
    if data is None:
        return
    if not isinstance(data, dict) or not isinstance(data.get("mcpServers"), dict):
        rep.error("mcp", "mcp_config.json", "顶层必须是含 mcpServers 映射的对象")
        return

    servers = data["mcpServers"]
    if not servers:
        rep.warn("mcp", "mcp_config.json", "mcpServers 为空")

    for name, server in servers.items():
        label = "mcp_config.json#%s" % name
        if not isinstance(server, dict):
            rep.error("mcp", label, "服务器定义必须是对象")
            continue
        command = server.get("command")
        url = server.get("url") or server.get("serverUrl")
        if not command and not url:
            rep.error("mcp", label, "每项必须含 command 或 url/serverUrl")
        if isinstance(command, str) and command.strip():
            check_command_paths(command, root, rep, "mcp", label)

        args = server.get("args")
        if args is not None:
            if not isinstance(args, list):
                rep.warn("mcp", label, "args 必须是字符串数组")
            else:
                for index, arg in enumerate(args):
                    if isinstance(arg, str):
                        check_command_paths(arg, root, rep, "mcp", "%s.args[%d]" % (label, index))

        env = server.get("env")
        if env is not None:
            if not isinstance(env, dict):
                rep.error("mcp", label, "env 必须是对象")
            else:
                for key in env:
                    if key.upper() in ("PLUGIN_ROOT", "PLUGIN_DATA"):
                        rep.warn(
                            "mcp",
                            label,
                            "env 硬编码 %s；宿主已自动注入，应在 args 中使用 ${%s}" % (key, key.upper()),
                        )
                    scan_secret(str(env[key]), rep, "mcp", "%s.env.%s" % (label, key))

        variables = server.get("variables")
        if variables is not None and not isinstance(variables, list):
            rep.error("mcp", label, "variables 必须是数组")

        for key_path, text in iter_strings({k: v for k, v in server.items() if k != "env"}):
            scan_secret(text, rep, "mcp", "%s.%s" % (label, key_path))


def check_skills(root: Path, rep: Report) -> None:
    skill_root = root / "skills"
    if not skill_root.is_dir():
        return
    folders = sorted(item for item in skill_root.iterdir() if item.is_dir())
    if not folders:
        rep.warn("skills", "skills/", "目录为空")
    for folder in folders:
        label = "skills/%s/SKILL.md" % folder.name
        skill_md = folder / "SKILL.md"
        if not skill_md.is_file():
            rep.warn("skills", label, "缺少 SKILL.md")
            continue
        try:
            text = skill_md.read_text(encoding="utf-8-sig")
        except OSError as exc:
            rep.error("skills", label, "读取失败：%s" % exc)
            continue
        front, _body = split_frontmatter(text)
        if front is None:
            rep.error("skills", label, "缺少 YAML frontmatter，文件须以 --- 开头")
            continue
        meta = parse_frontmatter(front)

        name = meta.get("name")
        if not isinstance(name, str) or not name.strip():
            rep.error("skills", label, "frontmatter 缺少 name")
        else:
            if name != folder.name:
                rep.error("skills", label, "name「%s」与父目录「%s」不一致" % (name, folder.name))
            if not (1 <= len(name) <= 64) or not PLUGIN_NAME_RE.match(name):
                rep.error("skills", label, "name 需为 1-64 字符 kebab-case：%s" % name)

        desc = meta.get("description")
        if not isinstance(desc, str) or not desc.strip():
            rep.error("skills", label, "description 不能为空")
        elif len(desc) > 1024:
            rep.error("skills", label, "description 超 1024 字符，当前 %d" % len(desc))
        elif len(desc) > 150:
            rep.warn("skills", label, "description 有 %d 字符，建议压到 150 以内" % len(desc))


def check_agents(root: Path, rep: Report) -> None:
    agent_root = root / "agents"
    if not agent_root.is_dir():
        return

    targets: list[tuple[Path, str, str]] = []
    for entry in sorted(agent_root.iterdir()):
        if entry.is_dir():
            inner = entry / "agent.md"
            if inner.is_file():
                targets.append((inner, entry.name, "agents/%s/agent.md" % entry.name))
            else:
                rep.warn("agents", "agents/%s/" % entry.name, "子目录缺少 agent.md")
        elif entry.suffix.lower() == ".md":
            targets.append((entry, entry.stem, "agents/%s" % entry.name))
    if not targets:
        rep.warn("agents", "agents/", "目录内没有 .md 代理")

    for path, expected, label in targets:
        try:
            text = path.read_text(encoding="utf-8-sig")
        except OSError as exc:
            rep.error("agents", label, "读取失败：%s" % exc)
            continue
        front, body = split_frontmatter(text)
        if front is None:
            rep.error("agents", label, "缺少 YAML frontmatter，文件须以 --- 开头")
            continue
        meta = parse_frontmatter(front)

        name = meta.get("name")
        if not isinstance(name, str) or not name.strip():
            rep.error("agents", label, "frontmatter 缺少 name")
        elif name != expected:
            rep.error("agents", label, "name「%s」与文件名「%s」不一致" % (name, expected))

        desc = meta.get("description")
        if not isinstance(desc, str) or not desc.strip():
            rep.error("agents", label, "description 不能为空")

        model = meta.get("model")
        if model is not None and model not in AGENT_MODELS:
            rep.error("agents", label, "model 必须是 inherit/flash_lite/flash/pro：%r" % (model,))

        tools = meta.get("tools")
        tool_list: list[str] | None = None
        if tools is None:
            tool_list = None
        elif isinstance(tools, str):
            tool_list = [tools]
        elif isinstance(tools, list):
            tool_list = [item for item in tools if isinstance(item, str)]
            if len(tool_list) != len(tools):
                rep.warn("agents", label, "tools 含非字符串项")
        else:
            rep.error("agents", label, "tools 必须是字符串数组")

        claims_readonly = "auditor" in expected.lower() or "reviewer" in expected.lower()
        if not claims_readonly:
            haystack = "%s\n%s" % (desc if isinstance(desc, str) else "", body)
            claims_readonly = bool(READONLY_HINTS.search(haystack))
        if claims_readonly and tool_list is not None:
            hits = sorted({item.lower() for item in tool_list} & WRITE_EXEC_TOOLS)
            if hits:
                rep.error("agents", label, "只读代理不得持有写入或执行工具：%s" % ", ".join(hits))


def check_rules(root: Path, rep: Report) -> None:
    rules_root = root / "rules"
    if not rules_root.is_dir():
        return
    for path in sorted(rules_root.glob("*.md")):
        if path.name.upper() in ("AGENTS.MD", "GEMINI.MD"):
            continue
        label = "rules/%s" % path.name
        try:
            text = path.read_text(encoding="utf-8-sig")
        except OSError as exc:
            rep.error("rules", label, "读取失败：%s" % exc)
            continue
        front, _body = split_frontmatter(text)
        if front is None:
            rep.warn("rules", label, "缺少 frontmatter，加载器会忽略该规则")
            continue
        meta = parse_frontmatter(front)
        trigger = meta.get("trigger")
        if trigger is None:
            rep.warn("rules", label, "frontmatter 缺少 trigger，规则可能不被加载")
            continue
        if trigger not in RULE_TRIGGERS:
            rep.error("rules", label, "trigger 必须是 always_on/model_decision/glob/manual：%r" % (trigger,))
            continue
        desc = meta.get("description")
        if trigger == "model_decision" and not (isinstance(desc, str) and desc.strip()):
            rep.error("rules", label, "model_decision 规则必须有非空 description")
        if trigger == "glob":
            globs = meta.get("globs")
            if globs is None:
                rep.error("rules", label, "glob 规则必须有 globs")
            elif not isinstance(globs, str):
                rep.error("rules", label, "globs 必须是逗号分隔字符串，不能写成 YAML 数组")
            elif not globs.strip():
                rep.error("rules", label, "globs 不能为空")


# ---------------------------------------------------------------------------
# 入口
# ---------------------------------------------------------------------------


def build_report(root: Path) -> Report:
    rep = Report(root)
    check_manifest(root, rep)
    check_hooks(root, rep)
    check_mcp(root, rep)
    check_skills(root, rep)
    check_agents(root, rep)
    check_rules(root, rep)
    return rep


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description="Antigravity 插件离线自检（不依赖 agy CLI）",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "plugin_dir",
        nargs="?",
        default=None,
        help="插件根目录，默认取脚本所在位置的上一级目录",
    )
    parser.add_argument("--strict", action="store_true", help="把警告也视为失败")
    parser.add_argument("--json", action="store_true", help="输出 JSON 报告")
    args = parser.parse_args(argv)

    root = Path(args.plugin_dir).expanduser() if args.plugin_dir else Path(__file__).resolve().parent.parent
    root = root.resolve()

    if not root.is_dir():
        payload = {
            "ok": False,
            "pluginDir": str(root),
            "errors": 1,
            "warnings": 0,
            "findings": [
                {
                    "severity": "error",
                    "check": "io",
                    "file": str(root),
                    "message": "插件目录不存在",
                }
            ],
        }
        if args.json:
            print(json.dumps(payload, ensure_ascii=False, indent=2))
        else:
            print("[FAIL] %s" % root)
            print("  ERROR io  插件目录不存在")
        return 1

    rep = build_report(root)
    errors = rep.count("error")
    warnings = rep.count("warning")
    ok = errors == 0 and (not args.strict or warnings == 0)

    if args.json:
        payload = {
            "ok": ok,
            "pluginDir": str(root),
            "strict": args.strict,
            "errors": errors,
            "warnings": warnings,
            "findings": rep.findings,
        }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0 if ok else 1

    status = "PASS" if ok else "FAIL"
    print("[%s] %s  errors=%d warnings=%d strict=%s" % (status, root, errors, warnings, args.strict))
    for finding in rep.findings:
        tag = "ERROR" if finding["severity"] == "error" else "WARN "
        print("  %s %-8s %s  %s" % (tag, finding["check"], finding["file"], finding["message"]))
    if ok:
        print("结论：通过。")
    elif errors == 0:
        print("结论：仅剩警告，去掉 --strict 即视为通过。")
    else:
        print("结论：存在错误，先修上面标记的项。")
    return 0 if ok else 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    sys.exit(main(sys.argv[1:]))
