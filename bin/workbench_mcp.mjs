#!/usr/bin/env node
/**
 * 反重力中文工作台 · ZH Workbench — stdio MCP server.
 *
 * Pure Node.js 22+ built-ins only, zero npm dependencies. Transport is
 * newline-delimited JSON-RPC 2.0; stdout carries one JSON document per line.
 * All filesystem access is read-only and every scan degrades to an empty,
 * well-formed result when the target directory does not exist.
 */

import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import readline from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";

const SERVER_NAME = "antigravity-chinese-skill";
const SERVER_VERSION = "0.4.0";
const PROTOCOL_VERSION = "2025-11-25";
const APP_URI = "ui://antigravity-chinese-skill/workbench.html";
const APP_MIME = "text/html;profile=mcp-app";
const SNAPSHOT_TOKEN = "__INITIAL_SNAPSHOT__";
const OVERLAY_PORT = 9333;
const OVERLAY_TIMEOUT_MS = 350;
const CONTEXT_THRESHOLD = 150;
const MAX_SESSIONS = 25;
const STEP_TAIL_LIMIT = 15;
const MAX_MD_FILES = 40;
const TRACE_READ_LIMIT = 4 * 1024 * 1024;
const SNAPSHOT_BYTE_LIMIT = 200 * 1024;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

const WORKBENCH_META = {
  "ui": { resourceUri: APP_URI },
  "com.google.antigravity/ui": {
    entrypoints: [
      { type: "aux_pane", title: "中文工作台" },
      { type: "global", title: "ZH Workbench" },
    ],
  },
};

const APP_ONLY_META = {
  ui: { visibility: ["app"] },
};

const GROUP_EN = {
  "菜单": "Menu",
  "会话": "Session",
  "权限": "Permission",
  "设置": "Setting",
  "状态": "Status",
};

const GLOSSARY = [
  { term: "Settings", zh: "设置", group: "菜单" },
  { term: "Customizations", zh: "定制", group: "菜单" },
  { term: "MCP Servers", zh: "MCP 服务器", group: "菜单" },
  { term: "Additional Options", zh: "更多选项", group: "菜单" },
  { term: "Auxiliary Pane", zh: "辅助面板", group: "菜单" },
  { term: "Global View", zh: "全局视图", group: "菜单" },
  { term: "Command Palette", zh: "命令面板", group: "菜单" },
  { term: "Workspace", zh: "工作区", group: "会话" },
  { term: "Conversation", zh: "会话", group: "会话" },
  { term: "Agent", zh: "代理", group: "会话" },
  { term: "Subagent", zh: "子代理", group: "会话" },
  { term: "Tool Call", zh: "工具调用", group: "会话" },
  { term: "Artifact", zh: "产物", group: "会话" },
  { term: "Checkpoint", zh: "检查点", group: "会话" },
  { term: "Rollback", zh: "回滚", group: "会话" },
  { term: "Context", zh: "上下文", group: "会话" },
  { term: "Permission Mode", zh: "权限模式", group: "权限" },
  { term: "Accept Edits", zh: "接受编辑", group: "权限" },
  { term: "Plan Mode", zh: "计划模式", group: "权限" },
  { term: "Sandbox", zh: "沙箱", group: "权限" },
  { term: "Network Access", zh: "网络访问", group: "权限" },
  { term: "Reasoning Effort", zh: "推理强度", group: "设置" },
  { term: "Model", zh: "模型", group: "设置" },
  { term: "Locale", zh: "语言区域", group: "设置" },
  { term: "Streaming", zh: "流式输出", group: "状态" },
  { term: "Rate Limited", zh: "触发限流", group: "状态" },
  { term: "Tool Timeout", zh: "工具超时", group: "状态" },
  { term: "Permission Denied", zh: "权限被拒", group: "状态" },
];

const state = {
  pluginRoot: path.resolve(SCRIPT_DIR, ".."),
  dataDir: "",
  logPath: "",
  rootsFromInit: [],
};

// ---------------------------------------------------------------- utilities

function asNumber(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function asText(value, limit = 400) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, limit);
}

function isDirectory(target) {
  try {
    return fs.statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function exists(target) {
  try {
    fs.statSync(target);
    return true;
  } catch {
    return false;
  }
}

function displayPath(root, target) {
  const rel = path.relative(root, target);
  if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
    return rel.split(path.sep).join("/");
  }
  return String(target).split(path.sep).join("/");
}

function isoNow() {
  return new Date().toISOString();
}

function uriToPath(uri) {
  if (typeof uri !== "string" || !uri) return "";
  if (uri.startsWith("file:")) {
    try {
      return fileURLToPath(uri);
    } catch {
      return "";
    }
  }
  return path.isAbsolute(uri) ? uri : "";
}

function initLog(dataDir) {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    state.logPath = path.join(dataDir, "server.log");
  } catch {
    state.logPath = "";
  }
}

function log(level, message) {
  if (!state.logPath) return;
  try {
    const info = fs.statSync(state.logPath, { throwIfNoEntry: false });
    if (info && info.size > 1024 * 1024) fs.truncateSync(state.logPath, 0);
    fs.appendFile(state.logPath, `${isoNow()} ${level} ${message}\n`, () => {});
  } catch {
    /* logging must never break the protocol stream */
  }
}

// ---------------------------------------------------------- workspace lookup

function pickWorkspace(argumentRoot) {
  const candidates = [
    { root: process.env.AGY_WORKSPACE_ROOT, source: "env:AGY_WORKSPACE_ROOT" },
    { root: argumentRoot, source: "argument:workspace_root" },
    ...state.rootsFromInit.map((root) => ({ root, source: "initialize:roots" })),
    { root: process.cwd(), source: "process.cwd" },
    { root: os.homedir(), source: "os.homedir" },
  ];
  for (const candidate of candidates) {
    if (candidate.root && typeof candidate.root === "string" && isDirectory(candidate.root)) {
      return { root: path.resolve(candidate.root), source: candidate.source };
    }
  }
  return { root: path.resolve(process.cwd()), source: "process.cwd:fallback" };
}

function agyHome() {
  const override = process.env.AGY_HOME;
  if (override && typeof override === "string") return path.resolve(override);
  return path.join(os.homedir(), ".gemini", "antigravity");
}

async function readJsonObject(file) {
  if (!file) return null;
  try {
    const raw = await fsp.readFile(file, "utf8");
    const data = JSON.parse(raw.replace(/^\uFEFF/, ""));
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

async function listDirs(parent) {
  try {
    const entries = await fsp.readdir(parent, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(parent, entry.name));
  } catch {
    return [];
  }
}

// --------------------------------------------------------------- brain scan

async function readFileTail(file, limit) {
  const stat = await fsp.stat(file);
  const start = Math.max(0, stat.size - limit);
  const handle = await fsp.open(file, "r");
  try {
    const length = stat.size - start;
    const buffer = Buffer.alloc(length);
    if (length > 0) await handle.read(buffer, 0, length, start);
    let text = buffer.toString("utf8");
    if (start > 0) {
      const newline = text.indexOf("\n");
      text = newline >= 0 ? text.slice(newline + 1) : "";
    }
    return { text, stat };
  } finally {
    await handle.close();
  }
}

function userContent(raw) {
  let text = typeof raw === "string" ? raw : "";
  const wrapped = text.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  if (wrapped) text = wrapped[1];
  text = text.split(/<ADDITIONAL_METADATA>/i)[0];
  text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFC]/g, " ");
  return text.replace(/\s+/g, " ").trim();
}

function isUserStep(step) {
  const source = String(step.source || "").toUpperCase();
  const type = String(step.type || "").toUpperCase();
  return source.includes("USER") || type.includes("USER_INPUT") || type.includes("USER_MESSAGE");
}

function detectSubagentRoles(toolCalls, step) {
  const roles = [];
  const calls = Array.isArray(toolCalls) ? toolCalls : [];
  for (const call of calls) {
    if (!call || typeof call !== "object") continue;
    const name = String(call.name || "");
    if (!/subagent|sub_agent|spawn_agent|agent_spawn|dispatch_agent|delegate/i.test(name)) continue;
    const args = call.args && typeof call.args === "object" ? call.args : {};
    const role = asText(args.role || args.agent || args.name || args.type || "", 80);
    roles.push(role || name);
  }
  if (/SUBAGENT/i.test(String(step.type || ""))) {
    const role = asText(step.subagent_role || step.agent_role || step.role || "", 80);
    if (role) roles.push(role);
  }
  return roles;
}

function summarizeTranscript(id, file, stat) {
  const models = new Set();
  let stepsCount = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let subagentsCount = 0;
  let firstPrompt = "";
  const steps = [];
  const tail = [];

  return readFileTail(file, TRACE_READ_LIMIT).then(({ text }) => {
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      let step;
      try {
        step = JSON.parse(line);
      } catch {
        continue;
      }
      if (!step || typeof step !== "object" || Array.isArray(step)) continue;
      const index = Number.isFinite(Number(step.step_index)) ? Number(step.step_index) : stepsCount;
      stepsCount += 1;
      if (step.model && typeof step.model === "string") models.add(step.model);
      else if (step.model && typeof step.model === "object" && step.model.id) models.add(String(step.model.id));
      inputTokens += asNumber(step.input_tokens);
      outputTokens += asNumber(step.output_tokens);
      cacheReadTokens += asNumber(step.cache_read_tokens);

      const toolCalls = Array.isArray(step.tool_calls) ? step.tool_calls : [];
      const toolNames = [];
      for (const call of toolCalls) {
        const name = call && typeof call === "object" ? String(call.name || "") : "";
        if (name && !toolNames.includes(name)) toolNames.push(name);
      }
      const roles = detectSubagentRoles(toolCalls, step);
      subagentsCount += roles.length;

      if (!firstPrompt && isUserStep(step)) {
        const candidate = userContent(step.content);
        if (candidate) firstPrompt = candidate.slice(0, 300);
      }
      steps.push({ step, index });

      const record = {
        step_index: index,
        type: asText(step.type, 60),
        source: asText(step.source, 60),
        status: asText(step.status, 40),
        created_at: asText(step.created_at, 40),
        model: typeof step.model === "string" ? step.model : "",
        tool_names: toolNames.slice(0, 8),
        subagent_roles: roles.slice(0, 6),
      };
      tail.push(record);
      if (tail.length > STEP_TAIL_LIMIT) tail.shift();
    }

    if (!firstPrompt) {
      for (const entry of steps) {
        const raw = String(entry.step.content || "").trim();
        if (!raw || raw.startsWith("<SYSTEM_MESSAGE>")) continue;
        firstPrompt = userContent(raw).slice(0, 200);
        if (firstPrompt) break;
      }
    }

    const modelList = [...models].slice(0, 12);
    return {
      id,
      path: String(file).split(path.sep).join("/"),
      updated_at: stat.mtime.toISOString(),
      steps_count: stepsCount,
      models: modelList,
      subagents_count: subagentsCount,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      cache_read_tokens: cacheReadTokens,
      first_prompt: firstPrompt,
      step_tail: tail,
      steps: stepsCount,
      subagents: subagentsCount,
      model: modelList[0] || "",
    };
  });
}

async function scanTrace() {
  const brainRoot = path.join(agyHome(), "brain");
  const sessionDirs = await listDirs(brainRoot);
  const found = [];
  for (const dir of sessionDirs) {
    const file = path.join(dir, ".system_generated", "logs", "transcript.jsonl");
    try {
      const stat = await fsp.stat(file);
      if (!stat.isFile()) continue;
      found.push({ id: path.basename(dir), file, stat });
    } catch {
      /* sessions without a transcript are simply skipped */
    }
  }
  found.sort((left, right) => right.stat.mtimeMs - left.stat.mtimeMs);
  const selected = found.slice(0, MAX_SESSIONS);
  const sessions = [];
  for (const entry of selected) {
    try {
      sessions.push(await summarizeTranscript(entry.id, entry.file, entry.stat));
    } catch {
      /* unreadable session stays out of the snapshot, never fatal */
    }
  }
  sessions.sort((left, right) => String(right.updated_at).localeCompare(String(left.updated_at)));

  const stats = {
    sessions_total: sessions.length,
    steps_total: 0,
    subagents_total: 0,
    input_tokens_total: 0,
    output_tokens_total: 0,
  };
  for (const session of sessions) {
    stats.steps_total += session.steps_count;
    stats.subagents_total += session.subagents_count;
    stats.input_tokens_total += session.input_tokens;
    stats.output_tokens_total += session.output_tokens;
  }
  return { agy_home: agyHome().split(path.sep).join("/"), stats, sessions };
}

// ------------------------------------------------------------- token audit

function estTokens(text) {
  let asciiChars = 0;
  let nonAsciiChars = 0;
  for (const char of text) {
    if (char.codePointAt(0) <= 127) asciiChars += 1;
    else nonAsciiChars += 1;
  }
  return Math.round(asciiChars / 3.8 + nonAsciiChars * 1.15);
}

function parseDescription(frontmatter) {
  const lines = frontmatter.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const matched = lines[index].match(/^description:\s*(.*)$/);
    if (!matched) continue;
    const head = matched[1].trim();
    if (head.startsWith(">") || head.startsWith("|")) {
      const style = head[0];
      const body = [];
      for (let follow = index + 1; follow < lines.length; follow += 1) {
        const line = lines[follow];
        if (!line.trim()) {
          body.push("");
          continue;
        }
        if (!/^[ \t]/.test(line)) break;
        body.push(line);
      }
      while (body.length && !body[body.length - 1].trim()) body.pop();
      const indents = body.filter((item) => item.trim()).map((item) => (item.match(/^ */) || [""])[0].length);
      const base = indents.length ? Math.min(...indents) : 0;
      const content = body.map((item) => item.slice(base));
      if (style === ">") {
        let output = "";
        for (const item of content) {
          if (!item) {
            output += "\n";
            continue;
          }
          if (output && !/[\n ]$/.test(output)) output += " ";
          output += item;
        }
        return output.replace(/ *\n */g, "\n").trim();
      }
      return content.join("\n").trim();
    }
    return head.replace(/^["']|["']$/g, "").trim();
  }
  return "";
}

function parseSkillMeta(text, folder) {
  const cleaned = text.replace(/^\uFEFF/, "");
  const matched = cleaned.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const frontmatter = matched ? matched[1] : "";
  const nameMatched = frontmatter.match(/^name:\s*(.+)$/m);
  const name = nameMatched ? nameMatched[1].trim().replace(/^["']|["']$/g, "") : "";
  return { name: name || folder, description: parseDescription(frontmatter) };
}

async function readSkillHead(file) {
  try {
    const handle = await fsp.open(file, "r");
    try {
      const buffer = Buffer.alloc(16000);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      return buffer.subarray(0, bytesRead).toString("utf8");
    } finally {
      await handle.close();
    }
  } catch {
    return "";
  }
}

async function skillItem(source, group, folderPath, enabled) {
  const scriptPath = path.join(folderPath, "SKILL.md");
  const text = await readSkillHead(scriptPath);
  if (!text) return null;
  const meta = parseSkillMeta(text, path.basename(folderPath));
  const chars = meta.description.length;
  return {
    source,
    group,
    name: meta.name,
    folder: path.basename(folderPath),
    enabled: enabled !== false,
    desc_chars: chars,
    est_tokens: estTokens(meta.description),
    over_limit: chars > CONTEXT_THRESHOLD,
  };
}

async function scanSkillFolders(source, group, dirs, enabled) {
  const items = [];
  for (const dir of dirs) {
    const item = await skillItem(source, group, dir, enabled);
    if (item) items.push(item);
  }
  return items;
}

async function scanWorkspaceSkills(root) {
  const items = [];
  const seen = new Set();
  const config = await readJsonObject(path.join(root, ".agents", "skills.json"));
  const globalExclude = new Set(
    config && Array.isArray(config.exclude) ? config.exclude.map(String) : [],
  );
  const entries = config && Array.isArray(config.entries) ? config.entries : [];

  const addFromBase = async (base, entry) => {
    let dirs = [];
    try {
      const listing = await fsp.readdir(base, { withFileTypes: true });
      dirs = listing.filter((item) => item.isDirectory()).map((item) => path.join(base, item.name));
    } catch {
      return;
    }
    const localExclude = new Set(
      entry && Array.isArray(entry.exclude) ? entry.exclude.map(String) : [],
    );
    const only = new Set(entry && Array.isArray(entry.include_only) ? entry.include_only.map(String) : []);
    for (const dir of dirs) {
      const folder = path.basename(dir);
      if (localExclude.has(folder) || globalExclude.has(folder)) continue;
      if (only.size && !only.has(folder)) continue;
      if (!exists(path.join(dir, "SKILL.md"))) continue;
      const key = path.resolve(dir).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const item = await skillItem("workspace", entry && entry.path ? String(entry.path) : "", dir, true);
      if (item) items.push(item);
    }
  };

  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || typeof entry.path !== "string" || !entry.path.trim()) continue;
    const base = path.resolve(root, entry.path);
    if (!path.isAbsolute(base)) continue;
    await addFromBase(base, entry);
  }
  await addFromBase(path.join(root, ".agents", "skills"), null);
  return items;
}

async function pluginEnabledMap() {
  const configPath = path.join(os.homedir(), ".gemini", "config", "config.json");
  const data = await readJsonObject(configPath);
  const states = {};
  if (!data) return states;
  const plugins = data.plugins;
  if (!plugins || typeof plugins !== "object" || Array.isArray(plugins)) return states;
  for (const [name, entry] of Object.entries(plugins)) {
    let enabled = true;
    if (entry && typeof entry === "object") {
      if (entry.enabled === false || entry.disabled === true) enabled = false;
    }
    states[name] = enabled;
  }
  return states;
}

async function scanMcpServers(file, source, enabledDefault = true) {
  const data = await readJsonObject(file);
  if (!data) return [];
  const servers = data.mcpServers;
  if (!servers || typeof servers !== "object" || Array.isArray(servers)) return [];
  const rows = [];
  for (const [name, config] of Object.entries(servers)) {
    let enabled = enabledDefault;
    let toolsCount = 0;
    let eagerCount = 0;
    if (config && typeof config === "object") {
      if (config.disabled === true || config.enabled === false) enabled = false;
      const tools = config.tools;
      if (tools && typeof tools === "object" && !Array.isArray(tools)) {
        toolsCount = Object.keys(tools).length;
        for (const value of Object.values(tools)) {
          if (value && typeof value === "object" && value.eager === true) eagerCount += 1;
        }
      }
    }
    rows.push({
      source,
      name,
      path: String(file).split(path.sep).join("/"),
      enabled,
      tools_count: toolsCount,
      eager_count: eagerCount,
    });
  }
  return rows;
}

async function buildContextAudit(root) {
  const workspaceItems = await scanWorkspaceSkills(root);

  const states = await pluginEnabledMap();
  const pluginsRoot = path.join(os.homedir(), ".gemini", "config", "plugins");
  const pluginItems = [];
  const pluginMcp = [];
  for (const folder of await listDirs(pluginsRoot)) {
    const name = path.basename(folder);
    const enabled = states[name] !== false;
    pluginItems.push(...(await scanSkillFolders("plugin:" + name, name, await listDirs(path.join(folder, "skills")), enabled)));
    const mcpFile = path.join(folder, "mcp_config.json");
    if (exists(mcpFile)) pluginMcp.push(...(await scanMcpServers(mcpFile, "plugin:" + name, enabled)));
  }

  const builtinItems = await scanSkillFolders(
    "builtin",
    "builtin",
    await listDirs(path.join(agyHome(), "builtin", "skills")),
    true,
  );

  const mcpFiles = [
    { file: path.join(root, "mcp_config.json"), source: "workspace" },
    { file: path.join(root, "mcp.json"), source: "workspace" },
    { file: path.join(root, ".agents", "mcp_config.json"), source: "workspace" },
    { file: path.join(os.homedir(), ".gemini", "config", "mcp_config.json"), source: "gemini" },
  ];
  const mcpServers = [];
  const seenMcp = new Set();
  for (const candidate of mcpFiles) {
    if (!exists(candidate.file)) continue;
    const key = path.resolve(candidate.file).toLowerCase();
    if (seenMcp.has(key)) continue;
    seenMcp.add(key);
    mcpServers.push(...(await scanMcpServers(candidate.file, candidate.source)));
  }
  for (const row of pluginMcp) {
    const key = row.path.toLowerCase();
    if (seenMcp.has(key)) continue;
    seenMcp.add(key);
    mcpServers.push(row);
  }

  const items = [...workspaceItems, ...pluginItems, ...builtinItems];
  const sum = (list) => list.reduce((total, item) => total + item.est_tokens, 0);
  const workspaceTokens = sum(workspaceItems);
  const pluginTokens = sum(pluginItems);
  const builtinTokens = sum(builtinItems);

  return {
    generated_at: isoNow(),
    threshold_chars: CONTEXT_THRESHOLD,
    summary: {
      workspace_skills_count: workspaceItems.length,
      workspace_est_tokens: workspaceTokens,
      over_limit_count: items.filter((item) => item.over_limit).length,
      plugin_skills_count: pluginItems.length,
      plugin_est_tokens: pluginTokens,
      builtin_skills_count: builtinItems.length,
      builtin_est_tokens: builtinTokens,
      mcp_servers_count: mcpServers.length,
      total_est_tokens: workspaceTokens + pluginTokens + builtinTokens,
    },
    items,
    mcp_servers: mcpServers,
  };
}

// ------------------------------------------------------------ health checks

const SECRET_PATTERNS = [
  { kind: "aws-access-key", pattern: /AKIA[0-9A-Z]{16}/ },
  { kind: "provider-key", pattern: /\b(?:sk|pk)-[A-Za-z0-9]{20,}/ },
  { kind: "github-token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}/ },
  { kind: "google-key", pattern: /AIza[0-9A-Za-z_-]{30,}/ },
  { kind: "private-key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  {
    kind: "credential-assignment",
    pattern: /(?:api[_-]?key|secret|token|password)\s*[:=]\s*["']?[A-Za-z0-9_\-]{16,}/i,
  },
];

function resolveLinkTarget(dir, raw) {
  let target = raw.trim();
  const titled = target.match(/^(\S+)\s+["'].*["']$/);
  if (titled) target = titled[1];
  if (!target) return "";
  if (/^(?:https?|mailto|tel|data|ui|javascript):/i.test(target)) return "";
  if (target.startsWith("#")) return "";
  if (/[{}<>]/.test(target)) return "";
  const hash = target.indexOf("#");
  if (hash >= 0) target = target.slice(0, hash);
  if (!target) return "";
  try {
    target = decodeURIComponent(target);
  } catch {
    /* keep the raw target */
  }
  if (target.length > 500) return "";
  return path.isAbsolute(target) ? target : path.resolve(dir, target);
}

async function collectMarkdown(root) {
  const files = [];
  const seen = new Set();
  try {
    const entries = await fsp.readdir(root, { withFileTypes: true });
    for (const entry of entries) {
      if (files.length >= MAX_MD_FILES) break;
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
      const file = path.join(root, entry.name);
      seen.add(path.resolve(file).toLowerCase());
      files.push(file);
    }
  } catch {
    /* empty or unreadable workspace yields no Markdown */
  }

  const queue = [path.join(root, ".agents")];
  while (queue.length && files.length < MAX_MD_FILES) {
    const dir = queue.shift();
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (files.length >= MAX_MD_FILES) break;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (full.split(path.sep).length - root.split(path.sep).length <= 4) queue.push(full);
        continue;
      }
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
      const key = path.resolve(full).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      files.push(full);
    }
  }
  return files;
}

async function scanMarkdownFile(root, file) {
  let text = "";
  try {
    const stat = await fsp.stat(file);
    if (stat.size > 400 * 1024) return { links: [], secrets: [] };
    text = await fsp.readFile(file, "utf8");
  } catch {
    return { links: [], secrets: [] };
  }
  const lines = text.split(/\r?\n/);
  const dir = path.dirname(file);
  const links = [];
  const secrets = [];
  const rel = displayPath(root, file);

  for (let index = 0; index < lines.length && index < 4000; index += 1) {
    const line = lines[index];
    const matcher = /\[[^\]]*\]\(([^)]+)\)/g;
    let match = matcher.exec(line);
    while (match) {
      const target = resolveLinkTarget(dir, match[1]);
      if (target) {
        let ok = false;
        try {
          await fsp.access(target);
          ok = true;
        } catch {
          ok = false;
        }
        if (!ok) links.push({ file: rel, line: index + 1, target: displayPath(root, target) });
      }
      match = matcher.exec(line);
    }
    for (const rule of SECRET_PATTERNS) {
      if (rule.pattern.test(line)) {
        secrets.push({ file: rel, line: index + 1, kind: rule.kind });
        break;
      }
    }
  }
  return { links, secrets };
}

async function checkPluginManifest(root) {
  const errors = [];
  const warnings = [];
  const manifest = exists(path.join(root, "plugin.json"))
    ? path.join(root, "plugin.json")
    : path.join(state.pluginRoot, "plugin.json");
  if (!exists(manifest)) {
    warnings.push("未找到 plugin.json");
    return { ok: true, errors, warnings };
  }
  const data = await readJsonObject(manifest);
  if (!data) {
    errors.push("plugin.json 不是合法的 JSON 对象");
    return { ok: false, errors, warnings };
  }
  for (const key of ["name", "version", "description"]) {
    if (typeof data[key] !== "string" || !data[key].trim()) errors.push(`plugin.json 缺少 ${key}`);
  }
  if (typeof data.version === "string" && !/^\d+\.\d+\.\d+/.test(data.version)) {
    warnings.push("plugin.json 的 version 不是语义化版本");
  }
  if (typeof data.displayName !== "string" || !data.displayName.trim()) warnings.push("plugin.json 缺少 displayName");
  if (data.suggestedPrompts !== undefined && !Array.isArray(data.suggestedPrompts)) {
    warnings.push("plugin.json 的 suggestedPrompts 应为数组");
  }
  if (typeof data.logo === "string" && data.logo.trim()) {
    const logoPath = path.join(root, data.logo);
    if (!exists(logoPath) && !exists(path.join(state.pluginRoot, data.logo))) {
      warnings.push("logo 文件不存在");
    }
  }

  const hooksPath = exists(path.join(root, "hooks.json"))
    ? path.join(root, "hooks.json")
    : path.join(state.pluginRoot, "hooks.json");
  if (exists(hooksPath)) {
    const hooks = await readJsonObject(hooksPath);
    if (!hooks) errors.push("hooks.json 不是合法的 JSON 对象");
  } else {
    warnings.push("未找到 hooks.json");
  }

  const skillsRoot = exists(path.join(root, "skills"))
    ? path.join(root, "skills")
    : path.join(state.pluginRoot, "skills");
  if (isDirectory(skillsRoot)) {
    const dirs = await listDirs(skillsRoot);
    if (!dirs.length) warnings.push("skills/ 目录为空");
  } else {
    warnings.push("未找到 skills/ 目录");
  }
  return { ok: errors.length === 0, errors, warnings };
}

async function checkWorkspaceHealth(root) {
  const files = await collectMarkdown(root);
  const linkIssues = [];
  const secretHits = [];
  for (const file of files) {
    const result = await scanMarkdownFile(root, file);
    for (const issue of result.links) {
      if (linkIssues.length < 40) linkIssues.push(issue);
    }
    for (const hit of result.secrets) {
      if (secretHits.length < 20) secretHits.push(hit);
    }
  }
  const plugin = await checkPluginManifest(root);
  const notes = [];
  notes.push(`扫描 Markdown ${files.length} 份，断链 ${linkIssues.length} 处，疑似密钥 ${secretHits.length} 处。`);
  if (linkIssues.length >= 40) notes.push("断链结果已截断至 40 条。");
  if (secretHits.length >= 20) notes.push("密钥命中结果已截断至 20 条。");
  notes.push(...plugin.warnings.slice(0, 4));
  return {
    ok: plugin.errors.length === 0,
    workspace_root: String(root).split(path.sep).join("/"),
    md_checked: files.length,
    link_issues: linkIssues,
    secret_hits: secretHits,
    plugin_ok: plugin.ok,
    plugin_errors: plugin.errors,
    plugin_warnings: plugin.warnings,
    notes,
  };
}

// ------------------------------------------------------------ overlay probe

function probeOverlay(port = OVERLAY_PORT) {
  const lockPath = path.join(os.tmpdir(), `agy-zh-overlay-watch-${port}.pid`);
  const result = {
    port,
    port_open: false,
    targets_count: 0,
    watch_lock_exists: false,
    watch_pid: null,
    watch_alive: false,
    lock_path: String(lockPath).split(path.sep).join("/"),
  };
  try {
    result.watch_lock_exists = fs.statSync(lockPath).isFile();
  } catch {
    result.watch_lock_exists = false;
  }
  if (result.watch_lock_exists) {
    try {
      const raw = fs.readFileSync(lockPath, "utf8").split(/\r?\n/)[0].trim();
      const pid = Number.parseInt(raw, 10);
      result.watch_pid = Number.isFinite(pid) ? pid : null;
    } catch {
      result.watch_pid = null;
    }
  }
  if (result.watch_pid) {
    try {
      process.kill(result.watch_pid, 0);
      result.watch_alive = true;
    } catch {
      result.watch_alive = false;
    }
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    let request;
    try {
      request = http.get(
        { host: "127.0.0.1", port, path: "/json/list", headers: { Accept: "application/json" }, agent: false },
        (response) => {
          result.port_open = true;
          let body = "";
          response.setEncoding("utf8");
          response.on("data", (chunk) => {
            if (body.length < 256 * 1024) body += chunk;
          });
          response.on("end", () => {
            try {
              const payload = JSON.parse(body);
              if (Array.isArray(payload)) result.targets_count = payload.length;
              else if (payload && Array.isArray(payload.targets)) result.targets_count = payload.targets.length;
            } catch {
              result.targets_count = 0;
            }
            finish();
          });
          response.on("error", finish);
        },
      );
      request.setTimeout(OVERLAY_TIMEOUT_MS, () => {
        request.destroy();
        finish();
      });
      request.on("error", finish);
    } catch {
      finish();
    }
  });
}

// --------------------------------------------------------------- snapshots

function fitSnapshot(snapshot) {
  const size = () => Buffer.byteLength(JSON.stringify(snapshot), "utf8");
  if (size() <= SNAPSHOT_BYTE_LIMIT) return snapshot;
  if (Array.isArray(snapshot.traces)) {
    for (const session of snapshot.traces) session.step_tail = (session.step_tail || []).slice(-5);
    if (size() <= SNAPSHOT_BYTE_LIMIT) return snapshot;
    snapshot.traces = snapshot.traces.slice(0, 8);
    if (size() <= SNAPSHOT_BYTE_LIMIT) return snapshot;
  }
  snapshot.context_audit.items = snapshot.context_audit.items.slice(0, 80);
  snapshot.context_audit.mcp_servers = snapshot.context_audit.mcp_servers.slice(0, 40);
  if (size() <= SNAPSHOT_BYTE_LIMIT) return snapshot;
  if (Array.isArray(snapshot.traces)) {
    snapshot.traces = snapshot.traces.slice(0, 3);
    for (const session of snapshot.traces) session.step_tail = (session.step_tail || []).slice(-2);
  }
  return snapshot;
}

function resolveAppHtml() {
  const candidates = [
    path.join(SCRIPT_DIR, "workbench.html"),
    path.join(state.pluginRoot, "workbench.html"),
  ];
  for (const candidate of candidates) {
    if (exists(candidate)) return candidate;
  }
  return "";
}

function healthChecks(health) {
  const checks = [
    {
      key: "links",
      label: "Markdown 相对链接",
      label_en: "Markdown relative links",
      detail: `${health.link_issues.length} 处断链 / ${health.md_checked} 份文件`,
      detail_en: `${health.link_issues.length} broken / ${health.md_checked} files`,
      level: health.link_issues.length ? "warn" : "ok",
    },
    {
      key: "secrets",
      label: "疑似密钥暴露",
      label_en: "Suspected secret exposure",
      detail: `${health.secret_hits.length} 处命中`,
      detail_en: `${health.secret_hits.length} hits`,
      level: health.secret_hits.length ? "bad" : "ok",
    },
    {
      key: "plugin",
      label: "插件清单",
      label_en: "Plugin manifest",
      detail: health.plugin_errors.length ? health.plugin_errors.join("；") : "plugin.json 校验通过",
      detail_en: health.plugin_errors.length ? health.plugin_errors.join("; ") : "plugin.json valid",
      level: health.plugin_errors.length ? "bad" : health.plugin_warnings.length ? "warn" : "ok",
    },
  ];
  return checks;
}

function buildEnv(health) {
  const checks = healthChecks(health);
  return {
    checks,
    summary: {
      green: checks.filter((item) => item.level === "ok").length,
      yellow: checks.filter((item) => item.level === "warn").length,
      red: checks.filter((item) => item.level === "bad").length,
    },
  };
}

async function buildSnapshot(options = {}) {
  const workspace = pickWorkspace(options.workspace_root);
  const trace = await scanTrace();
  const [audit, health] = await Promise.all([
    buildContextAudit(workspace.root),
    checkWorkspaceHealth(workspace.root),
  ]);
  const overlay = await probeOverlay();
  const htmlPath = resolveAppHtml();
  const healthWithStatus = {
    ...health,
    status: health.plugin_errors.length ? "bad" : health.secret_hits.length || health.link_issues.length ? "warn" : "ok",
    updated_at: isoNow(),
    message: health.notes.join(" "),
    checks: healthChecks(health),
  };
  const rawLoc = typeof options.locale === "string" ? options.locale.trim().toLowerCase() : "";
  const resolvedLocale = rawLoc.startsWith("en") ? "en" : "zh";
  const view = typeof options.view === "string" && options.view ? options.view : "overview";
  return {
    generated_at: isoNow(),
    locale: resolvedLocale,
    view,
    plugin: {
      name: SERVER_NAME,
      display_name: "反重力中文工作台 · ZH Workbench",
      version: SERVER_VERSION,
      server: SERVER_NAME,
      root: state.pluginRoot.split(path.sep).join("/"),
    },
    server: { name: SERVER_NAME, version: SERVER_VERSION, protocol: PROTOCOL_VERSION },
    workspace: { root: workspace.root.split(path.sep).join("/"), source: workspace.source },
    env: buildEnv(health),
    trace_stats: trace.stats,
    traces: trace.sessions,
    trace: { agy_home: trace.agy_home, stats: trace.stats },
    context_audit: audit,
    overlay,
    health: healthWithStatus,
    glossary: GLOSSARY.map((item) => ({ en: item.term, zh: item.zh, cat: { zh: item.group, en: GROUP_EN[item.group] || item.group } })),
    ui: { uri: APP_URI, html_available: Boolean(htmlPath) },
  };
}

function snapshotSummary(snapshot) {
  const stats = snapshot.trace_stats;
  const summary = snapshot.context_audit.summary;
  return [
    `工作区 ${snapshot.workspace.root}（来源 ${snapshot.workspace.source}）。`,
    `轨迹会话 ${stats.sessions_total} 个、步骤 ${stats.steps_total} 步、子代理 ${stats.subagents_total} 次。`,
    `Token 估算合计 ${summary.total_est_tokens}，超标技能 ${summary.over_limit_count} 个，MCP 服务 ${summary.mcp_servers_count} 个。`,
    `守护端口 ${snapshot.overlay.port} ${snapshot.overlay.port_open ? "在线" : "离线"}，健康检查 ${snapshot.health.ok ? "通过" : "有错误"}。`,
  ].join(" ");
}

function healthSummary(health) {
  return [
    `健康检查工作区 ${health.workspace_root}：Markdown ${health.md_checked} 份，`,
    `断链 ${health.link_issues.length} 处，疑似密钥 ${health.secret_hits.length} 处，`,
    `插件清单${health.plugin_ok ? "通过" : "失败"}。`,
  ].join("");
}

function auditSummary(audit) {
  const summary = audit.summary;
  return [
    `上下文体检：工作区技能 ${summary.workspace_skills_count} 个约 ${summary.workspace_est_tokens} tokens，`,
    `插件技能 ${summary.plugin_skills_count} 个约 ${summary.plugin_est_tokens} tokens，`,
    `内建技能 ${summary.builtin_skills_count} 个约 ${summary.builtin_est_tokens} tokens，`,
    `MCP 服务 ${summary.mcp_servers_count} 个，三类技能合计约 ${summary.total_est_tokens} tokens，`,
    `超标 ${summary.over_limit_count} 个（阈值 ${audit.threshold_chars} 字符）。`,
  ].join("");
}

function toolText(text, structured) {
  return {
    content: [{ type: "text", text }],
    structuredContent: structured,
    isError: false,
  };
}

// ------------------------------------------------------------------- tools

function toolSchemas() {
  return [
    {
      name: "zh_workbench",
      title: "中文工作台",
      description: "打开中文指挥看板：工作区探测、通用 brain 轨迹统计、Token 体检、守护探活与健康检查。",
      inputSchema: {
        type: "object",
        properties: {
          view: { type: "string", enum: ["overview", "traces", "context", "glossary", "ecosystem"], default: "overview" },
          locale: { type: "string", enum: ["auto", "zh-CN", "en"], default: "auto" },
          trace_id: { type: "string", description: "Optional session ID to highlight." },
          workspace_root: { type: "string", description: "覆盖自动探测的工作区根目录。" },
        },
      },
      _meta: WORKBENCH_META,
    },
    {
      name: "zh_workspace_health",
      title: "工作区健康检查",
      description: "只读检查工作区 Markdown 断链与疑似密钥、plugin.json、hooks.json 与 skills 目录。",
      inputSchema: {
        type: "object",
        properties: {
          workspace_root: { type: "string", description: "覆盖自动探测的工作区根目录。" },
        },
      },
    },
    {
      name: "wb_refresh",
      title: "看板刷新",
      description: "仅 App 可调用：重新生成工作台快照。",
      inputSchema: {
        type: "object",
        properties: {
          view: { type: "string" },
          workspace_root: { type: "string" },
        },
      },
      _meta: APP_ONLY_META,
    },
    {
      name: "wb_action",
      title: "看板动作",
      description: "仅 App 可调用：刷新、守护探活、轨迹详情、Token 体检与健康检查。",
      inputSchema: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["refresh", "probe_overlay", "inspect_trace", "context_audit", "health_check"],
            default: "refresh",
          },
          session_id: { type: "string", description: "inspect_trace 使用的会话目录名。" },
          workspace_root: { type: "string" },
          view: { type: "string" },
        },
      },
      _meta: APP_ONLY_META,
    },
    {
      name: "wb_context_audit",
      title: "上下文 Token 体检",
      description: "仅 App 可调用：扫描工作区、插件与内建技能描述字符与 Token 占用，以及 MCP 服务清单。",
      inputSchema: {
        type: "object",
        properties: {
          workspace_root: { type: "string" },
        },
      },
      _meta: APP_ONLY_META,
    },
  ];
}

async function callTool(name, args) {
  const options = args && typeof args === "object" ? args : {};
  if (name === "zh_workbench") {
    const snapshot = await buildSnapshot(options);
    log("INFO", `zh_workbench sessions=${snapshot.trace.stats.sessions_total}`);
    return toolText(snapshotSummary(snapshot), snapshot);
  }
  if (name === "zh_workspace_health") {
    const workspace = pickWorkspace(options.workspace_root);
    const health = await checkWorkspaceHealth(workspace.root);
    return toolText(healthSummary(health), health);
  }
  if (name === "wb_refresh") {
    const snapshot = await buildSnapshot(options);
    return toolText(snapshotSummary(snapshot), snapshot);
  }
  if (name === "wb_context_audit") {
    const workspace = pickWorkspace(options.workspace_root);
    const audit = await buildContextAudit(workspace.root);
    return toolText(auditSummary(audit), audit);
  }
  if (name === "wb_action") {
    const action = typeof options.action === "string" && options.action ? options.action : "refresh";
    if (action === "refresh") {
      const snapshot = await buildSnapshot(options);
      return toolText(snapshotSummary(snapshot), snapshot);
    }
    if (action === "probe_overlay") {
      const overlay = await probeOverlay();
      return toolText(
        `守护端口 ${overlay.port} ${overlay.port_open ? "在线" : "离线"}，目标 ${overlay.targets_count} 个，守护进程 ${overlay.watch_alive ? "存活" : "未运行"}。`,
        overlay,
      );
    }
    if (action === "inspect_trace") {
      const sessionId = typeof options.trace_id === "string" && options.trace_id
        ? options.trace_id
        : (typeof options.session_id === "string" ? options.session_id : "");
      const trace = await scanTrace();
      const session = sessionId
        ? trace.sessions.find((item) => item.id === sessionId || item.path.endsWith(sessionId))
        : trace.sessions[0];
      const payload = {
        generated_at: isoNow(),
        agy_home: trace.agy_home,
        stats: trace.stats,
        trace: session || null,
        session: session || null,
        traces: session ? undefined : trace.sessions,
        sessions: session ? [] : trace.sessions,
        note: session ? "" : "未匹配到指定会话，返回全部会话摘要。",
      };
      return toolText(
        session
          ? `会话 ${session.id}：${session.steps_count} 步，模型 ${session.models.join("、") || "未知"}，输入 ${session.input_tokens} / 输出 ${session.output_tokens} tokens。`
          : "未匹配到指定会话，已返回全部会话摘要。",
        payload,
      );
    }
    if (action === "context_audit") {
      const workspace = pickWorkspace(options.workspace_root);
      const audit = await buildContextAudit(workspace.root);
      return toolText(auditSummary(audit), audit);
    }
    if (action === "health_check") {
      const workspace = pickWorkspace(options.workspace_root);
      const health = await checkWorkspaceHealth(workspace.root);
      return toolText(healthSummary(health), health);
    }
    const error = `未知动作：${action}，可用 refresh、probe_overlay、inspect_trace、context_audit、health_check`;
    return { content: [{ type: "text", text: error }], structuredContent: { error, isError: true }, isError: true };
  }
  throw Object.assign(new Error(`未知工具：${name}`), { code: "UNKNOWN_TOOL" });
}

// ---------------------------------------------------------------- app HTML

const FALLBACK_HTML = [
  "<!doctype html>",
  '<html lang="zh-CN"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  "<title>反重力中文工作台 · ZH Workbench</title>",
  "<style>",
  ":root{color-scheme:dark}body{margin:0;padding:24px;background:#0f1115;color:#e6e8ee;",
  "font:14px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif}",
  "h1{font-size:20px;margin:0 0 4px}p.sub{margin:0 0 18px;color:#8b93a7;font-size:12px}",
  ".grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}",
  ".card{background:#171a21;border:1px solid #242a36;border-radius:10px;padding:14px}",
  ".card h2{margin:0 0 8px;font-size:12px;letter-spacing:.08em;color:#8b93a7;text-transform:uppercase}",
  ".card b{display:block;font-size:20px;font-weight:600}",
  ".card small{color:#8b93a7}",
  "pre{margin-top:18px;padding:14px;background:#12141a;border:1px solid #242a36;border-radius:10px;",
  "overflow:auto;max-height:300px;font-size:12px;color:#aeb6c8}",
  "</style></head><body>",
  "<h1>反重力中文工作台</h1>",
  '<p class="sub">Antigravity Chinese Workbench · 只读本地快照</p>',
  '<div class="grid" id="cards"></div>',
  '<pre id="raw"></pre>',
  "<script>",
  "var S = __INITIAL_SNAPSHOT__;",
  "function num(v){return typeof v==='number'?v:0;}",
  "function card(title,value,hint){var d=document.createElement('div');d.className='card';",
  "var h=document.createElement('h2');h.textContent=title;var b=document.createElement('b');b.textContent=value;",
  "var s=document.createElement('small');s.textContent=hint;d.appendChild(h);d.appendChild(b);d.appendChild(s);return d;}",
  "var host=document.getElementById('cards');",
  "var stats=(S&&S.trace&&S.trace.stats)||{};var audit=(S&&S.context_audit&&S.context_audit.summary)||{};",
  "var health=(S&&S.health)||{};var overlay=(S&&S.overlay)||{};",
  "host.appendChild(card('工作区',(S&&S.workspace&&S.workspace.root)||'-',(S&&S.workspace&&S.workspace.source)||''));",
  "host.appendChild(card('会话 / 步骤',num(stats.sessions_total)+' / '+num(stats.steps_total),'brain 轨迹'));",
  "host.appendChild(card('子代理调用',String(num(stats.subagents_total)),'工具轨迹统计'));",
  "host.appendChild(card('输入 / 输出 Token',num(stats.input_tokens_total)+' / '+num(stats.output_tokens_total),'最近会话合计'));",
  "host.appendChild(card('上下文估算',num(audit.total_est_tokens)+' tokens',(num(audit.over_limit_count))+' 个技能超标'));",
  "host.appendChild(card('MCP 服务',String(num(audit.mcp_servers_count)),'启用与工具数见快照'));",
  "host.appendChild(card('守护端口',String(overlay.port||9333)+(overlay.port_open?' 在线':' 离线'),overlay.watch_alive?'守护进程存活':'守护进程未运行'));",
  "host.appendChild(card('健康检查',health.ok?'通过':'有错误',num(health.md_checked)+' 份 Markdown，断链 '+num((health.link_issues||[]).length)));",
  "document.getElementById('raw').textContent=JSON.stringify(S,null,2);",
  "<\/script></body></html>",
].join("\n");

function injectSnapshot(html, snapshot) {
  if (!html.includes(SNAPSHOT_TOKEN)) return html;
  const payload = JSON.stringify(snapshot).replace(/<\//g, "<\\/").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return html.replace(SNAPSHOT_TOKEN, payload);
}

async function readAppHtml() {
  const file = resolveAppHtml();
  if (!file) return FALLBACK_HTML;
  try {
    return await fsp.readFile(file, "utf8");
  } catch {
    return FALLBACK_HTML;
  }
}

function listResources() {
  return {
    resources: [
      {
        uri: APP_URI,
        name: "反重力中文工作台",
        title: "反重力中文工作台",
        description: "中文指挥看板：工作区探测、轨迹统计、Token 体检、守护探活与健康检查。",
        mimeType: APP_MIME,
        _meta: { ui: { prefersBorder: false } },
      },
    ],
  };
}

// ---------------------------------------------------------------- protocol

function send(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

function captureRoots(params) {
  if (!Array.isArray(params.roots)) return;
  const roots = [];
  for (const entry of params.roots) {
    const root = entry && typeof entry === "object" ? uriToPath(entry.uri) : typeof entry === "string" ? uriToPath(entry) : "";
    if (root && isDirectory(root)) roots.push(root);
  }
  if (roots.length) state.rootsFromInit = roots;
}

async function handleRequest(method, params) {
  if (method === "initialize") {
    captureRoots(params);
    const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
    return {
      protocolVersion: requested || PROTOCOL_VERSION,
      capabilities: { tools: {}, resources: {} },
      serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
    };
  }
  if (method === "ping") return {};
  if (method === "tools/list") return { tools: toolSchemas() };
  if (method === "tools/call") {
    const name = params.name;
    if (typeof name !== "string" || !name) throw Object.assign(new Error("tools/call 缺少 name"), { code: "PARAM" });
    if (!["zh_workbench", "zh_workspace_health", "wb_refresh", "wb_action", "wb_context_audit"].includes(name)) {
      throw Object.assign(new Error(`未知工具：${name}`), { code: "PARAM" });
    }
    const args = params.arguments === undefined ? {} : params.arguments;
    if (!args || typeof args !== "object" || Array.isArray(args)) {
      throw Object.assign(new Error(`工具 ${name} 的 arguments 必须是对象`), { code: "PARAM" });
    }
    return callTool(name, args);
  }
  if (method === "resources/list") return listResources();
  if (method === "resources/templates/list") return { resourceTemplates: [] };
  if (method === "resources/read") {
    if (params.uri !== APP_URI) {
      throw Object.assign(new Error(`未知资源：${params.uri}，本服务器只提供 ${APP_URI}`), { code: "PARAM" });
    }
    const snapshot = await buildSnapshot();
    const html = injectSnapshot(await readAppHtml(), fitSnapshot(snapshot));
    return { contents: [{ uri: APP_URI, mimeType: APP_MIME, text: html }] };
  }
  if (method === "prompts/list") return { prompts: [] };
  throw Object.assign(new Error(`未知方法：${method}`), { code: "METHOD" });
}

async function processPacket(packet) {
  if (!packet || typeof packet !== "object" || Array.isArray(packet)) {
    sendError(null, -32600, "请求必须是 JSON 对象");
    return;
  }
  if (!("id" in packet)) {
    if (packet.method === "notifications/initialized") log("DEBUG", "client initialized");
    return;
  }
  const id = packet.id;
  const method = packet.method;
  if (typeof method !== "string") {
    sendError(id, -32600, "缺少 method 字段");
    return;
  }
  const params = packet.params && typeof packet.params === "object" ? packet.params : {};
  try {
    const result = await handleRequest(method, params);
    sendResult(id, result);
  } catch (error) {
    const code = error && error.code === "METHOD" ? -32601 : error && error.code === "PARAM" ? -32602 : -32603;
    const message = error && error.code ? error.message : `内部错误：${error && error.name ? error.name : "Error"}`;
    log("WARN", `method ${method} failed: ${message}`);
    if (code === -32601) sendError(id, -32601, error.message);
    else if (code === -32602) sendError(id, -32602, error.message);
    else sendError(id, -32603, message);
  }
}

async function processLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  let message;
  try {
    message = JSON.parse(trimmed);
  } catch {
    sendError(null, -32700, "JSON 解析失败");
    return;
  }
  const packets = Array.isArray(message) ? message : [message];
  if (Array.isArray(message) && !packets.length) {
    sendError(null, -32600, "空批次");
    return;
  }
  for (const packet of packets) await processPacket(packet);
}

function parseCli(argv) {
  const cleanVal = (v) => (v && !v.includes("${") ? path.resolve(v) : "");
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--plugin-root" && argv[index + 1]) {
      const r = cleanVal(argv[index + 1]);
      if (r) state.pluginRoot = r;
    } else if (token.startsWith("--plugin-root=")) {
      const r = cleanVal(token.slice("--plugin-root=".length));
      if (r) state.pluginRoot = r;
    } else if (token === "--data-dir" && argv[index + 1]) {
      const d = cleanVal(argv[index + 1]);
      if (d) state.dataDir = d;
    } else if (token.startsWith("--data-dir=")) {
      const d = cleanVal(token.slice("--data-dir=".length));
      if (d) state.dataDir = d;
    } else if (token === "--help" || token === "-h") {
      process.stderr.write("Usage: workbench_mcp.mjs [--plugin-root <dir>] [--data-dir <dir>]\n");
      process.exit(0);
    }
  }
  if (!state.dataDir) {
    const envData = cleanVal(process.env.PLUGIN_DATA || "");
    state.dataDir = envData || path.join(os.tmpdir(), "antigravity-chinese-skill");
  }
}

async function main() {
  parseCli(process.argv.slice(2));
  initLog(state.dataDir);
  log("INFO", `server start pid=${process.pid} version=${SERVER_VERSION}`);

  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  let queue = Promise.resolve();
  rl.on("line", (line) => {
    queue = queue.then(() => processLine(line)).catch((error) => {
      log("ERROR", `line handling failed: ${error && error.name ? error.name : "Error"}`);
    });
  });
  await new Promise((resolve) => rl.on("close", resolve));
  await queue;
  log("INFO", "server stop (stdin closed)");
}

main().then(
  () => {
    process.exitCode = 0;
  },
  (error) => {
    log("ERROR", `fatal: ${error && error.name ? error.name : "Error"}`);
    process.exitCode = 0;
  },
);
