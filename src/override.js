/**
 * dsh-costbar 本地自定义价格覆盖表（纯函数模块，不依赖 DSH 运行时，可独立测试）
 *
 * 配置文件：<DSH_HOME>/cost-meter-pricing-override.json（可选；文件不存在 = 完全走内置价目表）。
 *
 * 支持三种写法（键为模型名，可用 "provider/model" 限定路由组/provider）：
 * 1. 字符串别名简写：
 *      "my-private-code": "deepseek-v4.1-flash"
 *    → 按内置模型的官方单价计价。
 * 2. 对象别名 / 折扣：
 *      "my-private-code": { "aliasOf": "deepseek-v4.1-flash", "label": "私有代号", "multiplier": 0.5 }
 *    → 按内置模型价格的 0.5 倍计价。
 * 3. 自定义单价（单位：每百万 tokens）：
 *      "my-relay": { "label": "自建中转", "currency": "CNY", "input": 1.5, "output": 6, "cacheRead": 0.15 }
 *    可选 "peak": { "input": 3, "output": 12, "cacheRead": 0.3 } → 配置了 peak 就启用峰谷价，顶层为空闲价。
 * 顶层可选 "multiplier": 0.6 → 对所有未被单独指定 multiplier 的价格整体乘系数（如中转折扣 6 折）。
 *
 * 匹配顺序（用户覆盖优先于内置表）：
 *   provider 作用域键 (provider/model) → 原始全名 (含 /) → 去前缀短名 → 内置 resolveModel()
 * 所有被覆盖/缩放的条目生成独立的 model.id（"override:..."），保证面板「按模型金额」与
 * 「当前单价」展示完全一致，不污染内置官方价目表。
 */

import { resolveModel } from "./pricing.js";

const norm = (s) => String(s ?? "").trim().toLowerCase();
const stripP = (s) => { const i = s.lastIndexOf("/"); return i >= 0 ? s.slice(i + 1) : s; };

function num(v) {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}

function scaleRates(rates, mult) {
  if (!rates || typeof rates !== "object") return undefined;
  const out = {
    input: Number(rates.input ?? 0) * mult,
    output: Number(rates.output ?? 0) * mult,
    cacheRead: Number(rates.cacheRead ?? 0) * mult,
  };
  if (rates.cacheWrite !== null && rates.cacheWrite !== undefined) {
    out.cacheWrite = Number(rates.cacheWrite) * mult;
  } else if ("cacheWrite" in rates) {
    out.cacheWrite = rates.cacheWrite;
  }
  if ("upTo" in rates) out.upTo = rates.upTo;
  return out;
}

function scaleModelForId(builtinResolved, id, label, mult) {
  const { vendor, model } = builtinResolved;
  const m = { id, label: label || model.label || model.id };
  if (Array.isArray(model.tiers) && model.tiers.length > 0) {
    m.tiers = model.tiers.map((t) => scaleRates(t, mult));
  } else {
    if (model.peak) m.peak = scaleRates(model.peak, mult);
    if (model.off) m.off = scaleRates(model.off, mult);
    if (!m.peak && !m.off) m.off = { input: 0, output: 0, cacheRead: 0 };
  }
  return {
    vendor: { label: vendor.label || "内置", currency: vendor.currency, peakEnabled: vendor.peakEnabled === true },
    model: m,
  };
}

/** 空覆盖表（不含任何覆盖与倍率）。 */
export function parseOverride(raw) {
  const ov = {
    loaded: false,
    updatedAt: null,
    multiplier: 1,
    entries: new Map(),     // normKey -> preparedEntry { resolved, currency }
    count: 0,
    errors: [],
    _extraCache: new Map(), // 全局 multiplier 作用于未命中内置模型时的缓存
    pricingMerged: null,    // 由 buildMergedPricing 填充
  };
  if (raw === null || raw === undefined) {
    ov.pricingMerged = buildMergedPricingCache(ov);
    return ov;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    ov.errors.push("根节点必须是 JSON 对象");
    ov.pricingMerged = buildMergedPricingCache(ov);
    return ov;
  }
  ov.loaded = true;
  if (typeof raw.updatedAt === "string") ov.updatedAt = raw.updatedAt;

  if (raw.multiplier !== undefined) {
    const m = typeof raw.multiplier === "number" && Number.isFinite(raw.multiplier) && raw.multiplier > 0 ? raw.multiplier : null;
    if (m === null) ov.errors.push('顶层 "multiplier" 必须是大于 0 的数字，已忽略该项');
    else ov.multiplier = m;
  }

  const models = raw.models;
  if (models === undefined) {
    ov.pricingMerged = buildMergedPricingCache(ov);
    return ov;
  }
  if (models === null || typeof models !== "object" || Array.isArray(models)) {
    ov.errors.push('"models" 必须是 { "模型名": 规则 } 对象，已忽略 models');
    ov.pricingMerged = buildMergedPricingCache(ov);
    return ov;
  }

  for (const [rawKey, spec] of Object.entries(models)) {
    const k = norm(rawKey);
    if (k === "") { ov.errors.push("存在空模型名键，已跳过"); continue; }

    // 简写：字符串 → aliasOf
    if (typeof spec === "string") {
      const builtin = resolveModel(spec);
      if (!builtin) { ov.errors.push(`"${rawKey}" 指向的内置模型 "${spec}" 不存在，已跳过`); continue; }
      const id = "override:" + k;
      ov.entries.set(k, {
        resolved: scaleModelForId(builtin, id, rawKey, ov.multiplier),
      });
      continue;
    }

    if (spec === null || typeof spec !== "object" || Array.isArray(spec)) {
      ov.errors.push(`"${rawKey}" 的规则必须是字符串或对象，已跳过`);
      continue;
    }

    const label = typeof spec.label === "string" && spec.label.trim() !== "" ? spec.label.trim() : undefined;

    // aliasOf 对象形式
    if (spec.aliasOf !== undefined) {
      if (typeof spec.aliasOf !== "string" || spec.aliasOf.trim() === "") {
        ov.errors.push(`"${rawKey}" 的 aliasOf 必须是非空字符串，已跳过`);
        continue;
      }
      const builtin = resolveModel(spec.aliasOf);
      if (!builtin) { ov.errors.push(`"${rawKey}" 的 aliasOf "${spec.aliasOf}" 不在内置价目表中，已跳过`); continue; }
      const localMult = num(spec.multiplier) ?? (spec.multiplier === undefined ? 1 : -1);
      if (localMult <= 0) { ov.errors.push(`"${rawKey}" 的 multiplier 必须大于 0，已跳过`); continue; }
      const id = "override:" + k;
      ov.entries.set(k, {
        resolved: scaleModelForId(builtin, id, label || builtin.model.label, ov.multiplier * localMult),
      });
      continue;
    }

    // 自定义单价形式：input 与 output 必填非负数字，避免漏写导致免费/错价
    const inRate = num(spec.input);
    const outRate = num(spec.output);
    if (inRate === null || outRate === null) {
      ov.errors.push(`"${rawKey}" 自定义单价必须提供非负数字 input 和 output，已跳过`);
      continue;
    }
    let currency = typeof spec.currency === "string" ? spec.currency.trim().toUpperCase() : "CNY";
    if (currency !== "CNY" && currency !== "USD") {
      ov.errors.push(`"${rawKey}" 的 currency 只能是 "CNY" 或 "USD"（收到 "${currency}"），已跳过`);
      continue;
    }
    const localMultRaw = spec.multiplier === undefined ? 1 : (num(spec.multiplier) ?? -1);
    if (localMultRaw <= 0) { ov.errors.push(`"${rawKey}" 的 multiplier 必须大于 0，已跳过`); continue; }
    const mult = ov.multiplier * localMultRaw;

    const cacheRead = spec.cacheRead !== undefined ? num(spec.cacheRead) : 0;
    if (cacheRead === null) { ov.errors.push(`"${rawKey}" 的 cacheRead 必须是非负数字，已跳过`); continue; }
    const cacheWrite = spec.cacheWrite !== undefined ? num(spec.cacheWrite) : null;

    const off = { input: inRate * mult, output: outRate * mult, cacheRead: cacheRead * mult };
    if (cacheWrite !== null) off.cacheWrite = cacheWrite * mult;

    let peak = null;
    let hasPeak = false;
    if (spec.peak !== undefined && spec.peak !== null) {
      if (typeof spec.peak !== "object" || Array.isArray(spec.peak)) {
        ov.errors.push(`"${rawKey}" 的 peak 必须是对象，已忽略 peak`);
      } else {
        const pi = num(spec.peak.input);
        const po = num(spec.peak.output);
        const pcr = spec.peak.cacheRead !== undefined ? num(spec.peak.cacheRead) : cacheRead;
        if (pi === null || po === null || pcr === null) {
          ov.errors.push(`"${rawKey}" 的 peak 必须含非负数字 input/output，已忽略 peak`);
        } else {
          peak = { input: pi * mult, output: po * mult, cacheRead: pcr * mult };
          hasPeak = true;
        }
      }
    }

    const model = { id: "override:" + k, label: label || rawKey, off };
    if (hasPeak) model.peak = peak;
    ov.entries.set(k, {
      resolved: {
        vendor: { label: "自定义价", currency, peakEnabled: hasPeak },
        model,
      },
    });
  }

  ov.count = ov.entries.size;
  ov.pricingMerged = buildMergedPricingCache(ov);
  return ov;
}

/**
 * 用覆盖表解析模型（用户覆盖 → 内置价格；全局 multiplier 作用于未覆盖的内置模型）。
 */
export function resolveWithOverride(model, provider, ov, builtinResolve = resolveModel) {
  if (!ov) return builtinResolve(model, provider);
  const raw = String(model ?? "");
  const nRaw = norm(raw);
  if (nRaw !== "") {
    // 1) provider 作用域键（如 magpie/my-code）
    const nProv = norm(provider);
    if (nProv !== "") {
      const scopedKey = nProv + "/" + norm(stripP(raw));
      const hitS = ov.entries.get(scopedKey);
      if (hitS) return hitS.resolved;
    }
    // 2) 原始完整名（含前缀）与裸短名
    const hitRaw = ov.entries.get(nRaw);
    if (hitRaw) return hitRaw.resolved;
    const nShort = norm(stripP(raw));
    if (nShort !== nRaw) {
      const hitShort = ov.entries.get(nShort);
      if (hitShort) return hitShort.resolved;
    }
  }

  // 3) 内置表（受全局 multiplier 影响）
  const builtin = builtinResolve(model, provider);
  if (builtin === null || ov.multiplier === 1) return builtin;
  const cacheKey = builtin.model.id + "@" + ov.multiplier;
  const cached = ov._extraCache.get(cacheKey);
  if (cached) return cached;
  const scaled = scaleModelForId(builtin, "override:builtin-" + cacheKey, builtin.model.label, ov.multiplier);
  ov._extraCache.set(cacheKey, scaled);
  ov.pricingMerged = buildMergedPricingCache(ov);
  return scaled;
}

function buildMergedPricingCache(ov) {
  const vendors = [];
  const cnyModels = [];
  const usdModels = [];
  const seen = new Set();
  const pushR = (r) => {
    if (!r || !r.model || !r.vendor) return;
    if (seen.has(r.model.id)) return;
    seen.add(r.model.id);
    const item = {
      id: r.model.id,
      label: r.model.label,
      off: r.model.off ?? r.model.peak ?? r.model.tiers?.[0],
    };
    if (r.model.peak) item.peak = r.model.peak;
    if (Array.isArray(r.model.tiers) && r.model.tiers.length > 0) {
      item.tiers = r.model.tiers;
      item.off = r.model.tiers[0];
      item.peak = r.model.tiers[0];
    }
    if (r.vendor.currency === "USD") usdModels.push(item); else cnyModels.push(item);
  };
  for (const e of ov.entries.values()) pushR(e.resolved);
  for (const r of ov._extraCache.values()) pushR(r);
  if (cnyModels.length) vendors.push({ label: "自定义价格 (CNY)", currency: "CNY", models: cnyModels });
  if (usdModels.length) vendors.push({ label: "自定义价格 (USD)", currency: "USD", models: usdModels });
  return vendors;
}

/** 生成带自定义模型单价的前端 pricing 副本（供 rateOf 展示单价行）。 */
export function buildMergedPricing(basePricing, ov) {
  if (!ov) return basePricing;
  return { ...basePricing, vendors: [...basePricing.vendors, ...(ov.pricingMerged ?? [])] };
}
