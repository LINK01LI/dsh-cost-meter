/**
 * dsh-cost-meter 计价自测（无需 DSH 运行时，纯 node 执行）。
 *
 * 覆盖：
 *   1. 模型名归一化与匹配（provider 前缀、大小写、别名）
 *   2. 峰谷计价
 *   3. 分档计价
 *   4. **同一会话切换模型 → 分别计费**（本次改动的核心需求）
 *   5. 重试替换不导致金额漂移
 *   6. 多币种不相加
 *
 * 运行：node test/pricing.test.mjs
 */
import { readFileSync } from "node:fs";
import { PRICING, priceSample, resolveModel, isIgnoredModel } from "../src/pricing.js";
import { foldEvent, emptyEntry, usageSummary, weekStartOf } from "../src/index.js";
import { parseOverride, resolveWithOverride, buildMergedPricing } from "../src/override.js";

/**
 * 最小 semver 范围判断，只覆盖本仓库用到的写法：
 *   ">=0.2.0 <0.3.0"  空格分隔多个约束，全部满足才算满足
 *   ">=0.2.0-rc"      允许预发布比较
 *   "*" / ">=0.0.0"   恒真
 * 为什么自己写：测试用 node 直跑，不引入 semver 依赖。
 */
function semverSatisfies(version, range) {
  const parse = (v) => {
    const m = String(v).trim().match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
    if (m === null) return null;
    return { nums: [+m[1], +m[2], +m[3]], pre: m[4] ?? "" };
  };
  const cmp = (a, b) => {
    for (let i = 0; i < 3; i += 1) if (a.nums[i] !== b.nums[i]) return a.nums[i] < b.nums[i] ? -1 : 1;
    // 同核心版本：有预发布标识的更低（0.2.2-rc.3 < 0.2.2）
    if (a.pre === b.pre) return 0;
    if (a.pre === "") return 1;
    if (b.pre === "") return -1;
    return a.pre < b.pre ? -1 : 1;
  };
  const v = parse(version);
  if (v === null) return false;
  const r = String(range).trim();
  if (r === "" || r === "*") return true;
  // 空格分隔：">=0.2.0 <0.3.0"。先按空格切，再合并形如 ">= 0.2.0" 的项。
  const parts = r.split(/\s+/).filter(Boolean);
  const tokens = [];
  for (let i = 0; i < parts.length; i += 1) {
    if (/^(>=|<=|>|<|=|\^|~)$/.test(parts[i]) && i + 1 < parts.length) {
      tokens.push(parts[i] + parts[i + 1]);
      i += 1;
    } else tokens.push(parts[i]);
  }
  for (const tok of tokens) {
    const m = tok.match(/^(\^|~|>=|<=|>|<|=)?(.+)$/);
    if (m === null) return false;
    const op = m[1] ?? "=";
    const bound = parse(m[2]);
    if (bound === null) return false;
    if (op === ">=" && !(cmp(v, bound) >= 0)) return false;
    if (op === "<=" && !(cmp(v, bound) <= 0)) return false;
    if (op === ">" && !(cmp(v, bound) > 0)) return false;
    if (op === "<" && !(cmp(v, bound) < 0)) return false;
    if (op === "=" && cmp(v, bound) !== 0) return false;
    if (op === "^") {
      // 真正的 npm semver caret 语义：^0.3.0-rc.5 → >=0.3.0-rc.5 <0.4.0。
      if (!(cmp(v, bound) >= 0)) return false;
      if (bound.nums[0] > 0) { if (v.nums[0] !== bound.nums[0]) return false; }
      else if (bound.nums[1] > 0) { if (v.nums[0] !== bound.nums[0] || v.nums[1] !== bound.nums[1]) return false; }
      else if (v.nums[0] !== bound.nums[0] || v.nums[1] !== bound.nums[1] || v.nums[2] !== bound.nums[2]) return false;
    }
    if (op === "~" && !(cmp(v, bound) >= 0 && v.nums[0] === bound.nums[0] && v.nums[1] === bound.nums[1])) return false;
  }
  return true;
}

let pass = 0, fail = 0;
const EPS = 1e-9;

function eq(actual, expected, label) {
  const ok = Math.abs(actual - expected) < EPS;
  if (ok) { pass += 1; }
  else { fail += 1; console.log("  FAIL  " + label + "  实际=" + actual + " 期望=" + expected); }
}
function is(actual, expected, label) {
  if (actual === expected) pass += 1;
  else { fail += 1; console.log("  FAIL  " + label + "  实际=" + JSON.stringify(actual) + " 期望=" + JSON.stringify(expected)); }
}

// ---------- 1. 模型匹配 ----------
console.log("[1] 模型名匹配");
is(resolveModel("deepseek-v4.1-flash")?.model.id, "deepseek-v4.1-flash", "纯名");
is(resolveModel("auto/deepseek-v4.1-flash")?.model.id, "deepseek-v4.1-flash", "带 provider 前缀");
is(resolveModel("DeepSeek-V4.1-Flash")?.model.id, "deepseek-v4.1-flash", "大小写 + 连字符");
is(resolveModel("deepseek-flash")?.model.id, "deepseek-v4.1-flash", "已退役别名归入 Flash");
is(resolveModel("jet-hub-buddy/deepseek-v4.1-flash")?.model.id, "deepseek-v4.1-flash", "workbuddy 前缀");
is(resolveModel("space-bunny"), null, "space-bunny 不计价（MiniMax 灰测模型，已弃用）");
is(resolveModel("lmodel", "qodercn"), null, "lmodel/QoDuck 不计价（免费渠道代号，无官方价）");
is(resolveModel("auto/deepseek-v4.1-flash-sg", "magpie"), null, "新加坡变体不计价（保守不猜）");
is(resolveModel(""), null, "空串返回 null");

// ---------- 1b. 渠道代号 → 官方标准价（渠道免费/打折一律不管）----------
console.log("[1b] 渠道代号按官方标准价计价");
// hy4free 是 CodeBuddy 的免费渠道，但按用户要求按混元4官方标准价计。
is(resolveModel("hy4free", "jet-hub-buddy")?.model.id, "hy4", "hy4free → 混元 Hy4");
is(resolveModel("hy4free", "workbuddy")?.model.id, "hy4", "workbuddy 下 hy4free → Hy4");
is(resolveModel("hy4std", "jet-hub-buddy")?.model.id, "hy4", "hy4std → Hy4");
eq(resolveModel("hy4")?.model.off.input, 6, "Hy4 标准输入价 6（不是限时 5 折的 3）");
eq(resolveModel("hy4")?.model.off.output, 18, "Hy4 标准输出价 18");
eq(resolveModel("hy4")?.model.off.cacheRead, 0.3, "Hy4 缓存命中价 0.3");
// step-5-preview 走 jmodel 代号
is(resolveModel("step-5-preview", "buddy")?.model.id, "step-5-preview", "step-5-preview 直接命中");
is(resolveModel("jmodel", "qodercn")?.model.id, "step-5-preview", "jmodel → Step 5 Preview");
eq(resolveModel("step-5-preview")?.model.off.input, 7, "Step 5 Preview 输入价 7");
eq(resolveModel("step-5-preview")?.model.off.output, 20, "Step 5 Preview 输出价 20");
eq(resolveModel("step-5-preview")?.model.off.cacheRead, 0.7, "Step 5 Preview 缓存命中 0.7");

// ---------- 2. 峰谷计价 ----------
console.log("[2] 峰谷计价（DeepSeek Flash）");
const flash = resolveModel("deepseek-v4.1-flash");
const oneMInput = { uncachedInputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
const oneMOutput = { uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1_000_000 };
eq(priceSample(flash, true, oneMInput).amount, 2, "高峰 1M 输入 = 2");
eq(priceSample(flash, false, oneMInput).amount, 1, "空闲 1M 输入 = 1");
eq(priceSample(flash, true, oneMOutput).amount, 8, "高峰 1M 输出 = 8");
eq(priceSample(flash, false, oneMOutput).amount, 4, "空闲 1M 输出 = 4");

// ---------- 3. 分档计价 ----------
console.log("[3] 分档计价（MiniMax M3）");
const m3 = resolveModel("minimax-m3");
const small = { uncachedInputTokens: 100_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
const big = { uncachedInputTokens: 600_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
eq(priceSample(m3, false, small).amount, 2.1 * 0.1, "≤512k 档");
eq(priceSample(m3, false, big).amount, 4.2 * 0.6, ">512k 档");

// ---------- 4. 同一会话切换模型 ----------
console.log("[4] 同会话切换模型分别计费");
const st = emptyEntry();
const T = Date.UTC(2026, 10, 9, 3, 0, 0); // 北京时间 11:00 → 高峰
let seq = 0;
// 注意：真实日志里 assistant/message 100% 带 message.source.model，
// 因此这里始终构造带 source 的样本（provider 仅作附加信息）。
const sampleEvent = (model, usage, provider) => ({
  seq: ++seq, type: "assistant/message", time: T,
  data: {
    turn: 1, step: seq, usage,
    message: { source: { model, ...(provider ? { provider } : {}) } },
  },
});

// 第一段：deepseek-v4.1-flash，1M 未缓存输入
foldEvent(st, sampleEvent("deepseek-v4.1-flash", { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0 }));
eq(st.cost, 2, "切换前 Flash 1M 输入 = 2");
// 第二段：同一会话切换成 deepseek-v4-pro，1M 输出
foldEvent(st, sampleEvent("deepseek-v4-pro", { inputTokens: 0, outputTokens: 1_000_000, cacheReadTokens: 0 }));
eq(st.cost, 2 + 27, "切换后累计 = 2 + Pro 高峰 1M 输出 27");
is(Object.keys(st.byModel).sort().join(","), "deepseek-v4-pro,deepseek-v4.1-flash", "两个模型分别成组");
eq(st.byModel["deepseek-v4.1-flash"].cost, 2, "Flash 组金额独立");
eq(st.byModel["deepseek-v4-pro"].cost, 27, "Pro 组金额独立");
eq(st.byModel["deepseek-v4.1-flash"].samples, 1, "Flash 组采样数");
eq(st.byModel["deepseek-v4-pro"].samples, 1, "Pro 组采样数");

// ---------- 5. 重试替换不漂移 ----------
console.log("[5] 重试替换（同 turn/step）不产生金额漂移");
const st2 = emptyEntry();
seq = 0;
const ev = (usage) => ({
  seq: ++seq, type: "assistant/message", time: T,
  data: { turn: 1, step: 1, usage, message: { source: { model: "deepseek-v4.1-flash" } } },
});
foldEvent(st2, ev({ inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0 }));
const afterFirst = st2.cost;
foldEvent(st2, ev({ inputTokens: 2_000_000, outputTokens: 0, cacheReadTokens: 0 }));
eq(afterFirst, 2, "首次 = 2");
eq(st2.cost, 4, "替换后 = 4（不是 6）");
eq(st2.byModel["deepseek-v4.1-flash"].cost, 4, "模型组同步替换");
eq(st2.samples, 1, "采样数仍为 1");

// ---------- 6. 多币种不相加 ----------
console.log("[6] 多币种独立累计");
const st3 = emptyEntry();
seq = 0;
const evc = (model, usage) => ({
  seq: ++seq, type: "assistant/message", time: T,
  data: { turn: 1, step: seq, usage, message: { source: { model } } },
});
// 构造两个币种：DeepSeek(CNY) + 一个 USD 模型（若价目表尚无 USD 模型，则此段跳过断言）
const usdVendors = PRICING.vendors.filter((v) => v.currency === "USD");
foldEvent(st3, evc("deepseek-v4.1-flash", { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0 }));
eq(st3.costByCurrency.CNY.cost, 2, "CNY 槽 = 2");
is(st3.currency, "CNY", "主币种为 CNY");
if (usdVendors.length > 0) {
  const usdModel = usdVendors[0].models[0].id;
  foldEvent(st3, evc(usdModel, { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0 }));
  is(st3.costByCurrency.USD !== undefined, true, "USD 槽独立存在（未与 CNY 相加）");
} else {
  console.log("  (价目表暂无 USD 模型，跳过跨币种断言)");
}
// 未计价模型：只计 token，不产生金额
const before = st3.cost;
foldEvent(st3, evc("some-unlisted-model", { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0 }));
eq(st3.cost, before, "未计价模型不产生金额");
is(st3.unknownSamples, 1, "未计价采样被计数");
is(st3.byModel["some-unlisted-model"].priced, false, "未计价模型标记 priced=false");

// ---------- 7. assistant/attempt 无 source 时回退会话级模型 ----------
console.log("[7] attempt 无 source 时回退会话级模型");
const st4 = emptyEntry();
seq = 0;
foldEvent(st4, { seq: ++seq, type: "request/context", time: T, data: { model: "deepseek-v4-pro", provider: "magpie" } });
foldEvent(st4, {
  seq: ++seq, type: "assistant/attempt", time: T,
  data: { turn: 1, step: 1, stream: [{ chunk: { type: "usage", usage: { inputTokens: 0, outputTokens: 1_000_000, cacheReadTokens: 0 } } }] },
});
eq(st4.cost, 27, "回退到会话级 Pro 后按 Pro 计价");

// ---------- 8. provider 感知的歧义代号 ----------
// 同一短代号在不同路由组下可能指代不同模型，必须按 provider 区分，
// 否则会按错误单价计费（金额错但不报错，最难发现）。
console.log("[8] provider 感知的歧义代号");
const scoped = (model, provider) => resolveModel(model, provider)?.model.id ?? null;
is(scoped("mmodel", "auto"), "minimax-m3", "auto/mmodel = MiniMax-M3");
is(scoped("mmodel", "qodercn"), "minimax-m3.1-flash", "qodercn/mmodel = MiniMax-M3.1-Flash");
is(scoped("mmodel", "jet-hub-qodercn"), "minimax-m3.1-flash", "jet-hub-qodercn/mmodel 同上");
is(scoped("mmodel", "magpie"), "minimax-m3", "magpie 视同 auto");
is(scoped("kmodel_latest", "auto"), "kimi-k3", "auto/kmodel_latest = Kimi-K3");
is(scoped("kmodel_latest", "qodercn"), "kimi-k3.1-pro", "qodercn/kmodel_latest = Kimi-K3.1-Pro");
is(scoped("mmodel", ""), null, "无 provider 的歧义代号判为未计价（不猜）");
is(scoped("kmodel_latest", ""), null, "无 provider 的歧义代号判为未计价（不猜）");
// 含义一致的代号在任何 provider 下都应命中
is(scoped("dfmodel", "qodercn"), "deepseek-v4.1-flash", "qodercn/dfmodel = DeepSeek Flash");
is(scoped("dfmodel", "auto"), "deepseek-v4.1-flash", "auto/dfmodel = DeepSeek Flash");
is(scoped("dmodel", "qodercn"), "deepseek-v4-pro", "qodercn/dmodel = DeepSeek V4 Pro");
is(scoped("gmodel", "auto"), "glm-5.3", "auto/gmodel = GLM-5.3");
is(scoped("gfmodel", "qodercn"), "glm-5.3-flash", "qodercn/gfmodel = GLM-5.3-Flash");
is(scoped("qmodel_38max", "qodercn"), "qwen3.8-max", "qodercn/qmodel_38max = Qwen3.8-Max");
is(scoped("qfmodel", "auto"), "qwen3.8-flash", "auto/qfmodel = Qwen3.8-Flash");

// ---------- 9. 缓存写入口径 ----------
// cacheWrite 为 0  = 官方明确写入免费（如 MiMo 限时免费、Kimi K2 不支持写入）
// cacheWrite 为 null = 官方未单列写入价 → 按「未命中输入」价计
// 这两者不能混用，否则会把该收的钱算成 0，或把免费项多收钱。
console.log("[9] 缓存写入口径");
const writeCost = (id, prov) => {
  const r = resolveModel(id, prov);
  return priceSample(r, false, { uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 1e6, outputTokens: 0 }).amount;
};
eq(writeCost("step-5-preview"), 7, "step-5-preview 写入按未命中输入价 7 计（官方明说包含首次写入）");
eq(writeCost("hy4"), 6, "hy4 写入按未命中输入价 6 计");
eq(writeCost("deepseek-v4.1-flash"), 1, "DeepSeek Flash 空闲写入按输入价 1 计");
eq(writeCost("mimo-v2.6-pro"), 0, "MiMo 写入限时免费 → 0");
eq(writeCost("kimi-k2.6"), 0, "Kimi K2.6 不支持缓存写入 → 0");
eq(writeCost("qwen3.8-max"), 15, "通义 Max 有显式写入价 15");
eq(writeCost("claude-opus-5-5"), 5, "Claude Opus 5.5 写入价 5");

// ---------- 10. 完全忽略的模型 ----------
console.log("[10] 完全忽略的模型");
for (const x of ["space-bunny", "lmodel", "qodercn/lmodel", "deepseek-v4.1-flash-sg", "auto/deepseek-v4.1-flash-sg"]) {
  is(isIgnoredModel(x), true, x + " 应被完全忽略");
}
is(isIgnoredModel("deepseek-v4.1-flash"), false, "正常模型不被忽略");
is(isIgnoredModel("hy4free"), false, "hy4free 要计价，不被忽略");

// ---------- 11. Gemini 新模型（2026-12-01 官方定价页）----------
console.log("[11] Gemini 4 家族与 Decision 1");
is(resolveModel("gemini-4-carbon")?.model.id, "gemini-4-carbon", "gemini-4-carbon 可识别");
is(resolveModel("gemini-4carbon")?.model.id, "gemini-4-carbon", "无连字符写法也能识别");
// Carbon/Argon 于 2026-12-01 起由引导价 $2/$10/$0.10 涨为 $4/$20/$0.20。
eq(resolveModel("gemini-4-carbon")?.model.off.input, 4, "Carbon 输入已按 2026-12-01 生效价 4（非旧引导价 2）");
eq(resolveModel("gemini-4-carbon")?.model.off.output, 20, "Carbon 输出 20");
eq(resolveModel("gemini-4-carbon")?.model.off.cacheRead, 0.2, "Carbon 缓存命中 0.2");
is(resolveModel("gemini-4-carbon")?.vendor.currency, "USD", "Carbon 计美元");
// Argon 与 Carbon 同价，二者不应再停留在旧价。
eq(resolveModel("gemini-4-argon")?.model.off.input, 4, "Argon 同步为 4");
eq(resolveModel("gemini-4-argon")?.model.off.output, 20, "Argon 输出 20");

const carbon = resolveModel("gemini-4-carbon");
eq(priceSample(carbon, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 24, "Carbon 输入+输出各100万 = $24");

// Gemini 4 家族新增成员：Neon 与 Hydrogen（2026-12 定价页新增）
const neon = resolveModel("gemini-4-neon");
is(neon?.model.id, "gemini-4-neon", "gemini-4-neon 已纳入");
eq(neon?.model.off.input, 3, "Neon 输入 3");
eq(neon?.model.off.output, 15, "Neon 输出 15");
eq(priceSample(neon, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 18, "Neon 100万+100万 = $18");

const hydro = resolveModel("gemini-4-hydrogen");
is(hydro?.model.id, "gemini-4-hydrogen", "gemini-4-hydrogen 已纳入");
eq(hydro?.model.off.input, 1.5, "Hydrogen 输入 1.5");
eq(hydro?.model.off.output, 7.5, "Hydrogen 输出 7.5");
eq(priceSample(hydro, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 9, "Hydrogen 100万+100万 = $9");

// Decision 1：只计输入，输出恒为 0（官方：每题生成 0 个输出 token）
is(resolveModel("gemini-decision-1")?.model.id, "gemini-decision-1", "gemini-decision-1 可识别");
eq(resolveModel("gemini-decision-1")?.model.off.input, 0.1, "Decision 1 输入 0.1");
eq(resolveModel("gemini-decision-1")?.model.off.output, 0, "Decision 1 输出价 0");
const decision = resolveModel("gemini-decision-1");
eq(priceSample(decision, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 0.1, "Decision 1 输入100万+输出100万 只计 $0.1");

// ---------- 12. 通义：折扣价与 qwen4-max 正式价 ----------
console.log("[12] 通义 qwen3.7-plus 折扣价与 qwen4-max");
const q37 = resolveModel("qwen3.7-plus");
eq(q37?.model.off.input, 1.6, "qwen3.7-plus 用实付价 1.6（不是原价 2）");
eq(q37?.model.off.output, 6.4, "qwen3.7-plus 实付输出 6.4（不是原价 8）");
eq(priceSample(q37, false, { uncachedInputTokens: 100000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 100000 }).amount, 0.8, "10万+10万 = ¥0.8");
eq(priceSample(q37, false, { uncachedInputTokens: 300000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 300000 }).amount, 7.2, ">256K 档 30万+30万 = ¥7.2");

// qwen4-max：2026-11-16 上线的正式旗舰，有完整按量单价 10/30。
// 此前判断「只有 Token Plan 订阅、无按量价」是基于当时的价格页，已被官方 11 月更新推翻。
const q4 = resolveModel("qwen4-max");
is(q4?.model.id, "qwen4-max", "qwen4-max 已纳入价目表");
eq(q4?.model.off.input, 10, "qwen4-max 输入 10 元");
eq(q4?.model.off.output, 30, "qwen4-max 输出 30 元");
is(q4?.vendor.currency, "CNY", "qwen4-max 计人民币");
eq(priceSample(q4, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 40, "100万+100万 = ¥40");

// 路由组代号必须能落到 qwen4-max，否则线上样本会被判为未计价。
is(resolveModel("group/qwen4", "group")?.model.id, "qwen4-max", "group/qwen4 路由组代号可识别");
is(resolveModel("qwen4")?.model.id, "qwen4-max", "裸 qwen4 也可识别");
// preview 已于 2026-11-25 下线，请求由 qwen4-max 承接并按同价计费。
is(resolveModel("qwen4-max-preview")?.model.id, "qwen4-max", "qwen4-max-preview 归入 qwen4-max（已下线，同价承接）");
// qwen4-preview 从未存在过（官方 404），不应被误认。
is(resolveModel("qwen4-preview"), null, "qwen4-preview 不存在（官方 404）");

// ---------- 12b. 阶跃 step-5 正式版 ----------
console.log("[12b] 阶跃 step-5 与 step-5-preview 同价");
const s5 = resolveModel("step-5");
is(s5?.model.id, "step-5", "step-5 已纳入（正式旗舰，非 preview 改名）");
eq(s5?.model.off.input, 7, "step-5 输入 7 元");
eq(s5?.model.off.output, 20, "step-5 输出 20 元");
eq(s5?.model.off.cacheRead, 0.7, "step-5 缓存命中 0.70 元");
eq(priceSample(s5, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 27, "step-5 100万+100万 = ¥27");
// 官方定价表里两行逐项相同，必须保持一致，否则同一请求会因选到不同 id 而算出不同金额。
const s5p = resolveModel("step-5-preview");
eq(s5p?.model.off.input, 7, "step-5-preview 输入同为 7");
eq(s5p?.model.off.output, 20, "step-5-preview 输出同为 20");

// ---------- 12c. OpenAI GPT-6.2 与 Anthropic Fable 5.2 ----------
console.log("[12c] GPT-6.2 系列与 Claude Fable 5.2");
const g62a = resolveModel("gpt-6.2-astra");
is(g62a?.model.id, "gpt-6.2-astra", "gpt-6.2-astra 已纳入");
eq(g62a?.model.off.input, 8, "gpt-6.2-astra 输入 8");
eq(g62a?.model.off.output, 40, "gpt-6.2-astra 输出 40");
eq(priceSample(g62a, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 48, "astra 100万+100万 = $48");

const g62s = resolveModel("gpt-6.2-sol");
eq(g62s?.model.off.input, 2, "gpt-6.2-sol 输入 2");
eq(g62s?.model.off.output, 10, "gpt-6.2-sol 输出 10");
eq(priceSample(g62s, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 12, "sol 100万+100万 = $12");

// Fable 5.2 的缓存读取是 0.025x 而非 0.1x，这条断言锁住倍率，避免被套用通用规则。
const f52 = resolveModel("claude-fable-5-2");
eq(f52?.model.off.input, 8, "Fable 5.2 输入 8");
eq(f52?.model.off.output, 40, "Fable 5.2 输出 40");
eq(f52?.model.off.cacheRead, 0.2, "Fable 5.2 缓存读取 0.20（0.025x，非 0.1x）");
// Mythos 5.2 与 Fable 5.2 同规格同价，合并为一条，两个名字都要能落到同一模型。
is(resolveModel("claude-mythos-5-2")?.model.id, "claude-fable-5-2", "Mythos 5.2 归入 Fable 5.2（同价同规格）");

// ---------- 12d. 混元 Hy4 系列 ----------
console.log("[12d] 混元 Hy4 与 Hy4 Flash");
const hy4 = resolveModel("hy4");
eq(hy4?.model.off.input, 6, "hy4 标准刊例价 6（限时 5 折按口径不计）");
eq(hy4?.model.off.output, 18, "hy4 输出 18");
eq(hy4?.model.off.cacheRead, 0.3, "hy4 缓存命中 0.3");

const hy4f = resolveModel("hy4-flash");
is(hy4f?.model.id, "hy4-flash", "hy4-flash 已纳入（混元4 轻量版）");
eq(hy4f?.model.off.input, 0.5, "hy4-flash 输入 0.5");
eq(hy4f?.model.off.output, 2, "hy4-flash 输出 2");
eq(priceSample(hy4f, false, { uncachedInputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount, 2.5, "hy4-flash 100万+100万 = ¥2.5");

// ---------- 12e. 2026-12 新模型（GLM-5.4 / Kimi K3.2 Flash / MiniMax M4）----------
console.log("[12e] 2026-12 新模型：GLM-5.4、Kimi K3.2 Flash、MiniMax M4");
const glm54 = resolveModel("glm-5.4");
is(glm54?.model.id, "glm-5.4", "glm-5.4 已纳入（2026-12-02 API 开放）");
eq(glm54?.model.off.input, 8, "glm-5.4 输入 8");
eq(glm54?.model.off.output, 28, "glm-5.4 输出 28");
eq(glm54?.model.off.cacheRead, 2, "glm-5.4 缓存命中 2");
is(resolveModel("auto/glm-5.4")?.model.id, "glm-5.4", "auto/glm-5.4 可识别");
is(resolveModel("workbuddy/glm-5.4")?.model.id, "glm-5.4", "workbuddy/glm-5.4 可识别");

const k32 = resolveModel("kimi-k3.2-flash");
is(k32?.model.id, "kimi-k3.2-flash", "kimi-k3.2-flash 已纳入");
eq(k32?.model.off.input, 2, "kimi-k3.2-flash 输入 2");
eq(k32?.model.off.output, 8, "kimi-k3.2-flash 输出 8");
eq(k32?.model.off.cacheRead, 0.04, "kimi-k3.2-flash 缓存命中 0.04");
eq(k32?.model.off.cacheWrite, 2, "kimi-k3.2-flash 缓存写（5min 档）2");
is(resolveModel("auto/kimi-k3.2-flash")?.model.id, "kimi-k3.2-flash", "auto/kimi-k3.2-flash 可识别");

const m4 = resolveModel("minimax-m4");
is(m4?.model.id, "minimax-m4", "minimax-m4 已纳入");
eq(m4?.model.off.input, 5, "minimax-m4 输入 5");
eq(m4?.model.off.output, 20, "minimax-m4 输出 20");
eq(m4?.model.off.cacheRead, 0.3, "minimax-m4 缓存读 0.3");
is(resolveModel("MiniMax-M4")?.model.id, "minimax-m4", "MiniMax-M4 大小写不敏感");
eq(resolveModel("minimax-m4-highspeed")?.model.off.input, 10, "minimax-m4-highspeed 输入 10");

// ---------- 12f. 2026-12 海外新模型 ----------
console.log("[12f] 2026-12 海外新模型：Gemini Helium / GPT-6.3 Astra / Claude Opus 5.6");
const helium = resolveModel("gemini-helium");
is(helium?.model.id, "gemini-helium", "gemini-helium 已纳入");
eq(helium?.model.off.input, 1.5, "gemini-helium 输入 1.5");
eq(helium?.model.off.output, 7.5, "gemini-helium 输出 7.5");
eq(helium?.model.off.cacheRead, 0.075, "gemini-helium 缓存读 0.075");

is(resolveModel("gemini-decision-2")?.model.id, "gemini-decision-2", "gemini-decision-2 已纳入");
eq(resolveModel("gemini-decision-2")?.model.off.output, 0, "gemini-decision-2 输出为 0");

const g63 = resolveModel("gpt-6.3-astra");
is(g63?.model.id, "gpt-6.3-astra", "gpt-6.3-astra 已纳入");
eq(g63?.model.off.input, 8, "gpt-6.3-astra 输入 8");
eq(g63?.model.off.output, 40, "gpt-6.3-astra 输出 40");
// >272K 输入整单按 Long 档。
eq(priceSample(g63, false, { uncachedInputTokens: 272001, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 1e6 }).amount,
  0.272001 * 16 + 60, "gpt-6.3-astra 超 272K 走 Long 档 16/60");

is(resolveModel("claude-opus-5-6")?.model.id, "claude-opus-5-6", "claude-opus-5-6 已纳入");
eq(resolveModel("claude-opus-5-6")?.model.off.input, 4, "claude-opus-5-6 输入 4");
eq(resolveModel("claude-opus-5-6")?.model.off.output, 20, "claude-opus-5-6 输出 20");
eq(resolveModel("claude-sonnet-5-6")?.model.off.input, 2, "claude-sonnet-5-6 输入 2");
eq(resolveModel("claude-sonnet-5-6")?.model.off.output, 10, "claude-sonnet-5-6 输出 10");

is(resolveModel("qwen4-35b-a3b")?.model.id, "qwen4-35b-a3b", "qwen4-35b-a3b（Qwen4 开源版）已纳入");
eq(resolveModel("qwen4-35b-a3b")?.model.off.input, 0.4, "qwen4-35b-a3b 输入 0.4");
eq(resolveModel("qwen4-35b-a3b")?.model.off.output, 2.4, "qwen4-35b-a3b 输出 2.4");
is(resolveModel("deepseek-v4.1-flash-1214")?.model.id, "deepseek-v4.1-flash", "deepseek-v4.1-flash-1214 快照别名可识别");
is(resolveModel("hy4.1-flash")?.model.id, "hy4-flash", "hy4.1-flash（Hy4 flash 显示名）归到 hy4-flash");

// ---------- 13. DSH 0.4 兼容性（manifest 静态契约）----------
// 这些是「装得上、起得来」的硬条件，退化后 DSH 会直接拒绝安装或在页面上崩掉，
// 所以用测试锁住，避免以后改 package.json / client.js 时无声破坏。
console.log("[13] DSH 0.4 兼容性");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

is(typeof pkg.engines?.dsh, "string", "manifest 必须声明 engines.dsh（DSH 优先按它判定兼容性）");
// 0.4.0-rc.1 是当前运行版本（dsh-doc：下界照抄当前版本的预发布后缀）。
is(semverSatisfies("0.4.0-rc.1", pkg.engines.dsh), true, "engines.dsh 必须覆盖当前 0.4.0-rc.1");
is(semverSatisfies("0.4.0", pkg.engines.dsh), true, "engines.dsh 应覆盖 0.4.0 正式版");
is(semverSatisfies("0.3.0-rc.5", pkg.engines.dsh), false, "engines.dsh 不应再宣称支持 0.3.x");
is(semverSatisfies("0.5.0", pkg.engines.dsh), false, "engines.dsh 不应宣称支持 0.5.0");

// 0.3 重新把 ui-slots / ui-primitives 作为独立 client 包提供（0.2.2-rc.3 里曾缺失）。
// 官方包（如 dsh-client-ui-schedule）会在 dsh.client.inject 里声明 ui-primitives；
// 我们的 client 直接 require 它，所以也要声明回来。
is((pkg.dsh?.client?.inject ?? []).includes("@deepseek-ai/dsh-client-ui-primitives"), true,
  "dsh.client.inject 应重新声明 @deepseek-ai/dsh-client-ui-primitives（0.3 起它是独立包）");
is(Object.hasOwn(pkg.peerDependencies ?? {}, "@deepseek-ai/dsh-client-ui-primitives"), false,
  "peerDependencies 不需要再声明 ui-primitives（engines.dsh 命中后不看 peer）");

// DSH 0.3 起 webServer.register 的 auth 默认 required：插件路由要显式声明 anonymous
// 才能保持此前（0.2.x）的公开读取行为。用源码断言锁住。
const indexSrc = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
is(/auth\s*:\s*["']anonymous["']/.test(indexSrc), true, "插件路由必须显式声明 auth: anonymous（0.3 默认 required）");

// 图标：保持电池（数据库）图标优先，避免与相邻的官方 token pill 的 sparkle 重复；
// 同时保留回退链，任一版本缺图标都不会把整个 pill 弄崩。
const clientSrc = readFileSync(new URL("../client/client.js", import.meta.url), "utf8");
const iconExpr = clientSrc.match(/const CostIcon =([\s\S]*?);/)?.[1] ?? "";
is(/IconDatabaseOutlineRegular/.test(iconExpr), true, "CostIcon 必须优先使用 IconDatabaseOutlineRegular（电池图标）");
// 关键回归：sparkle 不能排在 Database 之前，否则又会出现两个 sparkle 并排的重复图标。
is(
  iconExpr.indexOf("IconDatabaseOutlineRegular") < iconExpr.indexOf("IconSparkle"),
  true,
  "电池图标必须排在 sparkle 之前（否则与官方 token pill 图标重复）",
);
is(/primitives\s*\|\|\s*\{\}/.test(clientSrc), true, "client 需对 primitives 缺失做防御");;

// ---------- 14. 用量统计（参考项目 usage-ui / usage-index 口径）----------
console.log("[14] 用量统计：byDay 按日累计、usageSummary 的今日/本周/本月/累计");
is(weekStartOf("2026-12-24"), "2026-12-21", "周四 → 本周一 12-21");
is(weekStartOf("2026-12-21"), "2026-12-21", "周一 → 自身");
is(weekStartOf("2026-12-27"), "2026-12-21", "周日仍属于本周一 12-21");

const daySt = emptyEntry();
is(typeof daySt.byDay, "object", "emptyEntry 带 byDay 对象");
seq = 0;
const evAt = (iso, model, usage) => ({
  seq: ++seq, type: "assistant/message", time: Date.parse(iso),
  data: { turn: 1, step: seq, usage, message: { source: { model } } },
});
foldEvent(daySt, evAt("2026-12-24T04:00:00Z", "deepseek-v4.1-flash",
  { inputTokens: 1000, outputTokens: 200, cacheReadTokens: 300, cacheWriteTokens: 0 }));
const dd = daySt.byDay["2026-12-24"]["deepseek-v4.1-flash"];
is(dd.total, 1500, "byDay total = uncached + cacheRead + cacheWrite + output");
eq(dd.uncached, 1000, "byDay uncached");
eq(dd.cacheRead, 300, "byDay cacheRead");
eq(dd.output, 200, "byDay output");
eq(dd.requests, 1, "byDay requests = 1");

// 重试替换：byDay 也要同步回滚，不能累加两次
const daySt2 = emptyEntry();
seq = 0;
const dayEv2 = (usage) => ({
  seq: ++seq, type: "assistant/message", time: Date.parse("2026-12-24T04:00:00Z"),
  data: { turn: 1, step: 1, usage, message: { source: { model: "deepseek-v4.1-flash" } } },
});
foldEvent(daySt2, dayEv2({ inputTokens: 1000000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }));
foldEvent(daySt2, dayEv2({ inputTokens: 2000000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }));
eq(daySt2.byDay["2026-12-24"]["deepseek-v4.1-flash"].total, 2000000, "重试替换后 byDay 不漂移");
eq(daySt2.byDay["2026-12-24"]["deepseek-v4.1-flash"].requests, 1, "重试替换后 byDay requests 仍为 1");

// usageSummary：今日 / 本周（周一起）/ 本月 / 累计
const sumSt = emptyEntry();
seq = 0;
const u1 = { inputTokens: 1000000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
foldEvent(sumSt, evAt("2026-12-24T04:00:00Z", "deepseek-v4.1-flash", u1)); // 今天
foldEvent(sumSt, evAt("2026-12-21T04:00:00Z", "deepseek-v4.1-flash", u1)); // 本周一
foldEvent(sumSt, evAt("2026-12-20T04:00:00Z", "deepseek-v4.1-flash", u1)); // 上周日（本月）
foldEvent(sumSt, evAt("2026-11-30T04:00:00Z", "deepseek-v4.1-flash", u1)); // 上月
const NOW_MS = Date.parse("2026-12-24T12:00:00+08:00");
const us = usageSummary({ s1: sumSt }, NOW_MS);
is(us.today, "2026-12-24", "usageSummary today=2026-12-24");
is(us.weekStart, "2026-12-21", "usageSummary weekStart=2026-12-21");
eq(us.totals.today, 1000000, "今日用量=1M");
eq(us.totals.week, 2000000, "本周用量=2M（周一+今天）");
eq(us.totals.month, 3000000, "本月用量=3M");
eq(us.totals.total, 4000000, "累计用量=4M");
is(us.models[0].model, "deepseek-v4.1-flash", "按模型汇总含模型 id");
eq(us.models[0].total, 4000000, "按模型汇总 total=4M");
eq(us.models[0].uncached, 4000000, "按模型汇总 uncached");
is(us.timeZone, "Asia/Shanghai", "时区标注 Asia/Shanghai");

// 重置本次会话不再删除会话数据
is(/delete\s+state\.sessions/.test(indexSrc), false, "reset 不再 delete state.sessions");
is(/\/ds-cost\/usage/.test(indexSrc), true, "host 暴露 /ds-cost/usage");
is(/usage\.open/.test(clientSrc), true, "client 提供「统计用量」入口");
is(/usage\.local/.test(clientSrc), true, "client 提供本地统计文案");
// 样式热同步护栏：ensureStyles 不能只判断 tag 存在，必须同步 textContent === SHEET，
// 否则热重载后新增的样式类全部裸奔（渲染成无样式 HTML）。
is(/tag\.textContent\s*!==\s*SHEET/.test(clientSrc), true, "ensureStyles 必须同步最新 SHEET（不能只在不存在时注入）");
for (const cls of ["cmx-u-backdrop", "cmx-u-modal", "cmx-u-heat", "cmx-u-cell", "cmx-u-table", "cmx-u-totals"]) {
  is(clientSrc.includes("." + cls + "{") || clientSrc.includes('"' + cls), true, "样式表包含 ." + cls);
}
is(/ensureStyles\(\);\s*\n\s*const \{ t, onClose \}/.test(clientSrc), true, "UsageDashboard 渲染前确保样式已同步");
is(/usage\.week/.test(clientSrc), true, "client 提供本周用量字段");

// ---------- 15. 用量统计浮层结构、图标位置固定、jsx 调用合法性 ----------
console.log("[15] 用量统计浮层对齐参考项目，图标/pill 位置固定，jsx 调用合法");
is(us.weekTokens, 2000000, "usageSummary 暴露 weekTokens（本周）");
is(us.todayTokens, 1000000, "usageSummary 暴露 todayTokens（今日）");
is(Array.isArray(us.days), true, "usageSummary 下发 days[]（参考项目同构）");
is(Object.keys(us.days[us.days.length - 1].models).length > 0, true, "days[].models 非空");
is(typeof us.costByCurrency, "object", "累计金额按币种分开（costByCurrency）");
is(/cmx-u-modal/.test(clientSrc), true, "client 有独立大浮层 cmx-u-modal");
is(/usage\.tabOverview/.test(clientSrc), true, "client 有「活动概览」tab");
is(/usage\.tabDetails/.test(clientSrc), true, "client 有「用量详情」tab");
is(/cmx-u-entry/.test(clientSrc), true, "计费栏底部有固定入口行 cmx-u-entry");
is(/name: "conversation\.composer\.dock"/.test(clientSrc) && /order: 2/.test(clientSrc), true, "pill 固定注册在 conversation.composer.dock order 2（位于官方 activity/usage 之后、上下文之前）");

// jsxRuntime.jsx(type, props, key) 的第 3 个参数只能是 key（字符串/数字），绝不能把 children 数组/对象传进第 3 参数。
{
  const re = /jsxRuntime\.(jsx|jsxs)\(/g;
  let m, badJsx = 0;
  while ((m = re.exec(clientSrc)) !== null) {
    let i = m.index + m[0].length, depth = 0, inStr = null, args = [], cur = "";
    for (; i < clientSrc.length; i++) {
      const c = clientSrc[i], p = clientSrc[i - 1];
      if (inStr) { cur += c; if (c === inStr && p !== "\\") inStr = null; continue; }
      if (c === "'" || c === '"' || c === "`") { inStr = c; cur += c; continue; }
      if (c === "(" || c === "[" || c === "{") { depth++; cur += c; continue; }
      if (c === ")" && depth === 0) { args.push(cur.trim()); break; }
      if (c === ")") { depth--; cur += c; continue; }
      if (c === "]" || c === "}") { depth--; cur += c; continue; }
      if (c === "," && depth === 0) { args.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if ((args.length >= 3 && (args[2].startsWith("[") || args[2].startsWith("{"))) ||
        (args.length === 2 && args[1].startsWith("["))) badJsx += 1;
  }
  is(badJsx, 0, "所有 jsx/jsxs 调用都把 children 放在 props 里（无第 3 参数传数组）");
}

// ---------- 16. v0.4.2 本地自定义价格覆盖表 & 复制账单入口 ----------
console.log("[16] 自定义价格覆盖表（别名/折扣/作用域/全局倍率/错误隔离）与复制账单按钮");
{
  const emptyOv = parseOverride(null);
  is(emptyOv.loaded === false && emptyOv.count === 0 && emptyOv.errors.length === 0, true, "空覆盖表不产生副作用");

  const aliasOv = parseOverride({ models: { "my-code": "deepseek-v4.1-flash" } });
  const aliasR = resolveWithOverride("my-code", undefined, aliasOv);
  const u1m = { uncachedInputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
  const aliasAmt = priceSample(aliasR, false, u1m).amount;
  const builtinAmt = priceSample(resolveModel("deepseek-v4.1-flash"), false, u1m).amount;
  is(aliasR !== null && aliasR.model.id.startsWith("override:"), true, "字符串别名命中并带 override 前缀 id");
  is(Math.abs(aliasAmt - builtinAmt) < 1e-9, true, "字符串别名单价与内置模型一致");
  const merged = buildMergedPricing(PRICING, aliasOv);
  is(merged.vendors.some((v) => v.models.some((m) => m.id === aliasR.model.id)), true, "合并 pricing 中包含别名模型单价供面板展示");

  const discOv = parseOverride({ models: { "my-code": { aliasOf: "deepseek-v4.1-flash", multiplier: 0.5, label: "私有5折" } } });
  const discAmt = priceSample(resolveWithOverride("my-code", undefined, discOv), false, u1m).amount;
  is(Math.abs(discAmt - builtinAmt * 0.5) < 1e-9, true, "aliasOf 附加 0.5 倍率后金额恰好减半");
  is(resolveWithOverride("my-code", undefined, discOv).model.label === "私有5折", true, "别名支持自定义显示 label");

  const scopedOv = parseOverride({
    models: {
      "relay-x": { input: 10, output: 20, currency: "CNY" },
      "prov-a/relay-x": { input: 4, output: 8, currency: "CNY" },
    },
  });
  const aAmt = priceSample(resolveWithOverride("relay-x", "prov-a", scopedOv), false, u1m).amount;
  const bAmt = priceSample(resolveWithOverride("relay-x", "prov-b", scopedOv), false, u1m).amount;
  is(aAmt === 4 && bAmt === 10, true, "provider 作用域键优先于裸短名，不同路由组同代号分开计价");

  const peakOv = parseOverride({ models: { "pk": { input: 3, output: 6, peak: { input: 6, output: 12 } } } });
  const pkR = resolveWithOverride("pk", undefined, peakOv);
  is(priceSample(pkR, true, u1m).amount === 6 && priceSample(pkR, false, u1m).amount === 3, true, "自定义单价支持 peak/off 峰谷两档");

  const usdOv = parseOverride({ models: { "usd-relay": { input: 2, output: 10, currency: "USD" } } });
  const stUsd = emptyEntry();
  foldEvent(stUsd, { seq: 1, type: "assistant/message", time: Date.parse("2026-12-27T12:00:00Z"),
    data: { turn: 1, step: 1, usage: { inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 0, cacheWriteTokens: 0 },
      message: { source: { model: "usd-relay", provider: "custom-relay" } } } }, { override: usdOv });
  is(stUsd.unknownSamples === 0 && Math.abs((stUsd.costByCurrency.USD?.cost ?? 0) - 12) < 1e-9 && !stUsd.costByCurrency.CNY, true,
    "foldEvent 传入 override 后未知模型可计价且计入 USD 不混入 CNY");

  const beforeBuiltin = priceSample(resolveModel("deepseek-v4.1-flash"), false, u1m).amount;
  const globalMultOv = parseOverride({ multiplier: 0.5, models: {} });
  const scaledBuiltin = resolveWithOverride("deepseek-v4.1-flash", undefined, globalMultOv);
  is(Math.abs(priceSample(scaledBuiltin, false, u1m).amount - beforeBuiltin * 0.5) < 1e-9, true, "全局 multiplier 作用于未单独覆盖的内置模型");
  is(priceSample(resolveModel("deepseek-v4.1-flash"), false, u1m).amount === beforeBuiltin, true, "缩放不污染内置 PRICING 原表");

  const badOv = parseOverride({ models: { "bad1": { input: 2 }, "bad2": { input: 1, output: 2, currency: "EUR" }, "bad3": { input: -5, output: 2 }, "good": "deepseek-v4-pro" } });
  is(badOv.errors.length === 3 && badOv.count === 1 && badOv.errors.length >= 0, true, "非法覆盖条目逐条跳过并记入 errors，合法条目不受影响");
  is(parseOverride([1, 2, 3]).errors.length >= 1, true, "非对象根节点不抛异常并给出错误提示");
  is(foldEvent(emptyEntry(), { type: "turn/start" }) === true, true, "foldEvent 不传第三参向后兼容");
  is(clientSrc.includes("cmx-copy") && clientSrc.includes("copyBill") && clientSrc.includes("title: tip"), true, "前端含「复制账单」按钮与峰谷悬停提示");
}

console.log("");
console.log("通过 " + pass + " 项，失败 " + fail + " 项");
process.exit(fail === 0 ? 0 : 1);
