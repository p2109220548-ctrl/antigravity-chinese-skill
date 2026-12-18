#!/usr/bin/env node
/**
 * zh_overlay.mjs - Antigravity 桌面端无侵入中文覆盖引擎 v2.4.0
 *
 * 依赖：仅 Node.js 22 以上自带能力（原生 fetch / 原生 WebSocket / node:child_process），零 npm 依赖。
 * 原理：以 Chrome DevTools Protocol 连接带 --remote-debugging-port 启动的渲染进程，
 *       注入只改写「精确命中词典的界面叶子文本节点与安全界面属性」的轻量运行时。
 *
 * 子命令：
 *   --launch            安全启动桌面端（仅在无进程运行时脱离控制台启动，绝不杀现有进程）并自动附着
 *   --status            检测调试端口是否打开，列出所有可注入页面目标与状态
 *   --attach            连接所有匹配页面并注入汉化运行时
 *   --restore           向所有已注入页面发送还原指令，恢复英文 DOM 与属性并停止观察器
 *   --harvest           只读采集页面中尚未翻译的英文界面标签（不改 DOM，可选 --out 导出 JSON）
 *   --dry-run           校验词典、隔离逻辑与 --harvest 候选过滤，不出网、不连浏览器
 *
 * 可选参数：
 *   --port N            调试端口，默认 9333
 *   --out <file>        配合 --harvest 导出 JSON（不传则只在终端预览）
 *
 * 安全边界：本工具永不结束、永不重启、永不修改 Antigravity 进程或安装目录。
 *           --harvest 仅读取文本与界面属性，绝不写 DOM、不残留全局变量。
 */

import { readFileSync, existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const GLOSSARY_PATH = join(HERE, 'glossary.zh.json');
const DEFAULT_PORT = 9333;
const RUNTIME_VERSION = '2.4.0';
const CDP_TIMEOUT_MS = 12000;
const DEFAULT_WATCH_INTERVAL_MS = 2000;

/** 文本节点 DOM 物理隔离清单：命中任一祖先即整棵子树跳过文本翻译。 */
const BLOCK_SELECTORS = [
  'input',
  'textarea',
  'select',
  'option',
  'optgroup',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="textbox"]',
  '[aria-multiline="true"]',
  '.monaco-editor',
  '.monaco-diff-editor',
  '.xterm',
  '.xterm-screen',
  'pre',
  'code',
  'kbd',
  'samp',
  'var',
  '[data-markdown-root]',
  '[class*="markdown-body"]',
  '[data-testid*="markdown"]',
  '[data-testid*="thinking"]',
  '[data-thinking]',
  '[class*="thinking-block"]',
  '[class*="thought-block"]',
  '[data-testid*="conversation-title"]',
  '[data-testid="conversation-row-sidebar"] span.truncate',
  '[data-testid="session-ref-title"]',
  '[class*="conversation-title"]',
  '[class*="conversationTitle"]',
  '[data-testid*="project-name"]',
  '[class*="project-name"]',
  '[class*="projectName"]',
  '[data-session-title]',
  '[role="log"]',
  '[role="article"]',
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'iframe',
  'math'
];

/** 属性翻译隔离清单：保留 input/textarea 自身以便安全翻译 placeholder 与 aria-label，但严格隔离内容与编辑器区。 */
const ATTR_BLOCK_SELECTORS = [
  '[contenteditable]:not([contenteditable="false"])',
  '.monaco-editor',
  '.monaco-diff-editor',
  '.xterm',
  '.xterm-screen',
  'pre',
  'code',
  '[data-markdown-root]',
  '[class*="markdown-body"]',
  '[data-testid*="markdown"]',
  '[data-testid*="thinking"]',
  '[data-thinking]',
  '[class*="thinking-block"]',
  '[class*="thought-block"]',
  '[data-testid*="conversation-title"]',
  '[data-testid="conversation-row-sidebar"] span.truncate',
  '[data-testid="session-ref-title"]',
  '[class*="conversation-title"]',
  '[class*="conversationTitle"]',
  '[data-testid*="project-name"]',
  '[class*="project-name"]',
  '[class*="projectName"]',
  '[data-session-title]',
  '[role="log"]',
  '[role="article"]',
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'canvas',
  'iframe',
  'math'
];

/* ------------------------------------------------------------------ */
/* 纯函数：命中判定（Node 侧单测与页面运行时共用同一份实现）           */
/* ------------------------------------------------------------------ */

/**
 * 判断一段文本是否应当被替换。
 * 参数全部显式传入，函数体内不引用任何外部变量，便于 toString 后注入页面。
 *
 * @param {string} text 原始文本节点或属性内容
 * @param {{tag:string, blocked:boolean, dict:Object, lowerDict?:Object, preserve:Set<string>, preserveLower?:Set<string>, maxLen:number, maxWords?:number}} opts
 * @returns {{action:'skip'|'translate', reason:string, zh?:string}}
 */
function classify(text, opts) {
  const maxLen = (opts && opts.maxLen) || 240;
  const maxEntryLen = (opts && opts.maxEntryLen) || 500;
  const maxWords = (opts && opts.maxWords) || 45;
  const raw = typeof text === 'string' ? text : '';

  if (!raw || !raw.trim()) {
    return { action: 'skip', reason: 'blank' };
  }
  if (opts && opts.blocked) {
    return { action: 'skip', reason: 'blocked-context' };
  }

  const trimmed = raw.replace(/\s+/g, ' ').trim();

  if (trimmed.length > maxEntryLen) {
    return { action: 'skip', reason: 'too-long' };
  }
  if (opts && opts.preserve && opts.preserve.has(trimmed)) {
    return { action: 'skip', reason: 'preserved' };
  }
  if (/^(https?|file|data|mailto):/i.test(trimmed)) {
    return { action: 'skip', reason: 'url' };
  }
  if (/[/\\][\w.-]+\.(js|ts|tsx|jsx|py|go|rs|java|json|md|css|html|yml|yaml|toml|sh|ps1)\b/.test(trimmed)) {
    return { action: 'skip', reason: 'path' };
  }

  const dict = (opts && opts.dict) || {};

  if (trimmed === 'New' && opts && opts.isNewActionButton) {
    return { action: 'translate', reason: 'context-button', zh: '新建' };
  }

  let zh;
  if (Object.prototype.hasOwnProperty.call(dict, trimmed)) {
    zh = dict[trimmed];
  } else {
    if (trimmed.length > maxLen) {
      return { action: 'skip', reason: 'too-long' };
    }
    if (trimmed.split(/\s+/).length > maxWords) {
      return { action: 'skip', reason: 'sentence' };
    }
    if (
      opts &&
      opts.lowerDict &&
      /[A-Z]/.test(trimmed) &&
      (trimmed.indexOf(' ') !== -1 || /^[A-Z]/.test(trimmed))
    ) {
      const lowKey = trimmed.toLowerCase();
      if (!(opts.preserveLower && opts.preserveLower.has(lowKey)) && Object.prototype.hasOwnProperty.call(opts.lowerDict, lowKey)) {
        zh = opts.lowerDict[lowKey];
      }
    }
    if (zh === undefined) {
      const fmtCompact = function (s) {
        if (/^<\s*1m$/i.test(s)) return '1 分钟内';
        const parts = [];
        const unitMap = { d: '天', h: '小时', m: '分钟', s: '秒' };
        const re = /(\d+)\s*([dhms])/gi;
        let m;
        while ((m = re.exec(s)) !== null) {
          parts.push(m[1] + ' ' + unitMap[m[2].toLowerCase()]);
        }
        return parts.join(' ');
      };
      const fmtLong = function (s) {
        if (/^(?:less than\s+(?:a|1)|<\s*1)\s*minutes?$/i.test(s.trim())) return '1 分钟内';
        const parts = [];
        const unitMap = { day: '天', days: '天', hour: '小时', hours: '小时', minute: '分钟', minutes: '分钟', second: '秒', seconds: '秒' };
        const re = /(\d+)\s+(days?|hours?|minutes?|seconds?)/gi;
        let m;
        while ((m = re.exec(s)) !== null) {
          parts.push(m[1] + ' ' + unitMap[m[2].toLowerCase()]);
        }
        return parts.join(' ');
      };
      const fmtLimit = function (prefix) {
        if (Object.prototype.hasOwnProperty.call(dict, prefix)) return dict[prefix];
        const lm = /^(\d+)\s*([smhd])\s+limit$/i.exec(prefix);
        if (lm) {
          const u = { s: '秒', m: '分钟', h: '小时', d: '天' }[lm[2].toLowerCase()];
          return lm[1] + ' ' + u + '限额';
        }
        return null;
      };

      const limitMatch = /^(\d+)\s*([smhd])\s+limit$/i.exec(trimmed);
      if (limitMatch) {
        const u = { s: '秒', m: '分钟', h: '小时', d: '天' }[limitMatch[2].toLowerCase()];
        zh = limitMatch[1] + ' ' + u + '限额';
      } else {
        const resetMatch = /^Resets in\s+(<\s*1m|\d+d(?:\s+\d+h)?|\d+h(?:\s+\d+m)?|\d+m|\d+s)$/i.exec(trimmed);
        if (resetMatch) {
          const d = fmtCompact(resetMatch[1]);
          if (d) zh = /^<\s*1m$/i.test(resetMatch[1]) ? d + '重置' : d + '后重置';
        } else {
          const combinedMatch = /^(.+?),\s*resets in\s+(<\s*1m|\d+d(?:\s+\d+h)?|\d+h(?:\s+\d+m)?|\d+m|\d+s)$/i.exec(trimmed);
          if (combinedMatch) {
            const pzh = fmtLimit(combinedMatch[1].trim());
            const d = fmtCompact(combinedMatch[2]);
            if (pzh && d) {
              zh = pzh + '，' + (/^<\s*1m$/i.test(combinedMatch[2]) ? d + '重置' : d + '后重置');
            }
          } else {
            const refreshMatch = /^You have used some of your (weekly|daily|monthly|5-hour|5h|\d+-hour|\d+h|\d+-day|\d+d) limit,\s*it will fully refresh in\s+(.+?)\.?$/i.exec(trimmed);
            if (refreshMatch) {
              const kindRaw = refreshMatch[1].toLowerCase();
              let kindZh = '';
              if (kindRaw === 'weekly') kindZh = '每周';
              else if (kindRaw === 'daily') kindZh = '每日';
              else if (kindRaw === 'monthly') kindZh = '每月';
              else {
                const hm = /^(\d+)(?:-hour|h)$/.exec(kindRaw);
                const dm = /^(\d+)(?:-day|d)$/.exec(kindRaw);
                if (hm) kindZh = hm[1] + ' 小时';
                else if (dm) kindZh = dm[1] + ' 天';
              }
              const durZh = fmtLong(refreshMatch[2]);
              if (kindZh && durZh) {
                const needLeadSpace = /^[0-9]/.test(kindZh) ? ' ' : '';
                const head = '你已使用部分' + needLeadSpace + kindZh + '限额，';
                zh = durZh === '1 分钟内'
                  ? head + '将在 1 分钟内完全刷新。'
                  : head + '将于 ' + durZh + '后完全刷新。';
              }
            } else {
              const credMatch = /^Available AI credits:\s*(\d+(?:\.\d+)?)$/i.exec(trimmed);
              if (credMatch) {
                zh = '可用 AI 额度：' + credMatch[1];
              } else {
                const replyMatch = /^(\d+)\s+repl(?:y|ies)$/i.exec(trimmed);
                if (replyMatch) {
                  zh = replyMatch[1] + ' 条回复';
                } else {
                  const agoMatch = /^(\d+)([smhdw])\s+ago$|^(\d+)([hdw])$/i.exec(trimmed);
                  if (agoMatch) {
                    if (agoMatch[3]) { agoMatch[1] = agoMatch[3]; agoMatch[2] = agoMatch[4]; }
 const uAgo = { s: '秒', m: '分钟', h: '小时', d: '天', w: '周' }[agoMatch[2].toLowerCase()];
                    zh = agoMatch[1] + ' ' + uAgo + '前';
                  } else {
                    const taskMatch = /^(\d+)\s+tasks?$/i.exec(trimmed);
                    if (taskMatch) {
                      zh = taskMatch[1] + ' 个任务';
                    } else {
                      const updMatch = /^(\d+)\s+updates?$/i.exec(trimmed);
                      if (updMatch) {
                        zh = updMatch[1] + ' 条更新';
                      } else {
                        const showMoreMatch = /^Show\s+(\d+)\s+More$/.exec(trimmed);
                        if (showMoreMatch) {
                          zh = '展开其余 ' + showMoreMatch[1] + ' 项';
                        } else {
                          const seeAllMatch = /^See all\s*\((\d+)\)$/.exec(trimmed);
                          if (seeAllMatch) {
                            zh = '查看全部 (' + seeAllMatch[1] + ')';
                          } else {
                            const workedMatch = /^Worked for\s+(.+?)(?:\s*[·•]\s*(\d+)\s+updates?)?$/.exec(trimmed);
                            if (workedMatch) {
                              const durText = fmtCompact(workedMatch[1]) || workedMatch[1].trim();
                              zh = '已运行 ' + durText + (workedMatch[2] ? ' · ' + workedMatch[2] + ' 条更新' : '');
                            } else {
                              const thoughtMatch = /^Thought for\s+(<\s*1m|\d+[smhd](?:\s+\d+[smhd])*)$/i.exec(trimmed);
                              if (thoughtMatch) {
                                const durText = fmtCompact(thoughtMatch[1]) || thoughtMatch[1].trim();
                                zh = '已思考 ' + durText;
                              } else {
                                const loadOlderMatch = /^(Load older messages|No more older messages),\s*showing\s+(\d+)\s+of\s+(\d+)$/.exec(trimmed);
                                if (loadOlderMatch) {
                                  const headText = loadOlderMatch[1] === 'Load older messages' ? '加载更早消息' : '已无更多早期消息';
                                  zh = headText + '，当前显示 ' + loadOlderMatch[2] + ' / ' + loadOlderMatch[3];
                                } else {
                                  const noMsgMatch = /^No messages in last\s+(\d+)\s+steps,\s*load older,\s*showing\s+(\d+)\s+of\s+(\d+)$/.exec(trimmed);
                                  if (noMsgMatch) {
                                    zh = '最近 ' + noMsgMatch[1] + ' 步无消息，可加载更早记录，当前显示 ' + noMsgMatch[2] + ' / ' + noMsgMatch[3];
                                  } else {
                                    const modelAriaMatch = /^Select model,\s*current:\s*(.+?)\.\s*Applies to (\/btw and messages sent after this turn|messages sent after this turn)$/.exec(trimmed);
                                    if (modelAriaMatch) {
                                      const scopeZh = modelAriaMatch[2].indexOf('/btw') === 0 ? '对 /btw 与本轮之后发送的消息生效' : '对本轮之后发送的消息生效';
                                      zh = '选择模型，当前：' + modelAriaMatch[1] + '。' + scopeZh;
                                    } else {
                                      const presetAriaMatch = /^Agent permissions preset:\s*(.+?),\s*Permissions cannot be changed while the agent is running$/.exec(trimmed);
                                      if (presetAriaMatch) {
                                        const presetZh = Object.prototype.hasOwnProperty.call(dict, presetAriaMatch[1]) ? dict[presetAriaMatch[1]] : presetAriaMatch[1];
                                        zh = '代理权限预设：' + presetZh + '，代理运行期间不可更改权限';
                                       } else {
                                         const colMatch = /^(Collapse|Expand)\s+(.+)$/.exec(trimmed);
                                         const optMatch = /^(.+?)\s+Options$/.exec(trimmed);
                                         if (colMatch && Object.prototype.hasOwnProperty.call(dict, colMatch[2])) {
                                           zh = (colMatch[1] === 'Collapse' ? '收起' : '展开') + dict[colMatch[2]];
                                         } else if (optMatch && Object.prototype.hasOwnProperty.call(dict, optMatch[1])) {
                                           zh = dict[optMatch[1]] + '选项';
                                         }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  if (zh === undefined) {
    return { action: 'skip', reason: 'no-match' };
  }
  if (typeof zh !== 'string' || !zh.trim() || zh === trimmed) {
    return { action: 'skip', reason: 'noop' };
  }
  return { action: 'translate', reason: 'hit', zh };
}

/**
 * 判断一段文本能否作为 --harvest 的未译英文候选（Node 自检与页面探针共用同一份实现）。
 * 参数全部显式传入，函数体内不引用任何外部变量，便于 toString 后注入页面。
 * 只做判定、不触碰 DOM：返回 harvest 为 true 时由调用方自行汇总。
 *
 * @param {string} text 文本节点或界面属性内容
 * @param {{blocked?:boolean, tag?:string, dict?:Object, lowerDict?:Object, preserve?:Set<string>, preserveLower?:Set<string>, maxLen?:number, maxEntryLen?:number, maxWords?:number}} opts
 * @returns {{harvest:boolean, reason:string}}
 */
function harvestCandidateCheck(text, opts) {
  const o = opts || {};
  const raw = typeof text === 'string' ? text : '';
  const trimmed = raw.replace(/\s+/g, ' ').trim();

  if (!trimmed) return { harvest: false, reason: 'blank' };
  if (o.blocked) return { harvest: false, reason: 'blocked-context' };
  if (trimmed.length < 2) return { harvest: false, reason: 'too-short' };
  const maxEntryLen = o.maxEntryLen || 500;
  if (trimmed.length > maxEntryLen) return { harvest: false, reason: 'too-long' };
  if (/^\d{9,}$/.test(trimmed)) return { harvest: false, reason: 'timestamp' };
  if (/^\d{4}-\d{1,2}-\d{1,2}([ T]\d{1,2}:\d{2})?/.test(trimmed)) return { harvest: false, reason: 'timestamp' };
  if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(trimmed)) return { harvest: false, reason: 'timestamp' };
  if (!/[A-Za-z]/.test(trimmed)) return { harvest: false, reason: 'no-ascii-letter' };
  if (/[\u3400-\u4dbf\u4e00-\u9fff]/.test(trimmed)) return { harvest: false, reason: 'has-cjk' };

  if (/:\/\//.test(trimmed) || /^(?:mailto|data|file|blob):/i.test(trimmed)) return { harvest: false, reason: 'url' };
  if (/^[A-Za-z]:[\\/]/.test(trimmed)) return { harvest: false, reason: 'path' };
  if (/[/\\][\w.-]+\.(js|ts|tsx|jsx|mjs|cjs|py|go|rs|java|json|md|css|scss|html|yml|yaml|toml|sh|ps1|lock|txt|log)\b/.test(trimmed)) return { harvest: false, reason: 'path' };
  if (/^[\w.-]+\.(js|ts|tsx|jsx|mjs|cjs|py|go|rs|java|json|md|css|scss|html|yml|yaml|toml|sh|ps1|lock|txt|log)$/i.test(trimmed)) return { harvest: false, reason: 'path' };
  if (/[\\{}]|=>/.test(trimmed)) return { harvest: false, reason: 'code-expression' };
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) return { harvest: false, reason: 'hash' };
  if (/^(?=[0-9a-f]*[0-9])[0-9a-f]{12,}$/i.test(trimmed)) return { harvest: false, reason: 'hash' };
  if (/^[A-Za-z0-9+/=_-]{32,}$/.test(trimmed)) return { harvest: false, reason: 'hash' };

  if (o.preserve && o.preserve.has(trimmed)) return { harvest: false, reason: 'preserved' };
  if (o.preserveLower && o.preserveLower.has(trimmed.toLowerCase())) return { harvest: false, reason: 'preserved' };

  const verdict = classify(trimmed, {
    tag: o.tag || 'span',
    blocked: false,
    isNewActionButton: false,
    dict: o.dict || {},
    lowerDict: o.lowerDict || null,
    preserve: o.preserve || null,
    preserveLower: o.preserveLower || null,
    maxLen: o.maxLen || 240,
    maxEntryLen: maxEntryLen,
    maxWords: o.maxWords || 45
  });
  if (verdict.action === 'translate') return { harvest: false, reason: 'already-covered' };
  if (verdict.reason === 'too-long' || verdict.reason === 'sentence') return { harvest: false, reason: verdict.reason };
  return { harvest: true, reason: 'candidate' };
}

/* ------------------------------------------------------------------ */
/* 词典加载与校验                                                      */
/* ------------------------------------------------------------------ */

function loadGlossary(file) {
  const raw = readFileSync(file, 'utf8');
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (err) {
    throw new Error('词典 JSON 解析失败：' + err.message);
  }
  if (!doc || !Array.isArray(doc.entries)) {
    throw new Error('词典缺少 entries 数组');
  }
  const meta = doc.meta || {};
  const preserve = Array.isArray(doc.preserve) ? doc.preserve.slice() : [];
  const preserveLower = preserve.map((item) => String(item).toLowerCase());
  const dict = Object.create(null);
  const lowerDict = Object.create(null);
  for (const item of doc.entries) {
    if (item && typeof item.en === 'string') {
      dict[item.en] = item.zh;
      if (/[A-Z]/.test(item.en) && (item.en.indexOf(' ') !== -1 || /^[A-Z]/.test(item.en))) {
        const low = item.en.toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(lowerDict, low)) {
          lowerDict[low] = item.zh;
        }
      }
    }
  }
  return {
    doc,
    meta,
    preserve,
    preserveSet: new Set(preserve),
    preserveLowerSet: new Set(preserveLower),
    dict,
    lowerDict,
    maxLen: Number(meta.maxTextLength) > 0 ? Number(meta.maxTextLength) : 240,
    maxEntryLen: Number(meta.maxEntryLength) > 0 ? Number(meta.maxEntryLength) : 500,
    maxWords: Number(meta.maxWords) > 0 ? Number(meta.maxWords) : 45
  };
}

function validateGlossary(model) {
  const errors = [];
  const warnings = [];
  const entries = model.doc.entries;
  const seenEn = new Map();
  const zhOwners = new Map();
  const cats = {};

  for (let i = 0; i < entries.length; i += 1) {
    const item = entries[i] || {};
    const where = '条目 #' + (i + 1);
    if (typeof item.en !== 'string' || !item.en.trim()) {
      errors.push(where + ' 的 en 为空');
      continue;
    }
    if (typeof item.zh !== 'string' || !item.zh.trim()) {
      errors.push(where + ' (' + item.en + ') 的 zh 为空');
      continue;
    }
    if (item.en !== item.en.trim()) {
      errors.push(where + ' 的 en 含首尾空白');
    }
    if (item.en.length > model.maxEntryLen) {
      errors.push(where + ' 的 en 超过 ' + model.maxEntryLen + ' 字符上限');
    }
    if (seenEn.has(item.en)) {
      errors.push('英文重复：' + item.en + '（首次在第 ' + seenEn.get(item.en) + ' 条）');
    } else {
      seenEn.set(item.en, i + 1);
    }
    if (model.preserveSet.has(item.en)) {
      errors.push('保留词被翻译：' + item.en);
    }
    if (/[<>]/.test(item.zh)) {
      errors.push(where + ' 的 zh 含尖括号，可能被当作 HTML');
    }
    if (zhOwners.has(item.zh) && zhOwners.get(item.zh) !== item.en) {
      if (zhOwners.get(item.zh).toLowerCase() !== item.en.toLowerCase()) {
        warnings.push('同一译文多处使用：' + item.zh + '（' + zhOwners.get(item.zh) + ' / ' + item.en + '）');
      }
    } else if (!zhOwners.has(item.zh)) {
      zhOwners.set(item.zh, item.en);
    }
    cats[item.cat || 'uncategorized'] = (cats[item.cat || 'uncategorized'] || 0) + 1;
  }

  if (seenEn.size < 180) {
    errors.push('词条总数 ' + seenEn.size + ' 低于 180 条下限');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    total: seenEn.size,
    categories: cats
  };
}

/* ------------------------------------------------------------------ */
/* 隔离逻辑用例（不依赖 DOM，验证 classify 的判定分支）                */
/* ------------------------------------------------------------------ */

function buildIsolationCases(model) {
  const base = {
    tag: 'span',
    blocked: false,
    dict: model.dict,
    lowerDict: model.lowerDict,
    preserve: model.preserveSet,
    preserveLower: model.preserveLowerSet,
    maxLen: model.maxLen,
    maxEntryLen: model.maxEntryLen,
    maxWords: model.maxWords
  };

  return [
    {
      name: '普通界面标签命中',
      input: { text: 'New Conversation', opts: base },
      expect: { action: 'translate', zh: '新建会话' }
    },
    {
      name: '输入框内同词被隔离',
      input: { text: 'Settings', opts: Object.assign({}, base, { tag: 'input', blocked: true }) },
      expect: { action: 'skip', reason: 'blocked-context' }
    },
    {
      name: '编辑器内同词被隔离',
      input: { text: 'Proceed', opts: Object.assign({}, base, { blocked: true }) },
      expect: { action: 'skip', reason: 'blocked-context' }
    },
    {
      name: '空白节点跳过',
      input: { text: '   \n\t ', opts: base },
      expect: { action: 'skip', reason: 'blank' }
    },
    {
      name: '品牌名保留',
      input: { text: 'Gemini Flash', opts: base },
      expect: { action: 'skip', reason: 'preserved' }
    },
    {
      name: '思考档位保留',
      input: { text: 'Low', opts: base },
      expect: { action: 'skip', reason: 'preserved' }
    },
    {
      name: '按键标签保留',
      input: { text: 'Ctrl+Enter', opts: base },
      expect: { action: 'skip', reason: 'preserved' }
    },
    {
      name: '链接跳过',
      input: { text: 'https://antigravity.google/docs', opts: base },
      expect: { action: 'skip', reason: 'url' }
    },
    {
      name: '文件路径跳过',
      input: { text: 'src/main.js', opts: base },
      expect: { action: 'skip', reason: 'path' }
    },
    {
      name: '超长文本跳过',
      input: { text: 'Settings '.repeat(40).trim(), opts: base },
      expect: { action: 'skip', reason: 'too-long' }
    },
    {
      name: '长句跳过',
      input: {
        text: 'to be or not to be that is the question '.repeat(6).trim(),
        opts: base
      },
      expect: { action: 'skip', reason: 'sentence' }
    },
    {
      name: '未收录文本不猜',
      input: { text: 'Quantum Foam Layer', opts: base },
      expect: { action: 'skip', reason: 'no-match' }
    },
    {
      name: '已中文文本不再处理',
      input: { text: '设置', opts: base },
      expect: { action: 'skip', reason: 'no-match' }
    },
    {
      name: '首尾空白词命中',
      input: { text: '  Proceed  ', opts: base },
      expect: { action: 'translate', zh: '继续' }
    },
    {
      name: '权限按钮命中',
      input: { text: 'Always Allow', opts: base },
      expect: { action: 'translate', zh: '始终允许' }
    },
    {
      name: '本地权限与设置长说明命中',
      input: {
        text: 'Controls whether terminal commands require your approval before running. Note: A change to this setting will only apply to new messages sent to the agent. In-progress responses will use the previous setting value.',
        opts: base
      },
      expect: { action: 'translate' }
    },
    {
      name: '大小写兜底命中',
      input: { text: 'Permission preset', opts: base },
      expect: { action: 'translate', zh: '权限预设' }
    },
    {
      name: '全大写保留词不被大小写兜底误译',
      input: { text: 'HIGH', opts: base },
      expect: { action: 'skip', reason: 'no-match' }
    },
    {
      name: '纠偏译名命中（Browser Use）',
      input: { text: 'Browser Use', opts: base },
      expect: { action: 'translate', zh: '浏览器操作' }
    },
    {
      name: '纠偏译名命中（Outside of Project）',
      input: { text: 'Outside of Project', opts: base },
      expect: { action: 'translate', zh: '独立会话' }
    },
    {
      name: '模型徽标 New 译为新',
      input: { text: 'New', opts: base },
      expect: { action: 'translate', zh: '新' }
    },
    {
      name: '新建按钮 New 上下文译为新建',
      input: { text: 'New', opts: Object.assign({}, base, { isNewActionButton: true }) },
      expect: { action: 'translate', zh: '新建' }
    },
    {
      name: '用量百分比剩余顺序修正',
      input: { text: '% left', opts: base },
      expect: { action: 'translate', zh: '% 剩余' }
    },
    {
      name: '动态小时限额与重置倒计时',
      input: { text: '5h limit', opts: base },
      expect: { action: 'translate', zh: '5 小时限额' }
    },
    {
      name: '动态重置时间命中',
      input: { text: 'Resets in 6d 17h', opts: base },
      expect: { action: 'translate', zh: '6 天 17 小时后重置' }
    },
    {
      name: '组合限额与重置时间命中',
      input: { text: 'Weekly limit, resets in 6d 17h', opts: base },
      expect: { action: 'translate', zh: '每周限额，6 天 17 小时后重置' }
    },
    {
      name: '设置页用量刷新说明命中',
      input: {
        text: 'You have used some of your 5-hour limit, it will fully refresh in 4 hours, 8 minutes.',
        opts: base
      },
      expect: { action: 'translate', zh: '你已使用部分 5 小时限额，将于 4 小时 8 分钟后完全刷新。' }
    },
    {
      name: '模型标签与 Google 日历命中',
      input: { text: 'Leaving Soon', opts: base },
      expect: { action: 'translate', zh: '即将下线' }
    },
    {
      name: '插件市场长简介精确命中',
      input: {
        text: 'Build applications and shell workflows with the Gemini Interactions API, Decisions API, Live API, Genie 4 interactive worlds, and Gemini API CLI, including text, image, video, speech, and music generation, managed agents, and real-time multimodal streaming.',
        opts: base
      },
      expect: { action: 'translate' }
    },
    {
      name: '2.39.0 思考档位 Extra High 保留原文',
      input: { text: 'Extra High', opts: base },
      expect: { action: 'skip', reason: 'preserved' }
    },
    {
      name: '2.39.0 消息框占位文案命中',
      input: { text: 'Ask anything, @ to mention, / for actions', opts: base },
      expect: { action: 'translate' }
    },
    {
      name: '2.39.0 动态运行耗时与更新条数',
      input: { text: 'Worked for 1m 20s · 3 updates', opts: base },
      expect: { action: 'translate', zh: '已运行 1 分钟 20 秒 · 3 条更新' }
    },
    {
      name: '2.39.0 侧栏折叠按钮 Show N More',
      input: { text: 'Show 11 More', opts: base },
      expect: { action: 'translate', zh: '展开其余 11 项' }
    },
    {
      name: '2.39.0 任务计数与相对时间',
      input: { text: '1 task', opts: base },
      expect: { action: 'translate', zh: '1 个任务' }
    },
    {
      name: '2.39.0 相对时间 3m ago',
      input: { text: '3m ago', opts: base },
      expect: { action: 'translate', zh: '3 分钟前' }
    },
    {
      name: '2.39.0 加载更早消息提示',
      input: { text: 'No more older messages, showing 121 of 121', opts: base },
      expect: { action: 'translate', zh: '已无更多早期消息，当前显示 121 / 121' }
    },
    {
      name: '2.39.0 模型选择器无障碍标签',
      input: {
        text: 'Select model, current: Gemini 4 Hydrogen Extra High. Applies to /btw and messages sent after this turn',
        opts: base
      },
      expect: {
        action: 'translate',
        zh: '选择模型，当前：Gemini 4 Hydrogen Extra High。对 /btw 与本轮之后发送的消息生效'
      }
    },
    {
      name: '2.39.0 思考耗时折行标签',
      input: { text: 'Thought for 8s', opts: base },
      expect: { action: 'translate', zh: '已思考 8 秒' }
    },
    {
      name: '2.42.0 分组设置 Preferences 命中',
      input: { text: 'Preferences', opts: base },
      expect: { action: 'translate', zh: '偏好设置' }
    },
    {
      name: '2.42.0 动态折叠 Collapse Preferences 命中',
      input: { text: 'Collapse Preferences', opts: base },
      expect: { action: 'translate', zh: '收起偏好设置' }
    },
    {
      name: '2.42.0 插件待审与 MCP 工具参数命中',
      input: { text: 'Show tool arguments', opts: base },
      expect: { action: 'translate', zh: '显示工具参数' }
    },
    {
      name: '2.42.0 插件待审徽标命中',
      input: { text: 'Needs review', opts: base },
      expect: { action: 'translate', zh: '待审阅' }
    },
    {
      name: '2.42.0 新模型 Gemini Helium 保留原文',
      input: { text: 'Gemini Helium', opts: base },
      expect: { action: 'skip', reason: 'preserved' }
    },
    {
      name: '2.41.1 无 ago 后缀相对时间 5d',
      input: { text: '5d', opts: base },
      expect: { action: 'translate', zh: '5 天前' }
    }
  ];
}

function runIsolationCases(model) {
  const cases = buildIsolationCases(model);
  const rows = [];
  let failed = 0;

  for (const item of cases) {
    const got = classify(item.input.text, item.input.opts);
    const okAction = got.action === item.expect.action;
    const okDetail = item.expect.zh
      ? got.zh === item.expect.zh
      : item.expect.reason
        ? got.reason === item.expect.reason
        : true;
    const ok = okAction && okDetail;
    if (!ok) {
      failed += 1;
    }
    rows.push({
      name: item.name,
      ok,
      got: got.action + '/' + (got.zh || got.reason || '-')
    });
  }
  return { rows, failed, total: rows.length };
}

/* ------------------------------------------------------------------ */
/* --harvest 候选过滤自检（Node 侧离线验证隔离与过滤分支）             */
/* ------------------------------------------------------------------ */

/** --harvest 必须保持 0 捕获的隔离面，与 BLOCK_SELECTORS / ATTR_BLOCK_SELECTORS 对齐。 */
const HARVEST_BLOCK_ZONES = [
  '.monaco-editor',
  '[data-markdown-root]',
  '[data-testid*="thinking"]',
  '[data-testid*="conversation-title"]',
  'input',
  'textarea',
  'pre',
  'code'
];

function buildHarvestCases(model) {
  const base = {
    tag: 'span',
    blocked: false,
    dict: model.dict,
    lowerDict: model.lowerDict,
    preserve: model.preserveSet,
    preserveLower: model.preserveLowerSet,
    maxLen: model.maxLen,
    maxEntryLen: model.maxEntryLen,
    maxWords: model.maxWords
  };
  const blockedOpts = (tag) => Object.assign({}, base, { tag: tag, blocked: true });
  const cases = [];

  const zoneSamples = [
    ['.monaco-editor', 'div', 'Open Settings'],
    ['[data-markdown-root]', 'div', 'Export Transcript'],
    ['[data-testid*="thinking"]', 'div', 'Deep Reasoning Mode'],
    ['[data-testid*="conversation-title"]', 'span', 'Quarterly Report Chat'],
    ['input', 'input', 'Search files'],
    ['textarea', 'textarea', 'Describe your task'],
    ['pre', 'pre', 'const total = items.length'],
    ['code', 'code', 'npm run build']
  ];
  for (const item of zoneSamples) {
    cases.push({
      name: '隔离区 ' + item[0] + ' 文本 0 捕获',
      zone: item[0],
      input: { text: item[2], opts: blockedOpts(item[1]) },
      expect: { harvest: false, reason: 'blocked-context' }
    });
  }

  cases.push(
    { name: '非隔离未译按钮正常捕获', input: { text: 'Quantum Foam Layer', opts: Object.assign({}, base, { tag: 'button' }) }, expect: { harvest: true, reason: 'candidate' } },
    { name: '非隔离未译属性候选捕获', input: { text: 'Reveal inspector panel', opts: Object.assign({}, base, { tag: 'button' }) }, expect: { harvest: true, reason: 'candidate' } },
    { name: '保留词不误采（品牌）', input: { text: 'Gemini Flash', opts: base }, expect: { harvest: false, reason: 'preserved' } },
    { name: '保留词不误采（档位）', input: { text: 'Low', opts: base }, expect: { harvest: false, reason: 'preserved' } },
    { name: '已译词不误采', input: { text: 'New Conversation', opts: base }, expect: { harvest: false, reason: 'already-covered' } },
    { name: '已译动态模板不误采', input: { text: 'Worked for 1m 20s · 3 updates', opts: base }, expect: { harvest: false, reason: 'already-covered' } },
    { name: '中文文本跳过', input: { text: '设置', opts: base }, expect: { harvest: false, reason: 'no-ascii-letter' } },
    { name: 'URL 跳过', input: { text: 'https://antigravity.google/docs', opts: base }, expect: { harvest: false, reason: 'url' } },
    { name: 'Windows 路径跳过', input: { text: 'C:\\Users\\me\\app.js', opts: base }, expect: { harvest: false, reason: 'path' } },
    { name: '十六进制哈希跳过', input: { text: '9f2c1ab34d5e6f70', opts: base }, expect: { harvest: false, reason: 'hash' } },
    { name: '时间戳跳过', input: { text: '2026-12-12 19:44', opts: base }, expect: { harvest: false, reason: 'timestamp' } },
    { name: '代码表达式跳过', input: { text: 'total = items.map(x => x.id)', opts: base }, expect: { harvest: false, reason: 'code-expression' } },
    { name: '单字符过短跳过', input: { text: 'x', opts: base }, expect: { harvest: false, reason: 'too-short' } }
  );
  return cases;
}

function runHarvestCases(model) {
  const cases = buildHarvestCases(model);
  const rows = [];
  const blockedCapture = [];
  let failed = 0;

  for (const item of cases) {
    const got = harvestCandidateCheck(item.input.text, item.input.opts);
    const okHarvest = got.harvest === item.expect.harvest;
    const okReason = item.expect.reason ? got.reason === item.expect.reason : true;
    const ok = okHarvest && okReason;
    if (!ok) {
      failed += 1;
    }
    if (item.zone && got.harvest) {
      blockedCapture.push(item.zone);
    }
    rows.push({ name: item.name, ok, got: String(got.harvest) + '/' + got.reason });
  }
  return { rows, failed, total: rows.length, blockedCapture };
}

function checkHarvestZoneCoverage() {
  const textJoined = BLOCK_SELECTORS.join(',');
  const attrJoined = ATTR_BLOCK_SELECTORS.join(',');
  const missingText = HARVEST_BLOCK_ZONES.filter((sel) => textJoined.indexOf(sel) === -1);
  const attrZones = HARVEST_BLOCK_ZONES.filter((sel) => sel !== 'input' && sel !== 'textarea');
  const missingAttr = attrZones.filter((sel) => attrJoined.indexOf(sel) === -1);
  return {
    ok: missingText.length === 0 && missingAttr.length === 0,
    missingText,
    missingAttr,
    attrCount: attrZones.length
  };
}

function checkBlockSelectorCoverage() {
  const required = [
    'input',
    'textarea',
    'contenteditable',
    '.monaco-editor',
    '.xterm',
    'pre',
    'code',
    '[data-markdown-root]',
    'thinking',
    'conversation-title',
    'conversation-row-sidebar',
    'project-name'
  ];
  const joined = BLOCK_SELECTORS.join(',');
  const missing = required.filter((token) => joined.indexOf(token) === -1);
  return { ok: missing.length === 0, missing };
}

/* ------------------------------------------------------------------ */
/* 页面运行时源码                                                      */
/* ------------------------------------------------------------------ */

function runtimeSource(model) {
  const payload = {
    dict: model.dict,
    lowerDict: model.lowerDict,
    preserve: model.preserve,
    preserveLower: Array.from(model.preserveLowerSet),
    maxLen: model.maxLen,
    maxEntryLen: model.maxEntryLen,
    maxWords: model.maxWords,
    block: BLOCK_SELECTORS,
    attrBlock: ATTR_BLOCK_SELECTORS,
    version: RUNTIME_VERSION
  };

  return (
    '(function () {\n' +
    '  "use strict";\n' +
    '  var KEY = "__agyZhDs";\n' +
    '  var DICT = ' + JSON.stringify(payload.dict) + ';\n' +
    '  var LOWER_DICT = ' + JSON.stringify(payload.lowerDict) + ';\n' +
    '  var PRESERVE = new Set(' + JSON.stringify(payload.preserve) + ');\n' +
    '  var PRESERVE_LOWER = new Set(' + JSON.stringify(payload.preserveLower) + ');\n' +
    '  var MAXLEN = ' + JSON.stringify(payload.maxLen) + ';\n' +
    '  var MAXENTRYLEN = ' + JSON.stringify(payload.maxEntryLen) + ';\n' +
    '  var MAXWORDS = ' + JSON.stringify(payload.maxWords) + ';\n' +
    '  var VERSION = ' + JSON.stringify(payload.version) + ';\n' +
    '  var BLOCK = ' + JSON.stringify(payload.block) + ';\n' +
    '  var ATTR_BLOCK = ' + JSON.stringify(payload.attrBlock) + ';\n' +
    '  var classify = ' + classify.toString() + ';\n' +
    '  var BLOCK_SELECTOR = BLOCK.join(",");\n' +
    '  var ATTR_BLOCK_SELECTOR = ATTR_BLOCK.join(",");\n' +
    '  var originals = new WeakMap();\n' +
    '  var written = new WeakMap();\n' +
    '  var touched = new Set();\n' +
    '  var attrOriginals = new WeakMap();\n' +
    '  var attrWritten = new WeakMap();\n' +
    '  var touchedAttrs = new Set();\n' +
    '  var pending = new Set();\n' +
    '  var observer = null;\n' +
    '  var scheduled = false;\n' +
    '  var lastFlush = 0;\n' +
    '  var counters = { translated: 0, attrTranslated: 0, scanned: 0, skipped: 0, passes: 0 };\n' +
    '\n' +
    '  if (window[KEY] && typeof window[KEY].restore === "function") {\n' +
    '    try { window[KEY].restore(); } catch (e) { /* 旧运行时常已失效 */ }\n' +
    '  }\n' +
    '\n' +
    '  function isBlocked(el) {\n' +
    '    if (!el || el.nodeType !== 1) return false;\n' +
    '    try { return el.closest(BLOCK_SELECTOR) !== null; } catch (e) { return false; }\n' +
    '  }\n' +
    '\n' +
    '  function isAttrBlocked(el) {\n' +
    '    if (!el || el.nodeType !== 1) return false;\n' +
    '    try { return el.closest(ATTR_BLOCK_SELECTOR) !== null; } catch (e) { return false; }\n' +
    '  }\n' +
    '\n' +
    '  function classifyOpts(tag, blocked, isNewActionButton) {\n' +
    '    return {\n' +
    '      tag: tag,\n' +
    '      blocked: blocked,\n' +
    '      isNewActionButton: !!isNewActionButton,\n' +
    '      dict: DICT,\n' +
    '      lowerDict: LOWER_DICT,\n' +
    '      preserve: PRESERVE,\n' +
    '      preserveLower: PRESERVE_LOWER,\n' +
    '      maxLen: MAXLEN,\n' +
    '      maxEntryLen: MAXENTRYLEN,\n' +
    '      maxWords: MAXWORDS\n' +
    '    };\n' +
    '  }\n' +
    '\n' +
    '  function translateNode(node) {\n' +
    '    if (!node || node.nodeType !== 3) return false;\n' +
    '    if (originals.has(node)) return false;\n' +
    '    var parent = node.parentNode;\n' +
    '    if (!parent || parent.nodeType !== 1) return false;\n' +
    '    var tag = parent.nodeName ? parent.nodeName.toLowerCase() : "";\n' +
    '    if (tag === "script" || tag === "style" || tag === "noscript" || tag === "title") return false;\n' +
    '    var raw = node.nodeValue || "";\n' +
    '    var isNewActionButton = false;\n' +
    '    if (raw.trim() === "New" && parent.closest) {\n' +
    '      try { isNewActionButton = parent.closest("button[data-testid=\\"sidecar-new-button\\"]") !== null; } catch (e) { isNewActionButton = false; }\n' +
    '    }\n' +
    '    var verdict = classify(raw, classifyOpts(tag, isBlocked(parent), isNewActionButton));\n' +
    '    counters.scanned += 1;\n' +
    '    if (verdict.action !== "translate") {\n' +
    '      counters.skipped += 1;\n' +
    '      return false;\n' +
    '    }\n' +
    '    var lead = (raw.match(/^\\s*/) || [""])[0];\n' +
    '    var tail = (raw.match(/\\s*$/) || [""])[0];\n' +
    '    originals.set(node, raw);\n' +
    '    touched.add(node);\n' +
    '    node.nodeValue = lead + verdict.zh + tail;\n' +
    '    written.set(node, node.nodeValue);\n' +
    '    counters.translated += 1;\n' +
    '    return true;\n' +
    '  }\n' +
    '\n' +
    '  function translateOneAttr(el, attrName) {\n' +
    '    if (!el || !el.hasAttribute || !el.hasAttribute(attrName)) return false;\n' +
    '    var origMap = attrOriginals.get(el);\n' +
    '    if (origMap && Object.prototype.hasOwnProperty.call(origMap, attrName)) return false;\n' +
    '    var raw = el.getAttribute(attrName) || "";\n' +
    '    var tag = el.nodeName ? el.nodeName.toLowerCase() : "";\n' +
    '    var verdict = classify(raw, classifyOpts(tag, false));\n' +
    '    if (verdict.action !== "translate") return false;\n' +
    '    if (!origMap) { origMap = Object.create(null); attrOriginals.set(el, origMap); }\n' +
    '    origMap[attrName] = raw;\n' +
    '    var wMap = attrWritten.get(el);\n' +
    '    if (!wMap) { wMap = Object.create(null); attrWritten.set(el, wMap); }\n' +
    '    wMap[attrName] = verdict.zh;\n' +
    '    touchedAttrs.add(el);\n' +
    '    el.setAttribute(attrName, verdict.zh);\n' +
    '    counters.attrTranslated += 1;\n' +
    '    return true;\n' +
    '  }\n' +
    '\n' +
    '  function translateElementAttrs(el) {\n' +
    '    if (!el || el.nodeType !== 1) return 0;\n' +
    '    if (isAttrBlocked(el)) return 0;\n' +
    '    var tag = el.nodeName ? el.nodeName.toLowerCase() : "";\n' +
    '    var count = 0;\n' +
    '    if (tag === "input" || tag === "textarea") {\n' +
    '      if (translateOneAttr(el, "placeholder")) count += 1;\n' +
    '      if (translateOneAttr(el, "aria-label")) count += 1;\n' +
    '      return count;\n' +
    '    }\n' +
    '    if (translateOneAttr(el, "placeholder")) count += 1;\n' +
    '    if (translateOneAttr(el, "title")) count += 1;\n' +
    '    if (translateOneAttr(el, "aria-label")) count += 1;\n' +
    '    return count;\n' +
    '  }\n' +
    '\n' +
    '  function walk(root) {\n' +
    '    if (!root) return 0;\n' +
    '    var count = 0;\n' +
    '    if (root.nodeType === 3) {\n' +
    '      return translateNode(root) ? 1 : 0;\n' +
    '    }\n' +
    '    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return 0;\n' +
    '    if (root.nodeType === 1) {\n' +
    '      count += translateElementAttrs(root);\n' +
    '    }\n' +
    '    var elWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null);\n' +
    '    var el = elWalker.nextNode();\n' +
    '    while (el) {\n' +
    '      count += translateElementAttrs(el);\n' +
    '      el = elWalker.nextNode();\n' +
    '    }\n' +
    '    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);\n' +
    '    var node = walker.nextNode();\n' +
    '    while (node) {\n' +
    '      if (translateNode(node)) count += 1;\n' +
    '      node = walker.nextNode();\n' +
    '    }\n' +
    '    return count;\n' +
    '  }\n' +
    '\n' +
    '  function flush() {\n' +
    '    scheduled = false;\n' +
    '    lastFlush = Date.now();\n' +
    '    counters.passes += 1;\n' +
    '    var roots = pending;\n' +
    '    pending = new Set();\n' +
    '    roots.forEach(function (root) {\n' +
    '      if (!root || !root.isConnected) return;\n' +
    '      try { walk(root); } catch (e) { /* 单节点失败不影响整轮 */ }\n' +
    '    });\n' +
    '  }\n' +
    '\n' +
    '  function schedule() {\n' +
    '    if (scheduled) return;\n' +
    '    scheduled = true;\n' +
    '    queueMicrotask(function () {\n' +
    '      var wait = 50 - (Date.now() - lastFlush);\n' +
    '      if (wait > 0) {\n' +
    '        setTimeout(flush, wait);\n' +
    '        return;\n' +
    '      }\n' +
    '      flush();\n' +
    '    });\n' +
    '  }\n' +
    '\n' +
    '  function onMutations(records) {\n' +
    '    var dirty = false;\n' +
    '    for (var i = 0; i < records.length; i += 1) {\n' +
    '      var rec = records[i];\n' +
    '      if (rec.type === "characterData") {\n' +
    '        var target = rec.target;\n' +
    '        if (written.get(target) === target.nodeValue) continue;\n' +
    '        if (originals.has(target)) {\n' +
    '          originals["delete"](target);\n' +
    '          touched["delete"](target);\n' +
    '        }\n' +
    '        pending.add(target);\n' +
    '        dirty = true;\n' +
    '        continue;\n' +
    '      }\n' +
    '      if (rec.type === "attributes" && rec.attributeName) {\n' +
    '        var el = rec.target;\n' +
    '        var wMap = attrWritten.get(el);\n' +
    '        if (wMap && wMap[rec.attributeName] === el.getAttribute(rec.attributeName)) continue;\n' +
    '        var origMap = attrOriginals.get(el);\n' +
    '        if (origMap && Object.prototype.hasOwnProperty.call(origMap, rec.attributeName)) {\n' +
    '          delete origMap[rec.attributeName];\n' +
    '        }\n' +
    '        pending.add(el);\n' +
    '        dirty = true;\n' +
    '        continue;\n' +
    '      }\n' +
    '      for (var j = 0; j < rec.addedNodes.length; j += 1) {\n' +
    '        pending.add(rec.addedNodes[j]);\n' +
    '        dirty = true;\n' +
    '      }\n' +
    '    }\n' +
    '    if (dirty) schedule();\n' +
    '  }\n' +
    '\n' +
    '  function restore() {\n' +
    '    if (observer) {\n' +
    '      observer.disconnect();\n' +
    '      observer = null;\n' +
    '    }\n' +
    '    var n = 0;\n' +
    '    touched.forEach(function (node) {\n' +
    '      var orig = originals.get(node);\n' +
    '      if (typeof orig === "string" && node.isConnected) {\n' +
    '        node.nodeValue = orig;\n' +
    '        n += 1;\n' +
    '      }\n' +
    '    });\n' +
    '    var m = 0;\n' +
    '    touchedAttrs.forEach(function (el) {\n' +
    '      var origMap = attrOriginals.get(el);\n' +
    '      if (!origMap || !el.isConnected) return;\n' +
    '      for (var attr in origMap) {\n' +
    '        if (Object.prototype.hasOwnProperty.call(origMap, attr)) {\n' +
    '          el.setAttribute(attr, origMap[attr]);\n' +
    '          m += 1;\n' +
    '        }\n' +
    '      }\n' +
    '    });\n' +
    '    touched.clear();\n' +
    '    touchedAttrs.clear();\n' +
    '    pending.clear();\n' +
    '    counters.translated = 0;\n' +
    '    counters.attrTranslated = 0;\n' +
    '    try { delete window[KEY]; } catch (e) { window[KEY] = undefined; }\n' +
    '    return { ok: true, restored: n, restoredAttrs: m, version: VERSION };\n' +
    '  }\n' +
    '\n' +
    '  function stats() {\n' +
    '    return {\n' +
    '      ok: true,\n' +
    '      version: VERSION,\n' +
    '      installed: !!observer,\n' +
    '      dictSize: Object.keys(DICT).length,\n' +
    '      translated: counters.translated,\n' +
    '      attrTranslated: counters.attrTranslated,\n' +
    '      scanned: counters.scanned,\n' +
    '      skipped: counters.skipped,\n' +
    '      passes: counters.passes,\n' +
    '      tracking: touched.size\n' +
    '    };\n' +
    '  }\n' +
    '\n' +
    '  function boot() {\n' +
    '    if (!document.body) {\n' +
    '      document.addEventListener("DOMContentLoaded", boot, { once: true });\n' +
    '      return;\n' +
    '    }\n' +
    '    walk(document.body);\n' +
    '    observer = new MutationObserver(onMutations);\n' +
    '    observer.observe(document.body, {\n' +
    '      childList: true,\n' +
    '      subtree: true,\n' +
    '      characterData: true,\n' +
    '      attributes: true,\n' +
    '      attributeFilter: ["placeholder", "title", "aria-label"]\n' +
    '    });\n' +
    '    window[KEY] = { installed: true, version: VERSION, restore: restore, stats: stats, rescan: function () { return walk(document.body); } };\n' +
    '  }\n' +
    '\n' +
    '  boot();\n' +
    '  return stats();\n' +
    '})()'
  );
}

/**
 * 构造 --harvest 只读页面探针源码。
 * 探针只读文本节点与 placeholder/title/aria-label，命中隔离区直接跳过；
 * 全程不写 DOM、不读写 window.__agyZhDs，除局部变量外不残留任何全局状态。
 */
function harvestSource(model) {
  const payload = {
    dict: model.dict,
    lowerDict: model.lowerDict,
    preserve: model.preserve,
    preserveLower: Array.from(model.preserveLowerSet),
    maxLen: model.maxLen,
    maxEntryLen: model.maxEntryLen,
    maxWords: model.maxWords,
    block: BLOCK_SELECTORS,
    attrBlock: ATTR_BLOCK_SELECTORS
  };

  return (
    '(function () {\n' +
    '  "use strict";\n' +
    '  var DICT = ' + JSON.stringify(payload.dict) + ';\n' +
    '  var LOWER_DICT = ' + JSON.stringify(payload.lowerDict) + ';\n' +
    '  var PRESERVE = new Set(' + JSON.stringify(payload.preserve) + ');\n' +
    '  var PRESERVE_LOWER = new Set(' + JSON.stringify(payload.preserveLower) + ');\n' +
    '  var MAXLEN = ' + JSON.stringify(payload.maxLen) + ';\n' +
    '  var MAXENTRYLEN = ' + JSON.stringify(payload.maxEntryLen) + ';\n' +
    '  var MAXWORDS = ' + JSON.stringify(payload.maxWords) + ';\n' +
    '  var BLOCK = ' + JSON.stringify(payload.block) + ';\n' +
    '  var ATTR_BLOCK = ' + JSON.stringify(payload.attrBlock) + ';\n' +
    '  var classify = ' + classify.toString() + ';\n' +
    '  var harvestCandidateCheck = ' + harvestCandidateCheck.toString() + ';\n' +
    '  var BLOCK_SELECTOR = BLOCK.join(",");\n' +
    '  var ATTR_BLOCK_SELECTOR = ATTR_BLOCK.join(",");\n' +
    '  var ATTRS = ["placeholder", "title", "aria-label"];\n' +
    '  var SKIP_TAGS = { script: 1, style: 1, noscript: 1, title: 1 };\n' +
    '  var hits = new Map();\n' +
    '  var scanned = { text: 0, attr: 0, blocked: 0 };\n' +
    '\n' +
    '  function addCandidate(raw, kind, tag, blocked) {\n' +
    '    var v = harvestCandidateCheck(raw, {\n' +
    '      blocked: blocked,\n' +
    '      tag: tag,\n' +
    '      dict: DICT,\n' +
    '      lowerDict: LOWER_DICT,\n' +
    '      preserve: PRESERVE,\n' +
    '      preserveLower: PRESERVE_LOWER,\n' +
    '      maxLen: MAXLEN,\n' +
    '      maxEntryLen: MAXENTRYLEN,\n' +
    '      maxWords: MAXWORDS\n' +
    '    });\n' +
    '    if (!v.harvest) return;\n' +
    '    var text = String(raw).replace(/\\s+/g, " ").trim();\n' +
    '    var key = kind + "\\u0000" + text;\n' +
    '    var rec = hits.get(key);\n' +
    '    if (!rec) {\n' +
    '      rec = { text: text, kind: kind, count: 0, tags: [] };\n' +
    '      hits.set(key, rec);\n' +
    '    }\n' +
    '    rec.count += 1;\n' +
    '    if (tag && rec.tags.indexOf(tag) === -1) rec.tags.push(tag);\n' +
    '  }\n' +
    '\n' +
    '  var body = document.body;\n' +
    '  if (!body) return { ok: false, reason: "no-body", injected: false, scanned: scanned, candidates: [] };\n' +
    '  var injected = !!(window.__agyZhDs && window.__agyZhDs.installed);\n' +
    '\n' +
    '  var textWalker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, null);\n' +
    '  var node = textWalker.nextNode();\n' +
    '  while (node) {\n' +
    '    var parent = node.parentNode;\n' +
    '    if (parent && parent.nodeType === 1) {\n' +
    '      var tag = parent.nodeName ? parent.nodeName.toLowerCase() : "";\n' +
    '      if (!SKIP_TAGS[tag]) {\n' +
    '        scanned.text += 1;\n' +
    '        var blocked = true;\n' +
    '        try { blocked = parent.closest(BLOCK_SELECTOR) !== null; } catch (e) { blocked = true; }\n' +
    '        if (blocked) scanned.blocked += 1;\n' +
    '        addCandidate(node.nodeValue, "text", tag, blocked);\n' +
    '      }\n' +
    '    }\n' +
    '    node = textWalker.nextNode();\n' +
    '  }\n' +
    '\n' +
    '  var elWalker = document.createTreeWalker(body, NodeFilter.SHOW_ELEMENT, null);\n' +
    '  var el = elWalker.nextNode();\n' +
    '  while (el) {\n' +
    '    var etag = el.nodeName ? el.nodeName.toLowerCase() : "";\n' +
    '    if (!SKIP_TAGS[etag]) {\n' +
    '      var attrBlocked = true;\n' +
    '      try { attrBlocked = el.closest(ATTR_BLOCK_SELECTOR) !== null; } catch (e) { attrBlocked = true; }\n' +
    '      for (var i = 0; i < ATTRS.length; i += 1) {\n' +
    '        if (!el.hasAttribute(ATTRS[i])) continue;\n' +
    '        scanned.attr += 1;\n' +
    '        if (attrBlocked) { scanned.blocked += 1; continue; }\n' +
    '        addCandidate(el.getAttribute(ATTRS[i]), "attr:" + ATTRS[i], etag, false);\n' +
    '      }\n' +
    '    }\n' +
    '    el = elWalker.nextNode();\n' +
    '  }\n' +
    '\n' +
    '  var candidates = [];\n' +
    '  hits.forEach(function (rec) { candidates.push(rec); });\n' +
    '  candidates.sort(function (a, b) {\n' +
    '    if (b.count !== a.count) return b.count - a.count;\n' +
    '    return a.text < b.text ? -1 : a.text > b.text ? 1 : 0;\n' +
    '  });\n' +
    '  return { ok: true, injected: injected, scanned: scanned, candidates: candidates };\n' +
    '})()'
  );
}

/* ------------------------------------------------------------------ */
/* CDP 客户端                                                         */
/* ------------------------------------------------------------------ */

async function listTargets(port) {
  const url = 'http://127.0.0.1:' + port + '/json/list';
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) {
    throw new Error('调试端点返回 HTTP ' + res.status);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function pickTargets(targets) {
  const pages = targets.filter((t) => {
    if (!t || !t.webSocketDebuggerUrl) return false;
    if (t.type !== 'page' && t.type !== 'webview' && t.type !== 'iframe') return false;
    const url = String(t.url || '');
    if (!url || /^devtools:|^chrome-extension:|^about:blank$/i.test(url)) return false;
    return true;
  });
  const hub = pages.filter((t) => /^https?:\/\/(?:127\.0\.0\.1|localhost)/.test(String(t.url || '')));
  const local = pages.filter((t) => /127\.0\.0\.1|localhost|^plugin:/.test(String(t.url || '')) && !hub.includes(t));
  const rest = pages.filter((t) => !hub.includes(t) && !local.includes(t));
  return [...hub, ...local, ...rest];
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    let socket;
    try {
      socket = new WebSocket(wsUrl);
    } catch (err) {
      reject(new Error('WebSocket 无法建立：' + err.message));
      return;
    }

    let seq = 0;
    const inflight = new Map();
    let opened = false;

    const failAll = (err) => {
      inflight.forEach((entry) => entry.reject(err));
      inflight.clear();
    };

    const timer = setTimeout(() => {
      if (!opened) {
        try { socket.close(); } catch (e) { /* ignore */ }
        reject(new Error('连接调试端点超时'));
      }
    }, 8000);

    socket.addEventListener('open', () => {
      opened = true;
      clearTimeout(timer);
      resolve({
        send(method, params) {
          return new Promise((res, rej) => {
            const id = (seq += 1);
            inflight.set(id, { resolve: res, reject: rej });
            const guard = setTimeout(() => {
              if (inflight.has(id)) {
                inflight.delete(id);
                rej(new Error('CDP 调用超时：' + method));
              }
            }, CDP_TIMEOUT_MS);
            const done = inflight.get(id);
            inflight.set(id, {
              resolve(value) { clearTimeout(guard); done.resolve(value); },
              reject(err) { clearTimeout(guard); done.reject(err); }
            });
            try {
              socket.send(JSON.stringify({ id, method, params: params || {} }));
            } catch (err) {
              inflight.delete(id);
              clearTimeout(guard);
              rej(err);
            }
          });
        },
        close() {
          try { socket.close(); } catch (e) { /* ignore */ }
        }
      });
    });

    socket.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
      } catch (e) {
        return;
      }
      if (msg && typeof msg.id === 'number' && inflight.has(msg.id)) {
        const entry = inflight.get(msg.id);
        inflight.delete(msg.id);
        if (msg.error) {
          entry.reject(new Error(msg.error.message || 'CDP 错误'));
        } else {
          entry.resolve(msg.result);
        }
      }
    });

    socket.addEventListener('error', () => {
      clearTimeout(timer);
      if (!opened) {
        reject(new Error('WebSocket 握手失败'));
      } else {
        failAll(new Error('调试连接异常中断'));
      }
    });

    socket.addEventListener('close', () => {
      clearTimeout(timer);
      if (!opened) {
        reject(new Error('调试连接被关闭'));
      } else {
        failAll(new Error('调试连接已关闭'));
      }
    });
  });
}

async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: false
  });
  if (result && result.exceptionDetails) {
    const detail = result.exceptionDetails;
    const text = (detail.exception && detail.exception.description) || detail.text || '未知异常';
    throw new Error('页面内执行异常：' + String(text).split('\n')[0]);
  }
  return result && result.result ? result.result.value : undefined;
}

/* ------------------------------------------------------------------ */
/* 启动指引与安全探测                                                  */
/* ------------------------------------------------------------------ */

function findAppExe() {
  if (process.platform === 'darwin') {
    const macPaths = [
      '/Applications/Antigravity.app/Contents/MacOS/Antigravity',
      join(process.env.HOME || '', 'Applications/Antigravity.app/Contents/MacOS/Antigravity')
    ];
    for (const p of macPaths) {
      if (p && existsSync(p)) return p;
    }
    return '';
  }
  if (process.platform === 'linux') {
    const linuxPaths = ['/usr/bin/antigravity', '/usr/local/bin/antigravity', '/opt/antigravity/antigravity'];
    for (const p of linuxPaths) {
      if (existsSync(p)) return p;
    }
    return '';
  }
  const bases = [
    process.env.LOCALAPPDATA || '',
    process.env.PROGRAMFILES || '',
    process.env['PROGRAMFILES(X86)'] || ''
  ].filter(Boolean);
  const rels = [
    'Programs/antigravity/Antigravity.exe',
    'Programs/Antigravity/Antigravity.exe',
    'Antigravity/Antigravity.exe'
  ];
  for (const base of bases) {
    for (const rel of rels) {
      const full = join(base, rel);
      if (existsSync(full)) return full;
    }
  }
  return '';
}

function isAntigravityRunning() {
  if (process.platform === 'win32') {
    try {
      const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 4000
      });
      return /"Antigravity\.exe"/i.test(out);
    } catch (e) {
      return false;
    }
  }
  try {
    execFileSync('pgrep', ['-x', 'Antigravity'], { stdio: 'ignore', timeout: 3000 });
    return true;
  } catch (e) {
    return false;
  }
}

function printPortHelp(port) {
  const exe = findAppExe();
  const cmd = exe
    ? '"' + exe + '" --remote-debugging-port=' + port
    : '"<Antigravity 安装目录>\\Antigravity.exe" --remote-debugging-port=' + port;

  console.log('');
  console.log('未检测到调试端口 ' + port + '。');
  console.log('按下面三步操作，本工具不会结束或重启正在运行的 Antigravity：');
  console.log('  1. 完全退出 Antigravity（右下角托盘图标也要退出）。');
  console.log('  2. 按 Win+R 打开运行框，执行下面这行（无控制台黑框与 WSL 刷屏）：');
  console.log('     ' + cmd);
  console.log('     （或者先完全退出 Antigravity，再直接运行 node zh_overlay.mjs --launch --port ' + port + '）');
  console.log('  3. 等主窗口完全加载后，执行 node zh_overlay.mjs --attach --port ' + port + '。');
  console.log('');
  console.log('提示：调试端口只监听回环地址；用完关闭窗口即恢复原状。');
}

function truncate(text, max) {
  const s = String(text == null ? '' : text);
  return s.length > max ? s.slice(0, max) + '...' : s;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function showWinDialog(title, message, kind) {
  if (process.platform !== 'win32') return '';
  try {
    const titleB64 = Buffer.from(String(title || ''), 'utf8').toString('base64');
    const msgB64 = Buffer.from(String(message || ''), 'utf8').toString('base64');
    const buttons = kind === 'yesno' ? 'YesNo' : 'OK';
    const icon = kind === 'yesno' ? 'Question' : 'Warning';
    const ps = [
      'Add-Type -AssemblyName System.Windows.Forms;',
      '$t = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("' + titleB64 + '"));',
      '$m = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("' + msgB64 + '"));',
      '$f = New-Object System.Windows.Forms.Form;',
      '$f.TopMost = $true; $f.StartPosition = "Manual"; $f.Location = New-Object System.Drawing.Point(-32000, -32000); $f.Size = New-Object System.Drawing.Size(1, 1); $f.Show(); $f.Activate();',
      '$r = [System.Windows.Forms.MessageBox]::Show($f, $m, $t, [System.Windows.Forms.MessageBoxButtons]::' + buttons + ', [System.Windows.Forms.MessageBoxIcon]::' + icon + ');',
      '$f.Close(); $f.Dispose();',
      'Write-Output $r'
    ].join(' ');
    const out = execFileSync('powershell.exe', ['-NoProfile', '-Sta', '-WindowStyle', 'Hidden', '-Command', ps], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120000
    });
    return String(out || '').trim();
  } catch (e) {
    return '';
  }
}

async function focusRunningAntigravity(targets) {
  if (process.platform === 'win32') {
    try {
      const ps = [
        'Add-Type -Name AgyWin -Namespace Win32 -MemberDefinition "[DllImport(\\"user32.dll\\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); [DllImport(\\"user32.dll\\")] public static extern bool IsIconic(IntPtr hWnd); [DllImport(\\"user32.dll\\")] public static extern bool SetForegroundWindow(IntPtr hWnd);";',
        'Get-Process Antigravity -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object {',
        '  $h = $_.MainWindowHandle;',
        '  if ([Win32.AgyWin]::IsIconic($h)) { [void][Win32.AgyWin]::ShowWindow($h, 9) };',
        '  [void][Win32.AgyWin]::SetForegroundWindow($h);',
        '}'
      ].join(' ');
      execFileSync('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 4000
      });
    } catch (e) {
      // 窗口置前失败不影响后续注入
    }
  }
  const primary = Array.isArray(targets) ? pickTargets(targets).find((t) => t.type === 'page') : null;
  if (!primary) return;
  let client;
  try {
    client = await connectCdp(primary.webSocketDebuggerUrl);
    await client.send('Page.bringToFront');
    client.close();
  } catch (e) {
    if (client) client.close();
  }
}

/* ------------------------------------------------------------------ */
/* 子命令                                                              */
/* ------------------------------------------------------------------ */

async function cmdStatus(port) {
  let targets;
  try {
    targets = await listTargets(port);
  } catch (err) {
    console.log('端口 ' + port + '：未开放（' + err.message + '）');
    printPortHelp(port);
    return 1;
  }

  console.log('端口 ' + port + '：已开放，共 ' + targets.length + ' 个调试目标');
  for (const t of targets) {
    const kind = t.type || 'unknown';
    const title = truncate(t.title || '(无标题)', 60);
    console.log('  [' + kind + '] ' + title);
    console.log('        ' + truncate(t.url || '', 100));
  }

  const matched = pickTargets(targets);
  if (matched.length === 0) {
    console.log('');
    console.log('没有可注入的页面目标，请确认 Antigravity 主窗口已打开。');
    return 1;
  }

  console.log('');
  for (const target of matched) {
    let client;
    try {
      client = await connectCdp(target.webSocketDebuggerUrl);
      const probe = await evaluate(
        client,
        'JSON.stringify((function(){var r=window.__agyZhDs;if(!r)return{installed:false};try{return r.stats();}catch(e){return{installed:false};}})())'
      );
      const info = JSON.parse(probe || '{}');
      const label = truncate(target.title || target.url || '(页面)', 40);
      if (info.installed) {
        console.log('  [已注入] ' + label + '：v' + info.version + '，文本 ' + info.translated + ' 处，属性 ' + (info.attrTranslated || 0) + ' 处');
      } else {
        console.log('  [未注入] ' + label);
      }
      client.close();
    } catch (err) {
      if (client) client.close();
      console.log('  [探测失败] ' + truncate(target.title || '', 40) + '：' + err.message);
    }
  }
  return 0;
}

async function cmdAttach(port, model) {
  let targets;
  try {
    targets = await listTargets(port);
  } catch (err) {
    console.log('端口 ' + port + '：未开放（' + err.message + '）');
    printPortHelp(port);
    return 1;
  }

  const matched = pickTargets(targets);
  if (matched.length === 0) {
    console.log('端口 ' + port + ' 已开放，但没有可注入的页面目标。');
    console.log('请确认 Antigravity 主窗口已打开后重试。');
    return 1;
  }

  const source = runtimeSource(model);
  let okCount = 0;
  let totalText = 0;
  let totalAttr = 0;
  let totalScanned = 0;

  for (const target of matched) {
    console.log('目标页面 [' + target.type + ']：' + truncate(target.title || '(无标题)', 60));
    console.log('目标地址：' + truncate(target.url || '', 90));

    let client;
    try {
      client = await connectCdp(target.webSocketDebuggerUrl);
      await client.send('Runtime.enable');
      const result = await evaluate(client, source);
      client.close();

      if (!result || !result.ok) {
        console.log('  -> 注入返回异常，未取得统计。');
        continue;
      }
      okCount += 1;
      totalText += result.translated || 0;
      totalAttr += result.attrTranslated || 0;
      totalScanned += result.scanned || 0;
      console.log('  -> 已注入 v' + result.version + '：文本 ' + result.translated + ' 处，属性 ' + (result.attrTranslated || 0) + ' 处（扫描 ' + result.scanned + ' 节点）');
    } catch (err) {
      if (client) client.close();
      console.log('  -> 注入跳过/失败：' + err.message);
    }
  }

  if (okCount === 0) {
    console.log('');
    console.log('所有目标页面注入均未成功。');
    return 1;
  }

  console.log('');
  console.log('注入完成：共处理 ' + okCount + '/' + matched.length + ' 个页面，词典 ' + Object.keys(model.dict).length + ' 条，版本 v' + RUNTIME_VERSION);
  console.log('合计改写：文本 ' + totalText + ' 处、属性 ' + totalAttr + ' 处（共扫描 ' + totalScanned + ' 个文本节点）');
  console.log('观察器已启动，新增界面元素会自动跟随。');
  console.log('还原命令：node zh_overlay.mjs --restore --port ' + port);
  return 0;
}

async function cmdRestore(port) {
  let targets;
  try {
    targets = await listTargets(port);
  } catch (err) {
    console.log('端口 ' + port + '：未开放（' + err.message + '）');
    printPortHelp(port);
    return 1;
  }

  const matched = pickTargets(targets);
  if (matched.length === 0) {
    console.log('端口 ' + port + ' 已开放，但没有可还原的页面目标。');
    return 1;
  }

  let restoredNodes = 0;
  let restoredAttrs = 0;
  let restoredPages = 0;

  for (const target of matched) {
    let client;
    try {
      client = await connectCdp(target.webSocketDebuggerUrl);
      const raw = await evaluate(
        client,
        'JSON.stringify((function(){var r=window.__agyZhDs;if(!r||typeof r.restore!=="function")return{ok:false,reason:"not-installed"};try{return r.restore();}catch(e){return{ok:false,reason:String(e&&e.message||e)};}})())'
      );
      client.close();
      const info = JSON.parse(raw || '{}');
      if (info.ok) {
        restoredPages += 1;
        restoredNodes += info.restored || 0;
        restoredAttrs += info.restoredAttrs || 0;
      }
    } catch (err) {
      if (client) client.close();
      console.log('页面还原失败（' + truncate(target.title || '', 30) + '）：' + err.message);
    }
  }

  if (restoredPages === 0) {
    console.log('页面中没有注入运行时，无需还原。');
    return 0;
  }
  console.log('还原完成：已恢复 ' + restoredPages + ' 个页面，共 ' + restoredNodes + ' 处文本与 ' + restoredAttrs + ' 处属性，观察器已停止。');
  return 0;
}

async function cmdHarvest(port, model, outPath) {
  let targets;
  try {
    targets = await listTargets(port);
  } catch (err) {
    console.log('端口 ' + port + '：未开放（' + err.message + '）');
    printPortHelp(port);
    return 1;
  }

  const matched = pickTargets(targets);
  if (matched.length === 0) {
    console.log('端口 ' + port + ' 已开放，但没有可采集的页面目标。');
    return 1;
  }

  const source = harvestSource(model);
  const merged = new Map();
  const pages = [];
  let scannedPages = 0;
  let totalScanned = 0;
  let totalBlocked = 0;

  for (const target of matched) {
    const label = truncate(target.title || target.url || '(页面)', 60);
    const pageUrl = truncate(target.url || '', 200);
    let client;
    try {
      client = await connectCdp(target.webSocketDebuggerUrl);
      const result = await evaluate(client, source);
      client.close();

      if (!result || !result.ok) {
        const reason = (result && result.reason) || '探针无返回';
        pages.push({ title: label, url: pageUrl, injected: false, candidates: 0, error: reason });
        console.log('目标 [' + (target.type || 'page') + '] ' + label + '：采集跳过（' + reason + '）');
        continue;
      }

      scannedPages += 1;
      const sc = result.scanned || {};
      totalScanned += (sc.text || 0) + (sc.attr || 0);
      totalBlocked += sc.blocked || 0;

      let pageCount = 0;
      for (const cand of result.candidates || []) {
        pageCount += 1;
        const key = cand.kind + '\u0000' + cand.text;
        const rec = merged.get(key);
        if (rec) {
          rec.count += cand.count || 1;
          for (const t of cand.tags || []) {
            if (rec.tags.indexOf(t) === -1) rec.tags.push(t);
          }
        } else {
          merged.set(key, {
            text: cand.text,
            kind: cand.kind,
            count: cand.count || 1,
            tags: (cand.tags || []).slice()
          });
        }
      }
      pages.push({ title: label, url: pageUrl, injected: !!result.injected, candidates: pageCount });
      console.log(
        '目标 [' + (target.type || 'page') + '] ' + label + '：候选 ' + pageCount + ' 条' +
        (result.injected ? '（页面已注入汉化，中文文本已跳过）' : '')
      );
    } catch (err) {
      if (client) client.close();
      pages.push({ title: label, url: pageUrl, injected: false, candidates: 0, error: err.message });
      console.log('目标 [' + (target.type || 'page') + '] ' + label + '：探测失败（' + err.message + '）');
    }
  }

  const candidates = Array.from(merged.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.text < b.text ? -1 : a.text > b.text ? 1 : 0;
  });

  console.log('');
  console.log('=== 采集汇总 ===');
  console.log('扫描页面：' + scannedPages + '/' + matched.length + '，扫描文本与属性 ' + totalScanned + ' 处，隔离跳过 ' + totalBlocked + ' 处');
  console.log('未译候选：' + candidates.length + ' 条（跨页去重）');

  if (candidates.length > 0) {
    const top = candidates.slice(0, 30);
    console.log('Top ' + top.length + '：');
    for (let i = 0; i < top.length; i += 1) {
      const c = top[i];
      const tags = c.tags.length > 0 ? ' (' + c.tags.join(',') + ')' : '';
      console.log('  ' + (i + 1) + '. [' + c.kind + '] ' + truncate(c.text, 70) + ' ×' + c.count + tags);
    }
  } else {
    console.log('没有发现未译英文界面标签。');
  }

  if (outPath) {
    const doc = {
      generatedAt: new Date().toISOString(),
      port: port,
      runtimeVersion: RUNTIME_VERSION,
      pages: pages,
      candidates: candidates
    };
    try {
      writeFileSync(outPath, JSON.stringify(doc, null, 2) + '\n', 'utf8');
      console.log('');
      console.log('已写出：' + outPath);
    } catch (err) {
      console.log('写入失败：' + err.message);
      return 1;
    }
  } else {
    console.log('');
    console.log('只读模式：未写任何文件。加 --out <文件> 可导出 JSON。');
  }

  return scannedPages > 0 ? 0 : 1;
}

async function cmdLaunch(port, model, opts) {
  const notify = !!(opts && opts.notify);
  let portOpen = false;
  try {
    const existing = await listTargets(port);
    portOpen = true;
    if (pickTargets(existing).length > 0) {
      console.log('调试端口 ' + port + ' 已开放，唤醒窗口并进入注入...');
      await focusRunningAntigravity(existing);
      return cmdAttach(port, model);
    }
  } catch (e) {
    // 端口未开，继续检查进程
  }

  if (portOpen) {
    const waitDeadline = Date.now() + 10000;
    while (Date.now() < waitDeadline) {
      await sleep(500);
      try {
        const targets = await listTargets(port);
        if (pickTargets(targets).length > 0) {
          console.log('调试端口 ' + port + ' 页面已就绪，唤醒窗口并进入注入...');
          await focusRunningAntigravity(targets);
          return cmdAttach(port, model);
        }
      } catch (e) {
        // 继续等待页面加载
      }
    }
    console.log('调试端口 ' + port + ' 已开放，但 10 秒内未检测到可注入页面。');
    if (notify) {
      showWinDialog(
        'Antigravity 汉化启动提示',
        '调试端口 ' + port + ' 已开放，但主窗口页面暂未就绪。\n请等待窗口完全加载后重试。',
        'ok'
      );
    }
    return 4;
  }

  if (isAntigravityRunning()) {
    console.log('检测到 Antigravity 已在运行，但未开启调试端口 ' + port + '。');
    console.log('按安全规范，本工具不会自动结束或重启正在运行的 Antigravity。');
    console.log('请先完全退出 Antigravity（确认右下角托盘图标也退出），然后重新执行：');
    console.log('  node "' + join(HERE, 'zh_overlay.mjs') + '" --launch --port ' + port);
    if (notify) {
      const choice = showWinDialog(
        'Antigravity 汉化启动提示',
        '检测到 Antigravity 已在后台运行，但未开启调试端口 ' + port + '（常见于刚完成自动更新或从开始菜单启动）。\n\n按安全规范，本工具不会强制关闭现有进程。\n请先完全退出 Antigravity（含右下角托盘图标），再重新双击桌面快捷方式即可开启汉化。\n\n是否先直接打开原版 Antigravity 窗口（本次不汉化）？',
        'yesno'
      );
      if (choice === 'Yes') {
        const exeNow = findAppExe();
        if (exeNow) {
          const fallbackChild = spawn(exeNow, [], {
            detached: true,
            stdio: 'ignore',
            windowsHide: false
          });
          fallbackChild.unref();
        } else {
          await focusRunningAntigravity([]);
        }
      }
    }
    return 3;
  }

  const exe = findAppExe();
  if (!exe) {
    console.log('未找到 Antigravity.exe，请手动使用 --remote-debugging-port=' + port + ' 启动后再执行 --attach。');
    if (notify) {
      showWinDialog(
        'Antigravity 汉化启动失败',
        '未找到 Antigravity.exe，请确认安装目录或手动带 --remote-debugging-port=' + port + ' 启动。',
        'ok'
      );
    }
    return 1;
  }

  console.log('正在以脱离控制台方式启动 Antigravity（调试端口 ' + port + '，无 WSL 刷屏干扰）...');
  const child = spawn(exe, ['--remote-debugging-port=' + port], {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  });
  child.unref();

  const deadline = Date.now() + 30000;
  let ready = false;
  while (Date.now() < deadline) {
    await sleep(500);
    try {
      const targets = await listTargets(port);
      if (pickTargets(targets).some((t) => /^https?:\/\/(?:127\.0\.0\.1|localhost)/.test(String(t.url || '')))) {
        ready = true;
        break;
      }
    } catch (e) {
      // 等待端口就绪
    }
  }

  if (!ready) {
    console.log('等待超时：30 秒内未检测到主窗口就绪。请确认窗口打开后执行 --attach --port ' + port + '。');
    if (notify) {
      showWinDialog(
        'Antigravity 汉化启动超时',
        '已尝试启动 Antigravity，但 30 秒内未检测到调试端口 ' + port + ' 就绪。\n若窗口已打开，可稍后再执行汉化注入。',
        'ok'
      );
    }
    return 4;
  }

  console.log('检测到主窗口已加载，等待 2 秒待端口重载稳定后注入...');
  await sleep(2000);
  return cmdAttach(port, model);
}

function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (e) {
    return !!(e && e.code === 'EPERM');
  }
}

function watchLockPath(port) {
  return join(tmpdir(), 'agy-zh-overlay-watch-' + port + '.pid');
}

function acquireWatchLock(port) {
  const lockFile = watchLockPath(port);
  if (existsSync(lockFile)) {
    try {
      const oldPid = Number(readFileSync(lockFile, 'utf8').trim());
      if (oldPid && oldPid !== process.pid && isPidAlive(oldPid)) {
        return { acquired: false, existingPid: oldPid, lockFile };
      }
    } catch (e) {
      // 旧锁损坏或不可读，安全覆盖
    }
  }
  writeFileSync(lockFile, String(process.pid) + '\n', 'utf8');
  return { acquired: true, existingPid: 0, lockFile };
}

function releaseWatchLock(lockFile) {
  try {
    if (lockFile && existsSync(lockFile)) {
      const current = Number(readFileSync(lockFile, 'utf8').trim());
      if (!current || current === process.pid) {
        unlinkSync(lockFile);
      }
    }
  } catch (e) {
    // 忽略清理异常
  }
}

function nowTimeLabel() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return hh + ':' + mm + ':' + ss;
}

async function ensureTargetsInjected(port, source, state) {
  let targets;
  try {
    targets = await listTargets(port);
  } catch (err) {
    if (!state.offlineLogged) {
      console.log('[' + nowTimeLabel() + '] 端口 ' + port + ' 暂未就绪（' + err.message + '），持续等待...');
      state.offlineLogged = true;
    }
    return { online: false, injected: 0, active: 0 };
  }

  if (state.offlineLogged) {
    console.log('[' + nowTimeLabel() + '] 端口 ' + port + ' 已恢复连通，开始巡检注入...');
    state.offlineLogged = false;
  }

  const matched = pickTargets(targets);
  let injected = 0;
  let active = 0;

  for (const target of matched) {
    let client;
    try {
      client = await connectCdp(target.webSocketDebuggerUrl);
      const probeRaw = await evaluate(
        client,
        'JSON.stringify((function(){var r=window.__agyZhDs;if(!r||!r.installed)return{ok:false};try{var st=r.stats();return{ok:!!st.installed,version:st.version||""};}catch(e){return{ok:false};}})())'
      );
      const probe = JSON.parse(probeRaw || '{}');
      if (probe.ok && probe.version === RUNTIME_VERSION) {
        active += 1;
        client.close();
        continue;
      }
      await client.send('Runtime.enable');
      const res = await evaluate(client, source);
      client.close();
      if (res && res.ok) {
        injected += 1;
        active += 1;
        console.log(
          '[' + nowTimeLabel() + '] [自动补注] ' +
          truncate(target.title || target.url || '(页面)', 42) +
          '：v' + res.version + '，文本 ' + (res.translated || 0) + ' 处，属性 ' + (res.attrTranslated || 0) + ' 处'
        );
      }
    } catch (err) {
      if (client) client.close();
    }
  }
  return { online: true, injected, active, total: matched.length };
}

async function cmdWatch(port, model, opts) {
  const intervalMs = opts.intervalMs || DEFAULT_WATCH_INTERVAL_MS;
  const maxCycles = opts.maxCycles || 0;
  const doLaunch = !!opts.launchFirst;

  if (doLaunch) {
    const launchCode = await cmdLaunch(port, model, { notify: !!opts.notify });
    if (launchCode !== 0) {
      return launchCode;
    }
  }

  const lock = acquireWatchLock(port);
  if (!lock.acquired) {
    console.log('[守护已在运行] PID ' + lock.existingPid + ' 正在守护端口 ' + port + '，无需重复启动。');
    return 0;
  }

  let stopping = false;
  const onSignal = () => {
    stopping = true;
    releaseWatchLock(lock.lockFile);
    console.log('\n[' + nowTimeLabel() + '] 收到退出信号，已停止汉化守护（页面保留当前状态，如需还原请执行 --restore）。');
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  process.on('exit', () => releaseWatchLock(lock.lockFile));

  try {
    const source = runtimeSource(model);
    console.log('[' + nowTimeLabel() + '] 启动反重力中文守护 v' + RUNTIME_VERSION + '（端口 ' + port + '，周期 ' + intervalMs + ' ms，词典 ' + Object.keys(model.dict).length + ' 条）');
    console.log('按 Ctrl+C 退出守护进程（不结束 Antigravity，也不自动撤回已注入界面）。');

    const state = { offlineLogged: false };
    let cycles = 0;

    while (!stopping) {
      cycles += 1;
      await ensureTargetsInjected(port, source, state);
      if (maxCycles > 0 && cycles >= maxCycles) {
        break;
      }
      await sleep(intervalMs);
    }
    return 0;
  } finally {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    releaseWatchLock(lock.lockFile);
  }
}

function cmdDryRun() {
  let model;
  try {
    model = loadGlossary(GLOSSARY_PATH);
  } catch (err) {
    console.log('词典加载失败：' + err.message);
    return 1;
  }

  console.log('=== 词典校验 ===');
  console.log('路径：' + GLOSSARY_PATH);
  const report = validateGlossary(model);
  console.log('词条数：' + report.total);
  console.log('版本：v' + (model.meta.version || '?') + '，目标：' + (model.meta.target || '?'));
  console.log('保留词：' + model.preserve.length + ' 项，单条上限：' + model.maxLen + ' 字符 / ' + model.maxWords + ' 词');

  const cats = Object.keys(report.categories).sort();
  const catLine = cats.map((k) => k + ' ' + report.categories[k]).join(' / ');
  console.log('分类分布：' + catLine);

  if (report.warnings.length > 0) {
    console.log('提示（前 15 条，不阻塞）：');
    for (const w of report.warnings.slice(0, 15)) {
      console.log('  - ' + w);
    }
    if (report.warnings.length > 15) {
      console.log('  ... 另有 ' + (report.warnings.length - 15) + ' 条同译复用');
    }
  }

  if (report.errors.length > 0) {
    console.log('错误：');
    for (const e of report.errors) {
      console.log('  - ' + e);
    }
  } else {
    console.log('错误：0 项，无重复键与空值');
  }

  console.log('');
  console.log('=== 隔离逻辑用例 ===');
  const iso = runIsolationCases(model);
  for (const row of iso.rows) {
    console.log('  ' + (row.ok ? 'PASS' : 'FAIL') + '  ' + row.name + '  [' + row.got + ']');
  }
  console.log('用例：' + (iso.total - iso.failed) + '/' + iso.total + ' 通过');

  console.log('');
  console.log('=== 隔离选择器覆盖 ===');
  const cover = checkBlockSelectorCoverage();
  console.log('文本隔离选择器：' + BLOCK_SELECTORS.length + ' 条；属性隔离选择器：' + ATTR_BLOCK_SELECTORS.length + ' 条');
  if (cover.ok) {
    console.log('必需隔离面：全部命中');
  } else {
    console.log('缺少隔离面：' + cover.missing.join(', '));
  }

  console.log('');
  console.log('=== 运行时源码自检 ===');
  const source = runtimeSource(model);
  let parseOk = true;
  let parseMsg = '语法可解析，体积 ' + Math.round(source.length / 1024) + ' KB';
  try {
    // eslint-disable-next-line no-new-func
    new Function(source);
  } catch (err) {
    parseOk = false;
    parseMsg = '语法错误：' + err.message;
  }
  console.log(parseMsg);

  const runtimeTokens = ['WeakMap', 'MutationObserver', 'queueMicrotask', 'NodeFilter.SHOW_TEXT', 'NodeFilter.SHOW_ELEMENT', 'attrOriginals'];
  const missingTokens = runtimeTokens.filter((t) => source.indexOf(t) === -1);
  if (missingTokens.length > 0) {
    console.log('运行时缺少关键机制：' + missingTokens.join(', '));
  } else {
    console.log('关键机制：WeakMap 双存档 / 属性翻译 / MutationObserver 合批 / queueMicrotask 节流 均在位');
  }

  console.log('');
  console.log('=== --harvest 候选过滤自检 ===');
  const harvest = runHarvestCases(model);
  for (const row of harvest.rows) {
    console.log('  ' + (row.ok ? 'PASS' : 'FAIL') + '  ' + row.name + '  [' + row.got + ']');
  }
  console.log('用例：' + (harvest.total - harvest.failed) + '/' + harvest.total + ' 通过；隔离区捕获 ' + harvest.blockedCapture.length + ' 条');

  const hz = checkHarvestZoneCoverage();
  if (hz.ok) {
    console.log('隔离面覆盖：文本 8 面 / 属性 ' + hz.attrCount + ' 面全部命中');
  } else {
    console.log('隔离面缺口：文本 [' + hz.missingText.join(', ') + ']，属性 [' + hz.missingAttr.join(', ') + ']');
  }

  const hsource = harvestSource(model);
  let hParseOk = true;
  try {
    // eslint-disable-next-line no-new-func
    new Function(hsource);
  } catch (err) {
    hParseOk = false;
    console.log('harvest 源码语法错误：' + err.message);
  }
  const readOnlyTokens = ['setAttribute(', '.nodeValue =', 'appendChild(', 'removeChild(', 'insertBefore(', 'window.__agyZhDs ='];
  const writeHits = readOnlyTokens.filter((t) => hsource.indexOf(t) !== -1);
  console.log(
    'harvest 源码：' + (hParseOk ? '语法合法' : '语法错误') + '，' + Math.round(hsource.length / 1024) + ' KB；' +
    (writeHits.length === 0 ? '无 DOM 写入调用，不残留全局变量' : '含写入调用 ' + writeHits.join(', '))
  );

  console.log('');
  const pass =
    report.errors.length === 0 &&
    iso.failed === 0 &&
    cover.ok &&
    parseOk &&
    missingTokens.length === 0 &&
    harvest.failed === 0 &&
    harvest.blockedCapture.length === 0 &&
    hz.ok &&
    hParseOk &&
    writeHits.length === 0;
  console.log(pass ? '结论：通过，可进入 --attach / --launch 实机注入。' : '结论：未通过，先修复上面标记的项。');
  return pass ? 0 : 1;
}

/* ------------------------------------------------------------------ */
/* 入口                                                                */
/* ------------------------------------------------------------------ */

function printHelp() {
  console.log('用法：node zh_overlay.mjs <子命令> [--port 9333] [--out 文件]');
  console.log('');
  console.log('  --launch       脱离控制台启动 Antigravity 并等待就绪后自动注入（不杀已有进程）');
  console.log('  --status       检测调试端口是否打开，列出所有可注入页面与状态');
  console.log('  --attach       连接所有匹配页面并注入中文覆盖运行时');
  console.log('  --watch        常驻监听并在窗口重载或新视图打开时自动补注（可配合 --launch / --attach）');
  console.log('  --restore      还原所有页面英文 DOM 与属性并停止观察器');
  console.log('  --harvest      只读采集页面中尚未翻译的英文界面标签（不改 DOM，可加 --out 导出）');
  console.log('  --dry-run      校验词典、隔离逻辑与 --harvest 候选过滤，不连浏览器');
  console.log('');
  console.log('  --port N       调试端口，默认 ' + DEFAULT_PORT);
  console.log('  --notify       失败或阻塞时弹出 Windows 提示框（供快捷方式静默启动使用）');
  console.log('  --out PATH     --harvest 导出 JSON 的路径（不传则仅在终端预览 Top 30）');
  console.log('  --interval N   --watch 轮询毫秒数（500-30000，默认 ' + DEFAULT_WATCH_INTERVAL_MS + '）');
  console.log('  --max-cycles N --watch 最多巡检轮次（0 表示持续运行，便于自测）');
  console.log('  --help         显示本说明');
  console.log('');
  console.log('示例：node zh_overlay.mjs --launch --watch --port 9333');
  console.log('示例：node zh_overlay.mjs --harvest --port 9333 --out harvest.json');
  console.log('安全声明：本脚本不会结束或重启 Antigravity，也不会改动安装目录。');
}

async function main() {
  const argv = process.argv.slice(2);
  let mode = '';
  let watch = false;
  let port = DEFAULT_PORT;
  let intervalMs = DEFAULT_WATCH_INTERVAL_MS;
  let maxCycles = 0;
  let dryRun = false;
  let notify = false;
  let outPath = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--status' || arg === '--attach' || arg === '--restore' || arg === '--launch' || arg === '--harvest') {
      mode = arg.slice(2);
    } else if (arg === '--watch') {
      watch = true;
    } else if (arg === '--notify') {
      notify = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      return 0;
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) {
        console.log('--out 缺少文件路径');
        return 2;
      }
      outPath = argv[i + 1];
      i += 1;
    } else if (arg.indexOf('--out=') === 0) {
      outPath = arg.slice(6);
      if (!outPath) {
        console.log('--out 缺少文件路径');
        return 2;
      }
    } else if (arg === '--port') {
      port = Number(argv[i + 1]);
      i += 1;
    } else if (arg.indexOf('--port=') === 0) {
      port = Number(arg.slice(7));
    } else if (arg === '--interval') {
      intervalMs = Number(argv[i + 1]);
      i += 1;
    } else if (arg.indexOf('--interval=') === 0) {
      intervalMs = Number(arg.slice(11));
    } else if (arg === '--max-cycles') {
      maxCycles = Number(argv[i + 1]);
      i += 1;
    } else if (arg.indexOf('--max-cycles=') === 0) {
      maxCycles = Number(arg.slice(13));
    } else {
      console.log('未知参数：' + arg);
      printHelp();
      return 2;
    }
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.log('端口非法：' + port);
    return 2;
  }
  if (!Number.isInteger(intervalMs) || intervalMs < 500 || intervalMs > 30000) {
    console.log('轮询周期非法（需 500 至 30000 毫秒）：' + intervalMs);
    return 2;
  }
  if (!Number.isInteger(maxCycles) || maxCycles < 0) {
    console.log('轮次上限非法：' + maxCycles);
    return 2;
  }

  if (dryRun) {
    return cmdDryRun();
  }
  if (!mode && !watch) {
    printHelp();
    return 0;
  }
  if (mode === 'status') {
    return cmdStatus(port);
  }
  if (mode === 'restore') {
    return cmdRestore(port);
  }

  let model;
  try {
    model = loadGlossary(GLOSSARY_PATH);
  } catch (err) {
    console.log('词典加载失败：' + err.message);
    if (notify) {
      showWinDialog('Antigravity 汉化启动失败', '词典加载失败：' + err.message, 'ok');
    }
    return 1;
  }
  if (mode === 'harvest') {
    return cmdHarvest(port, model, outPath);
  }
  const report = validateGlossary(model);
  if (!report.ok) {
    console.log('词典校验未通过，已中止注入：');
    for (const e of report.errors) {
      console.log('  - ' + e);
    }
    if (notify) {
      showWinDialog('Antigravity 汉化启动失败', '词典校验未通过：\n' + report.errors.slice(0, 3).join('\n'), 'ok');
    }
    return 1;
  }
  if (watch) {
    return cmdWatch(port, model, {
      launchFirst: mode === 'launch',
      notify,
      intervalMs,
      maxCycles
    });
  }
  if (mode === 'launch') {
    return cmdLaunch(port, model, { notify });
  }
  return cmdAttach(port, model);
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    const msg = err && err.message ? err.message : String(err);
    console.log('未捕获异常：' + msg);
    if (process.argv.slice(2).includes('--notify')) {
      showWinDialog('Antigravity 汉化启动失败', '未捕获异常：' + msg, 'ok');
    }
    process.exitCode = 1;
  });
