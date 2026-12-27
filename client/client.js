/**
 * dsh-cost-meter — 实时花费计量（browser half）
 *
 * 挂载点：官方 conversation.composer.dock slot（order 2）。
 *
 * 为什么是这个 slot：官方 dsh-client-ui-conversation 的 InputBar 里
 *   <div class="…dock">
 *     { renderSlot("conversation.composer.dock") }   // 0.4 起官方 chat 注册 activity(order 0) + usage(order 1)
 *     { <ContextMeter/> }                            // 上下文占用 meter，紧随 dock 之后
 *   </div>
 * 因此注册 order 2 即**精确落在官方「用量」pill 与「上下文」中间**，
 * 与两者同排、视觉一体，且不改动官方任何文件。
 *
 * 样式与官方 pill 对齐：图标 + 数字，13px、tabular-nums、同色变量、
 * hover 用 interactive-bg-hover，圆角用 --dsw-radius-sm。
 */
window.__ModuleLoader__.load({
  id: "dsh-costbar",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    let react = require("react");
    let react_dom = require("react-dom");
    let primitives = require("@deepseek-ai/dsh-client-ui-primitives");
    let jsxRuntime = require("react/jsx-runtime");

    const NS = "cost-meter";
    const zh = {
      "label": "花费",
      "title": "本次会话花费",
      "peak": "高峰",
      "off": "空闲",
      "now.peak": "当前为高峰时段",
      "now.off": "当前为空闲时段",
      "model": "模型",
      "samples": "采样",
      "unknown": "该模型不在价目表内，未计价（仅统计 token）",
      "reset": "重置本次会话",
      "reset.done": "已重置",
      "copyBill": "复制账单",
      "copyBill.done": "已复制 ✓",
      "detail.peak": "高峰花费",
      "t.uncached": "未缓存输入",
      "t.cacheRead": "缓存读取",
      "t.cacheWrite": "缓存写入",
      "t.output": "输出",
      "t.total": "合计 tokens",
      "t.hitRate": "缓存命中",
      "detail.off": "空闲花费",
      "detail.tokens": "已计量 tokens",
      "detail.unknown": "未计价采样",
      "loading": "计算中…",
      "live": "本轮累计中",
      "rate": "均价",
      "error": "计量服务不可用",
      "perMillion": "元 / 百万 tokens",
      "perMillionUsd": "美元 / 百万 tokens",
      "rates": "当前峰谷单价",
      "byModel": "按模型",
      "unpriced": "未计价",
      "multiCurrency": "多币种",
      "lang": "zh",
      "usage.open": "统计用量",
      "usage.today": "今日用量",
      "usage.week": "本周用量",
      "usage.month": "本月用量",
      "usage.weekUnit": "周",
      "usage.monthUnit": "月",
      "usage.total": "累计用量",
      "usage.costTotal": "累计金额",
      "usage.title": "用量统计",
      "usage.tabOverview": "活动概览",
      "usage.tabDetails": "用量详情",
      "usage.tokenActivity": "Token 活动",
      "usage.eachDay": "每格代表一天",
      "usage.eachWeek": "每格代表一周 · 周一开始",
      "usage.day": "天",
      "usage.everyDay": "每天",
      "usage.everyWeek": "每周",
      "usage.weekShort": "周",
      "usage.requests": "次请求",
      "usage.less": "少",
      "usage.more": "多",
      "usage.viewDetails": "查看明细",
      "usage.byModelStats": "按模型统计",
      "usage.approx": "约 ",
      "usage.perDay": "每日",
      "usage.perWeek": "每周",
      "usage.perMonth": "每月",
      "usage.iceberg": "冰山",
      "usage.icebergHint": "水线以上为新增，以下为缓存读取，上下同一比例尺",
      "usage.fresh": "新增",
      "usage.cacheRead": "缓存读取",
      "usage.cacheShort": "缓存",
      "usage.peak": "峰值",
      "usage.punchTitle": "模型 × 时间 · 打孔卡",
      "usage.punchHint": "圆面积代表 Token",
      "usage.sum": "合计",
      "usage.model": "模型",
      "usage.totalTok": "总 Token",
      "usage.uncached": "未缓存输入",
      "usage.output": "输出",
      "usage.cacheRate": "缓存率",
      "usage.hitCache": "缓存命中",
      "usage.cost": "换算金额",
      "usage.noData": "所选时段暂无用量记录",
      "usage.loading": "正在汇总用量…",
      "usage.failed": "用量统计不可用",
      "usage.close": "关闭",
      "usage.refresh": "刷新用量",
      "usage.local": "本地统计",
    };
    const en = {
      "label": "Cost",
      "title": "Session cost",
      "peak": "Peak",
      "off": "Off-peak",
      "now.peak": "Currently peak hours",
      "now.off": "Currently off-peak",
      "model": "Model",
      "samples": "Samples",
      "unknown": "Model not in the price table; counted as tokens only",
      "reset": "Reset this session",
      "reset.done": "Reset",
      "copyBill": "Copy bill",
      "copyBill.done": "Copied ✓",
      "detail.peak": "Peak cost",
      "t.uncached": "Uncached input",
      "t.cacheRead": "Cache read",
      "t.cacheWrite": "Cache write",
      "t.output": "Output",
      "t.total": "Total tokens",
      "t.hitRate": "Cache hit",
      "detail.off": "Off-peak cost",
      "detail.tokens": "Metered tokens",
      "detail.unknown": "Unbilled samples",
      "loading": "Calculating…",
      "live": "Accumulating",
      "rate": "Avg rate",
      "error": "Meter service unavailable",
      "perMillion": "CNY / 1M tokens",
      "perMillionUsd": "USD / 1M tokens",
      "rates": "Current rates",
      "byModel": "By model",
      "unpriced": "Unpriced",
      "multiCurrency": "Multi-currency",
      "lang": "en",
      "usage.open": "View usage stats",
      "usage.today": "Today",
      "usage.week": "This week",
      "usage.month": "This month",
      "usage.weekUnit": "Week",
      "usage.monthUnit": "Month",
      "usage.total": "All time",
      "usage.costTotal": "Total cost",
      "usage.title": "Usage stats",
      "usage.tabOverview": "Activity",
      "usage.tabDetails": "Usage details",
      "usage.tokenActivity": "Token activity",
      "usage.eachDay": "Each square is one day",
      "usage.eachWeek": "Each square is one week · starts Monday",
      "usage.day": "Day",
      "usage.everyDay": "Every day",
      "usage.everyWeek": "Every week",
      "usage.weekShort": "Week",
      "usage.requests": "requests",
      "usage.less": "Less",
      "usage.more": "More",
      "usage.viewDetails": "View details",
      "usage.byModelStats": "Usage by model",
      "usage.approx": "≈ ",
      "usage.perDay": "Daily",
      "usage.perWeek": "Weekly",
      "usage.perMonth": "Monthly",
      "usage.iceberg": "iceberg",
      "usage.icebergHint": "Above line: new · below: cache reads · same scale",
      "usage.fresh": "New",
      "usage.cacheRead": "Cache read",
      "usage.cacheShort": "Cache",
      "usage.peak": "Peak",
      "usage.punchTitle": "Model × time · punch card",
      "usage.punchHint": "Circle area = tokens",
      "usage.sum": "Total",
      "usage.model": "Model",
      "usage.totalTok": "Total tokens",
      "usage.uncached": "Uncached input",
      "usage.output": "Output",
      "usage.cacheRate": "Cache hit",
      "usage.hitCache": "Cache hit",
      "usage.cost": "Est. cost",
      "usage.noData": "No usage recorded in this period",
      "usage.loading": "Calculating…",
      "usage.failed": "Usage stats unavailable",
      "usage.close": "Close",
      "usage.refresh": "Refresh usage",
      "usage.local": "Local usage",
    };

    /**
     * 币种符号。
     *
     * 注意：前端**不再维护价目表副本**。此前 client.js 里有一份 FALLBACK_PRICES，
     * 与 host 的 PRICES 各写一遍，一旦两边不同步就会出现「面板显示的价格与实际计价不符」，
     * 更早还因 rates 为 undefined 抛 TypeError 导致面板一点就消失。
     * 现在价目表只由 host 通过 /ds-cost/session、/ds-cost/pricing 下发（字段 pricing）。
     */
    const SYMBOL = { CNY: "¥", USD: "$" };
    const symbolOf = (c) => SYMBOL[c] ?? "¥";

    const STYLE_ID = "dsh-costbar-styles";
    const SHEET = [
      ".cmx-root{box-sizing:border-box;min-width:0;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));justify-content:center;display:inline-flex;align-items:center}",
      // 唯一负责定位的元素：固定定位、底部锚定、限制高度，保证任何窗口尺寸下都在视口内。
      ".cmx-anchor{position:fixed;z-index:1100;max-height:calc(100vh - 80px);overflow:auto;overscroll-behavior:contain}",
      ".cmx-pill{cursor:pointer;white-space:nowrap;background:0 0;border:0;border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-tertiary);font-family:inherit;font-size:inherit;font-variant-numeric:tabular-nums;line-height:inherit;align-items:center;gap:5px;padding:1px 8px;display:inline-flex;outline:none}",
      ".cmx-pill:hover,.cmx-pill[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}",
      ".cmx-pill:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-border-l3)}",
      ".cmx-ico{width:14px;height:14px;flex:none;display:block}",
      ".cmx-val{color:var(--dsw-alias-label-primary);font-weight:500}",
      ".cmx-peak{color:var(--dsw-alias-state-warn-primary,#f5a524)}",
      ".cmx-panel{box-sizing:border-box;width:min(272px,100vw - 24px);border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent,0 8px 24px rgba(0,0,0,.28));color:var(--dsw-alias-label-secondary);border:0;padding:12px;font-size:12px;line-height:20px;backdrop-filter:var(--dsw-menu-backdrop-filter)}",
      ".cmx-head{align-items:center;gap:6px;display:flex}",
      ".cmx-fig{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);margin-left:auto;font-weight:500}",
      ".cmx-sub{color:var(--dsw-alias-label-tertiary);font-size:11px}",
      ".cmx-rows{margin:6px 0 0}",
      ".cmx-row{justify-content:space-between;align-items:baseline;gap:12px;padding:2px 0;display:flex}",
      ".cmx-row dt{flex:1 1 auto;min-width:0}",
      ".cmx-row dd{flex:none;white-space:nowrap}",
      ".cmx-row dt{color:var(--dsw-alias-label-secondary);margin:0}",
      ".cmx-row dd{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);margin:0}",
      ".cmx-rule{border-top:1px solid var(--dsw-alias-border-l1);margin:8px 0 4px}",
      ".cmx-reset{cursor:pointer;background:0 0;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-secondary);font-size:11px;padding:2px 8px;margin-top:8px}",
      ".cmx-reset:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
      ".cmx-actions{display:flex;gap:6px;align-items:center;margin-top:8px}",
      ".cmx-actions .cmx-reset{margin-top:0}",
      // 计费栏底部固定入口行（对齐参考截图 1：左今日 / 中本周 / 右「统计用量 ›」）
      ".cmx-u-entry{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;border-top:1px solid var(--dsw-alias-border-l1);margin-top:10px;padding-top:9px}",
      ".cmx-u-entry-label{display:block;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}",
      ".cmx-u-entry-val{color:var(--dsw-alias-label-primary);font-weight:600;font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".cmx-u-entry-link{cursor:pointer;border:0;background:transparent;color:var(--dsw-alias-state-warn-primary,#f5a524);font-size:12px;font-weight:550;white-space:nowrap;padding:3px 2px;border-radius:var(--dsw-radius-sm)}",
      ".cmx-u-entry-link:hover{background:var(--dsw-alias-interactive-bg-hover)}",
      // 「用量统计」独立浮层窗口（对齐参考截图 2/3/4）
      ".cmx-u-backdrop{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.48);display:flex;align-items:center;justify-content:center;padding:32px;box-sizing:border-box}",
      ".cmx-u-modal{position:relative;width:min(1040px,calc(100vw - 64px));height:min(840px,calc(100dvh - 64px));background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;box-shadow:var(--dsw-elevation-prominent,0 16px 60px rgba(0,0,0,.35));display:flex;flex-direction:column;overflow:hidden;font-size:13px;line-height:1.5;font-variant-numeric:tabular-nums}",
      ".cmx-u-head{flex:none;display:flex;justify-content:space-between;align-items:flex-start;padding:18px 26px 0}",
      ".cmx-u-h1{margin:0;font-size:20px;font-weight:650;letter-spacing:-.4px;color:var(--dsw-alias-label-primary)}",
      ".cmx-u-sub{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:12px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-livedot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary,#30a46c);display:inline-block}",
      ".cmx-u-actions{display:flex;gap:8px}",
      ".cmx-u-iconbtn{cursor:pointer;width:32px;height:32px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:16px;line-height:1}",
      ".cmx-u-iconbtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
      ".cmx-u-tabsbar{flex:none;display:flex;align-items:flex-end;border-bottom:1px solid var(--dsw-alias-border-l1);margin:10px 26px 0}",
      ".cmx-u-tabs{display:flex;gap:24px}",
      ".cmx-u-tabs button{cursor:pointer;border:0;background:transparent;color:var(--dsw-alias-label-tertiary);padding:0 2px 10px;font-size:13px;font-family:inherit;position:relative}",
      ".cmx-u-tabs button[aria-selected=true]{color:var(--dsw-alias-label-primary);font-weight:600}",
      ".cmx-u-tabs button[aria-selected=true]:after{content:'';position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--dsw-alias-state-warn-primary,#f5a524)}",
      ".cmx-u-body{flex:1;min-height:0;overflow-y:auto;padding:0 26px 14px;display:flex;flex-direction:column}",
      ".cmx-u-totals{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border-bottom:1px solid var(--dsw-alias-border-l1);padding:12px 0;margin-bottom:14px}",
      ".cmx-u-metric{padding:0 12px;min-width:0}",
      ".cmx-u-metric:first-child{padding-left:0}",
      ".cmx-u-metric:last-child{padding-right:0}",
      ".cmx-u-metric+.cmx-u-metric{border-left:1px solid var(--dsw-alias-border-l1)}",
      ".cmx-u-metric label{display:block;color:var(--dsw-alias-label-tertiary);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".cmx-u-val{font-size:18px;font-weight:600;margin-top:2px;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".cmx-u-unit{font-size:11px;color:var(--dsw-alias-label-tertiary);margin-left:4px;font-weight:400}",
      ".cmx-u-sec{flex:none}",
      ".cmx-u-sechead{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:10px;flex-wrap:wrap}",
      ".cmx-u-sechead h2{margin:0;font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary);display:inline}",
      ".cmx-u-detailhead{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}",
      ".cmx-u-muted{font-size:11px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-muteds{font-size:12px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-controls{display:flex;align-items:center;gap:10px}",
      ".cmx-u-seg{display:flex;gap:2px;padding:3px;background:var(--dsw-alias-interactive-bg-hover);border-radius:8px}",
      ".cmx-u-seg button{cursor:pointer;border:0;border-radius:5px;padding:4px 12px;font-size:11px;background:transparent;color:var(--dsw-alias-label-tertiary);font-family:inherit}",
      ".cmx-u-seg button[aria-pressed=true]{background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.15)}",
      ".cmx-u-select{background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:5px 8px;font-size:11px;font-family:inherit}",
      ".cmx-u-range{display:flex;align-items:center;gap:8px}",
      ".cmx-u-arrow{cursor:pointer;width:26px;height:26px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:16px}",
      ".cmx-u-arrow:hover:not([disabled]){background:var(--dsw-alias-interactive-bg-hover)}",
      ".cmx-u-arrow[disabled]{opacity:.3;cursor:default}",
      ".cmx-u-rangelabel{font-size:12px;font-weight:500;min-width:100px;text-align:center;color:var(--dsw-alias-label-primary)}",
      ".cmx-u-heatwrap{overflow-x:auto;padding:3px 0 7px}",
      ".cmx-u-cal{min-width:640px}",
      ".cmx-u-months{display:grid;margin-left:35px;font-size:11px;color:var(--dsw-alias-label-tertiary);margin-bottom:6px}",
      ".cmx-u-months span{white-space:nowrap}",
      ".cmx-u-heatrow{display:flex;gap:9px}",
      ".cmx-u-weekdays{display:grid;grid-template-rows:repeat(7,1fr);width:26px;flex:none;font-size:11px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-weekdays span{display:flex;align-items:center}",
      ".cmx-u-heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,14px);gap:3px;width:100%}",
      ".cmx-u-heatweek{grid-auto-flow:row!important;grid-template-rows:repeat(2,16px)!important}",
      ".cmx-u-cell{border:0;border-radius:3px;padding:0;width:13px;height:13px;justify-self:center;background:var(--dsw-alias-interactive-bg-hover);cursor:pointer;display:block}",
      ".cmx-u-cell[data-level=\"1\"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 24%,var(--dsw-alias-interactive-bg-hover))}",
      ".cmx-u-cell[data-level=\"2\"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 46%,var(--dsw-alias-interactive-bg-hover))}",
      ".cmx-u-cell[data-level=\"3\"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 70%,var(--dsw-alias-interactive-bg-hover))}",
      ".cmx-u-cell[data-level=\"4\"]{background:var(--dsw-alias-state-warn-primary,#f5a524)}",
      ".cmx-u-future{opacity:.22;cursor:default!important}",
      ".cmx-u-heatfoot{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:8px 0 14px;font-size:11px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-scale{display:flex;align-items:center;gap:4px}",
      ".cmx-u-sw{width:11px;height:11px;border-radius:3px;background:var(--dsw-alias-interactive-bg-hover);display:inline-block}",
      ".cmx-u-sw[data-level=\"1\"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 24%,var(--dsw-alias-interactive-bg-hover))}",
      ".cmx-u-sw[data-level=\"2\"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 46%,var(--dsw-alias-interactive-bg-hover))}",
      ".cmx-u-sw[data-level=\"3\"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f5a524) 70%,var(--dsw-alias-interactive-bg-hover))}",
      ".cmx-u-sw[data-level=\"4\"]{background:var(--dsw-alias-state-warn-primary,#f5a524)}",
      ".cmx-u-selected{padding:12px 0 0;border-top:1px solid var(--dsw-alias-border-l1);display:flex;justify-content:space-between;align-items:center;gap:16px}",
      ".cmx-u-seltitle{font-weight:600;font-size:13px;margin-bottom:2px;color:var(--dsw-alias-label-primary)}",
      ".cmx-u-linkbtn{cursor:pointer;border:0;background:transparent;color:var(--dsw-alias-state-warn-primary,#f5a524);font-size:12px;font-weight:550;padding:5px 8px;border-radius:6px}",
      ".cmx-u-linkbtn:hover{background:var(--dsw-alias-interactive-bg-hover)}",
      ".cmx-u-legend{display:flex;flex-wrap:wrap;gap:3px 14px;margin:0 0 10px;max-height:52px;overflow-y:auto}",
      ".cmx-u-legbtn{cursor:pointer;display:flex;align-items:center;gap:5px;border:0;background:transparent;padding:2px 0;font-size:11px;color:var(--dsw-alias-label-secondary);font-family:inherit}",
      ".cmx-u-legbtn[aria-pressed=false]{opacity:.35;text-decoration:line-through}",
      ".cmx-u-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}",
      ".cmx-u-monohead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:4px 0 2px;font-size:11px;color:var(--dsw-alias-label-primary)}",
      ".cmx-u-monokey{display:flex;align-items:center;gap:12px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-monokey span{display:inline-flex;align-items:center;gap:5px}",
      ".cmx-u-swsolid{display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--dsw-alias-label-primary)}",
      ".cmx-u-swhatch{display:inline-block;width:10px;height:10px;border-radius:2px;border:1px solid var(--dsw-alias-label-tertiary);background:repeating-linear-gradient(45deg,var(--dsw-alias-label-tertiary) 0 1px,transparent 1px 3px)}",
      ".cmx-u-svg{display:block;width:100%;height:auto;overflow:visible}",
      ".cmx-u-svgt{font-size:10px;fill:var(--dsw-alias-label-tertiary);font-family:inherit}",
      ".cmx-u-svgt-strong{fill:var(--dsw-alias-label-primary);font-weight:600}",
      ".cmx-u-dim{opacity:.45}",
      ".cmx-u-tablewrap{overflow-x:auto;margin-top:12px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:6px}",
      ".cmx-u-table{width:100%;border-collapse:collapse;text-align:right;font-size:11px;white-space:nowrap}",
      ".cmx-u-table th{font-weight:500;color:var(--dsw-alias-label-tertiary);padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}",
      ".cmx-u-table td{padding:7px 8px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}",
      ".cmx-u-table th:first-child,.cmx-u-table td:first-child{text-align:left;color:var(--dsw-alias-label-primary)}",
      ".cmx-u-costcell{color:var(--dsw-alias-label-primary);font-weight:550}",
      ".cmx-u-cachebarwrap{display:inline-flex;align-items:center;gap:6px}",
      ".cmx-u-cachebar{position:relative;display:inline-block;width:44px;height:3px;border-radius:2px;background:var(--dsw-alias-border-l1);overflow:hidden}",
      ".cmx-u-cachebar i{display:block;height:100%;background:var(--dsw-alias-label-primary);opacity:.75}",
      ".cmx-u-cachepct{min-width:38px;text-align:right;display:inline-block}",
      ".cmx-u-footer{margin-top:auto;display:flex;justify-content:space-between;gap:16px;padding-top:14px;font-size:11px;color:var(--dsw-alias-label-tertiary)}",
      ".cmx-u-wait{display:grid;place-items:center;min-height:260px;color:var(--dsw-alias-label-tertiary);font-size:12px}",
      ".cmx-u-empty{padding:40px 0;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:12px}",
      ".cmx-u-tip{position:fixed;z-index:100000;max-width:320px;padding:11px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1));box-shadow:0 8px 28px rgba(0,0,0,.28);font-size:12px;pointer-events:none;color:var(--dsw-alias-label-primary)}",
      ".cmx-u-tiptotal{font-size:16px;font-weight:650;margin:3px 0}",
      ".cmx-u-tiprow{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:3px 0;margin-top:2px}",
      "@media(max-width:900px){.cmx-u-totals{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:12px}}",
      "@media(max-width:620px){.cmx-u-totals{grid-template-columns:repeat(2,minmax(0,1fr))}.cmx-u-metric{border-left:0!important;padding-left:0!important}}",
      /* 实时累积中：数字旁的脉冲点，提示"还在涨" */
      ".cmx-live{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary,#30a46c);flex:none;animation:cmx-pulse 1.1s ease-in-out infinite}",
      "@keyframes cmx-pulse{0%,100%{opacity:.25;transform:scale(.85)}50%{opacity:1;transform:scale(1.15)}}",
      ".cmx-rate{color:var(--dsw-alias-label-tertiary);font-size:11px}",
      ".cmx-turn{margin-top:6px}",
    ].join("");

    /**
     * 面板开关状态放在模块级，而不是组件 state。
     *
     * 原因：dock 槽位的条目在宿主重渲染时可能被重建（inject 每次返回新对象），
     * 组件里的 useState 会随之丢失 —— 表现为"点一下没反应 / 面板刚出现就消失"。
     * 把 open/pos 提到组件外并用 useSyncExternalStore 订阅，重挂载也不会丢状态。
     */
    const uiStore = (() => {
      let state = { open: false, pos: null, usageOpen: false };
      const listeners = new Set();
      const emit = () => { for (const fn of listeners) { try { fn(); } catch { /* ignore */ } } };
      return {
        get: () => state,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        set(next) { state = { ...state, ...next }; emit(); },
        close() { if (state.open) { state = { ...state, open: false }; emit(); } },
      };
    })();

    function useUiState() {
      return react.useSyncExternalStore(uiStore.subscribe, uiStore.get, uiStore.get);
    }

    function ensureStyles() {
      if (typeof document === "undefined" || !document.head) return;
      let tag = document.getElementById(STYLE_ID);
      if (tag === null) {
        tag = document.createElement("style");
        tag.id = STYLE_ID;
        tag.dataset.plugin = "dsh-costbar";
        document.head.appendChild(tag);
      }
      // 热重载或版本更新后必须同步样式内容：此前只在 tag 不存在时写入，
      // 旧 <style> 一直留在 head 里，新增的样式类会完全失效（渲染成裸 HTML）。
      if (tag.textContent !== SHEET) tag.textContent = SHEET;
    }

    /** 金额格式化：小额多给位，大额两位。 */
    function money(v) {
      const n = Number(v) || 0;
      if (n === 0) return "0";
      if (n < 0.01) return n.toFixed(4);
      if (n < 1) return n.toFixed(3);
      return n.toFixed(2);
    }
    /** 带币种符号的金额。 */
    function moneyC(v, currency) {
      return symbolOf(currency) + " " + money(v);
    }
    /** token 紧凑显示。 */
    function compactTokens(v) {
      const n = Number(v) || 0;
      if (n < 1000) return String(n);
      if (n < 1e6) return (n / 1e3).toFixed(1) + "K";
      return (n / 1e6).toFixed(2) + "M";
    }

    function useCostData(sessionId, active, isRunning) {
      const [data, setData] = react.useState(null);
      const [failed, setFailed] = react.useState(false);
      const [tick, setTick] = react.useState(0);
      // 实时链路：SSE 推送（host 每产生一笔 usage 立刻广播），
      // 无需轮询；SSE 不可用时退回 4s 轮询。
      react.useEffect(() => {
        if (!active || typeof sessionId !== "string" || sessionId === "") return void 0;
        let alive = true;
        let source = null;
        let timer = null;

        const pull = () => {
          fetch("/ds-cost/session?id=" + encodeURIComponent(sessionId), { cache: "no-store", headers: { accept: "application/json" } })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
            .then((j) => { if (alive) { setData(j); setFailed(false); } })
            .catch(() => { if (alive) setFailed(true); });
        };

        pull();
        try {
          source = new EventSource("/ds-cost/stream?id=" + encodeURIComponent(sessionId));
          source.addEventListener("cost", (ev) => {
            if (!alive) return;
            try {
              const j = JSON.parse(ev.data);
              setData(j);
              setFailed(false);
            } catch { /* ignore */ }
          });
          source.onerror = () => {
            // 断线由 EventSource 自动重连；同时用轮询兜底，保证数字不会长期停滞。
            if (timer === null) timer = window.setInterval(pull, 4000);
          };
        } catch {
          timer = window.setInterval(pull, 4000);
        }
        return () => {
          alive = false;
          if (source !== null) { try { source.close(); } catch { /* ignore */ } }
          if (timer !== null) window.clearInterval(timer);
        };
      }, [sessionId, active, tick]);
      return { data, failed, stale: false, refresh: () => setTick((n) => n + 1) };
    }

    // ---- 与参考项目 usage-ui.cjs 完全一致的格式化与日期工具 ----
    const uFull = (n) => Number(n || 0).toLocaleString("en-US");
    const uCompact = (n) => {
      n = Number(n || 0);
      for (const [base, suffix, nextBase, nextSuffix] of [[1e12, "T", 0, ""], [1e9, "B", 1e12, "T"], [1e6, "M", 1e9, "B"], [1e3, "K", 1e6, "M"]]) {
        if (n >= base) {
          const scaled = n / base, rounded = Number(scaled.toFixed(1));
          return nextBase && rounded * base >= nextBase ? "1" + nextSuffix : rounded + suffix;
        }
      }
      return uFull(n);
    };
    const U_SCALE = ["K", "M", "B", "T"];
    const uSig3 = (n) => {
      let i = Math.min(U_SCALE.length - 1, Math.max(0, Math.floor(Math.log10(n) / 3) - 1));
      for (;;) {
        const text = (n / 10 ** (3 * (i + 1))).toPrecision(3);
        if (Number(text) >= 1000 && i < U_SCALE.length - 1) { i++; continue; }
        if (Number(text) < 1 && i > 0) { i--; continue; }
        return (text.includes("e") ? Number(text).toFixed(0) : text) + U_SCALE[i];
      }
    };
    const uShortNum = (n) => {
      n = Number(n || 0);
      if (!Number.isFinite(n)) return "—";
      const sign = n < 0 ? "-" : "";
      n = Math.abs(n);
      return sign + (Math.round(n) < 1e3 ? uFull(Math.round(n)) : uSig3(n));
    };
    const uMoneyOne = (v, cur) => {
      if (v === null || v === undefined || !Number.isFinite(v)) return "—";
      const sym = symbolOf(cur);
      const a = Math.abs(v);
      if (a === 0) return sym + "0.00";
      if (a < 0.01) return sym + a.toFixed(3);
      if (a >= 100000) return sym + uSig3(a);
      return sym + a.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    const uCostText = (costMap) => {
      const m = costMap || {};
      const keys = Object.keys(m).filter((k) => Number.isFinite(m[k]));
      if (keys.length === 0) return "—";
      keys.sort((a, b) => (a === "CNY" ? -1 : b === "CNY" ? 1 : a.localeCompare(b)));
      return keys.map((k) => uMoneyOne(m[k], k)).join(" + ");
    };
    const uAdd = (date, days) => { const d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
    const uWeek = (date) => { const d = new Date(date + "T00:00:00Z"); return uAdd(date, -((d.getUTCDay() + 6) % 7)); };
    const uMonth = (date, shift) => { const d = new Date(date.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + shift); return d.toISOString().slice(0, 10); };
    const uBucketLabel = (b) => (b.from === b.to ? b.from : b.from + " – " + b.to);

    const LEGEND_COLORS = ["#f5a524", "#30a46c", "#0090ff", "#a86cf5", "#e5484d", "#12a594", "#e09300", "#d6409f", "#5f6bc4", "#8d8d86", "#d97706"];

    /**
     * 「用量统计」独立浮层窗口 —— 对齐参考项目 usage-ui.cjs（用户截图 2/3/4）：
     *   头部（标题/副标题 + 刷新 + 关闭）
     *   Tab 栏：活动概览 | 用量详情
     *   5 张汇总卡：今日用量 / 本周用量 / 本月用量 / 累计用量 / 累计金额（各币种分行显示）
     *   活动概览：Token 活动（每天/每周热力图 + 年份下拉 + 年汇总 + 色阶 + 选中区间 + 查看明细）
     *   用量详情：按模型统计（‹ 区间 › + 天/周/月）+ 图例过滤 + 冰山图 + 模型×时间打孔卡 + 按模型明细表
     */
    function UsageDashboard(props) {
      ensureStyles();
      const { t, onClose } = props;
      const [data, setData] = react.useState(null);
      const [loading, setLoading] = react.useState(true);
      const [failed, setFailed] = react.useState(false);
      const [tab, setTab] = react.useState("overview");
      const [heatMode, setHeatMode] = react.useState("day");
      const [year, setYear] = react.useState(null);
      const [selected, setSelected] = react.useState(null);
      const [period, setPeriod] = react.useState("day");
      const [anchor, setAnchor] = react.useState(null);
      const [disabled, setDisabled] = react.useState([]);
      const [hover, setHover] = react.useState(null);
      const selRowRef = react.useRef(null);

      const load = () => {
        setLoading(true);
        fetch("/ds-cost/usage", { cache: "no-store", headers: { accept: "application/json" } })
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
          .then((j) => { setData(j); setFailed(false); setLoading(false); })
          .catch(() => { setFailed(true); setLoading(false); });
      };

      react.useEffect(() => { load(); }, []);
      react.useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
      }, [onClose]);

      const today = data?.today || beijingTodayStr();
      const y = year || String(today.slice(0, 4));
      const anc = anchor || today;
      const days = data?.days ?? [];
      const dayCosts = data?.dayCosts ?? {};
      const dayIndex = {};
      for (const d of days) dayIndex[d.date] = d;

      // 模型标签表（用 host 下发的 label，短而可读；title 保留完整 id）
      const labelMap = {};
      for (const m of (data?.models ?? [])) labelMap[m.model] = m.label || m.model;
      const nameOf = (k) => labelMap[k] || k;

      const disabledSet = {};
      for (const k of disabled) disabledSet[k] = true;

      // 与参考 usage-ui.cjs 的 totals(from, to, filter) 同口径
      const rangeTotals = (from, to, applyFilter) => {
        const models = {};
        const costByCurrency = {};
        let hasCost = false, unpriced = false;
        for (const day of days) {
          if (day.date < from || day.date > to) continue;
          const dc = dayCosts[day.date] || {};
          for (const mk of Object.keys(day.models || {})) {
            if (applyFilter && disabledSet[mk]) continue;
            const r = day.models[mk];
            const entry = models[mk] || (models[mk] = { total: 0, requests: 0, uncached: 0, cacheRead: 0, cacheWrite: 0, output: 0, cost: 0, currency: "", hasCost: false });
            entry.total += r.total || 0;
            entry.requests += r.requests || 0;
            entry.uncached += r.uncached || 0;
            entry.cacheRead += r.cacheRead || 0;
            entry.cacheWrite += r.cacheWrite || 0;
            entry.output += r.output || 0;
            const c = dc[mk];
            if (c && Number.isFinite(c.cost) && c.currency) {
              entry.cost += c.cost;
              entry.currency = c.currency;
              entry.hasCost = true;
              costByCurrency[c.currency] = (costByCurrency[c.currency] || 0) + c.cost;
              hasCost = true;
            } else if ((r.total || 0) > 0) {
              unpriced = true;
            }
          }
        }
        let total = 0, requests = 0;
        for (const k of Object.keys(models)) { total += models[k].total; requests += models[k].requests; }
        return { from, to, models, total, requests, costByCurrency: hasCost ? costByCurrency : null, unpriced };
      };

      // 6 张汇总卡
      const tToday = Number(data?.todayTokens) || 0;
      const tWeek = Number(data?.weekTokens) || 0;
      const tMonth = Number(data?.monthTokens) || 0;
      const tAll = Number(data?.totalTokens) || 0;
      const metricDefs = [
        [t("usage.today"), tToday],
        [t("usage.week"), tWeek],
        [t("usage.month"), tMonth],
        [t("usage.total"), tAll],
      ];

      // ---- 活动概览：热力图数据 ----
      const heatStart = uWeek(y + "-01-01"), heatEnd = y + "-12-31";
      const weeks = Math.floor((Date.parse(heatEnd) - Date.parse(heatStart)) / 604800000) + 1;
      const heatBuckets = [];
      for (let i = 0; i < (heatMode === "day" ? weeks * 7 : weeks); i++) {
        const date = uAdd(heatStart, heatMode === "day" ? i : i * 7);
        const to = heatMode === "day" ? date : uAdd(date, 6);
        const b = heatMode === "day"
          ? rangeTotals(date, date, false)
          : rangeTotals(date < y + "-01-01" ? y + "-01-01" : date, to > heatEnd ? heatEnd : to, false);
        heatBuckets.push(b);
      }
      const heatMax = Math.max(1, ...heatBuckets.map((b) => b.total));
      const annual = rangeTotals(y + "-01-01", y + "-12-31", false);
      const selBucket = selected ? (heatMode === "day" ? rangeTotals(selected, selected, false) : rangeTotals(selected, uAdd(selected, 6), false)) : rangeTotals(today, today, false);
      const yearsList = [];
      {
        const firstY = Number((data?.firstDate || today).slice(0, 4));
        const curY = Number(today.slice(0, 4));
        const minY = Math.max(firstY, curY - 10);
        for (let v = curY; v >= minY; v--) yearsList.push(String(v));
      }

      // ---- 用量详情：时间桶 ----
      const buckets = [];
      let rangeLabel = "";
      if (period === "day") {
        const start = uMonth(anc, 0), end = uAdd(uMonth(anc, 1), -1);
        for (let date = start; date <= end; date = uAdd(date, 1)) buckets.push(rangeTotals(date, date, false));
        rangeLabel = start.slice(0, 7);
      } else if (period === "week") {
        const start = uAdd(uWeek(anc), -11 * 7);
        for (let i = 0; i < 12; i++) { const from = uAdd(start, i * 7); buckets.push(rangeTotals(from, uAdd(from, 6), false)); }
        rangeLabel = start.slice(5) + " – " + uAdd(uWeek(anc), 6).slice(5);
      } else {
        for (let i = -11; i <= 0; i++) { const from = uMonth(anc, i); buckets.push(rangeTotals(from, uAdd(uMonth(from, 1), -1), false)); }
        rangeLabel = buckets[0].from.slice(0, 7) + " – " + uMonth(anc, 0).slice(0, 7);
      }
      const nextDisabled = period === "week" ? uWeek(anc) >= uWeek(today) : anc.slice(0, 7) >= today.slice(0, 7);
      const shiftAnchor = (step) => setAnchor(period === "day" ? uMonth(anc, step) : period === "week" ? uAdd(anc, step * 84) : uMonth(anc, step * 12));

      // 图例与区间模型汇总（过滤后）
      const legendModels = (data?.models ?? []).map((m) => m.model);
      for (const d of days) for (const mk of Object.keys(d.models || {})) if (!legendModels.includes(mk)) legendModels.push(mk);
      const rangeStats = rangeTotals(buckets.length ? buckets[0].from : today, buckets.length ? buckets[buckets.length - 1].to : today, true);
      const tableModels = Object.keys(rangeStats.models).map((k) => ({ key: k, ...rangeStats.models[k] })).sort((a, b) => b.total - a.total);

      // ---- SVG 图表辅助（冰山图 + 打孔卡，与参考 renderMono 同算法）----
      const niceStep = (v) => { if (!(v > 0)) return 0; const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p; };
      const roundEnd = (x, yy, wd, h, r, top) => { r = Math.min(r, h, wd / 2); return top ? `M${x},${yy + h}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + wd - r}Q${x + wd},${yy} ${x + wd},${yy + r}V${yy + h}Z` : `M${x},${yy}V${yy + h - r}Q${x},${yy + h} ${x + r},${yy + h}H${x + wd - r}Q${x + wd},${yy + h} ${x + wd},${yy + h - r}V${yy}Z`; };
      const hatchPath = (x0, y0, x1, y1, step = 3.6) => { let d = ""; for (let c = x0 + y0 + step / 2; c < x1 + y1; c += step) { const ax = Math.max(x0, c - y1), bx = Math.min(x1, c - y0); if (bx - ax > 0.2) d += `M${ax.toFixed(1)},${(c - ax).toFixed(1)}L${bx.toFixed(1)},${(c - bx).toFixed(1)}`; } return d; };

      const hasAnyBucket = buckets.some((b) => b.total > 0);
      const W = 900, L = 140, R = 76, plotW = W - L - R, n = Math.max(1, buckets.length), cell = plotW / n, bw = Math.max(3, Math.min(cell * 0.58, 22)), cx = (i) => L + (i + 0.5) * cell;
      const monoSplit = (b) => {
        let cache = 0, uncached = 0, write = 0, output = 0;
        for (const k of Object.keys(b.models)) {
          if (disabledSet[k]) continue;
          const r = b.models[k];
          cache += r.cacheRead || 0; uncached += r.uncached || 0; write += r.cacheWrite || 0; output += r.output || 0;
        }
        return { cache, uncached, write, output, fresh: Math.max(0, (b.total - cache)) };
      };
      const splits = buckets.map(monoSplit);
      const maxFresh = Math.max(0, ...splits.map((s) => s.fresh)), maxCache = Math.max(0, ...splits.map((s) => s.cache));
      const sumFresh = splits.reduce((a, s) => a + s.fresh, 0), sumCache = splits.reduce((a, s) => a + s.cache, 0), grand = sumFresh + sumCache;
      const plotH = 210, kScale = plotH / ((maxFresh + maxCache) || 1), topPad = 22, G = 1.5;
      const wl = topPad + maxFresh * kScale + G, bottom = wl + G + maxCache * kScale, H = Math.ceil(bottom + 26);
      const monoLabel = (b, i) => (period === "day" ? String(i + 1) : period === "week" ? b.from.slice(5) : b.from.slice(0, 7));
      const monoTick = (i) => (period !== "day" || i % 3 === 0 || i === n - 1);
      const monoPct = (v, total) => (total ? (v / total * 100).toFixed(1) + "%" : "—");
      const punchModels = Object.keys(rangeStats.models).map((k) => ({ key: k, total: rangeStats.models[k].total })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
      const ROW = 22, rMax = Math.max(2.5, Math.min(cell / 2 - 1.5, ROW / 2 - 2)), maxCell = Math.max(1, ...punchModels.map((m) => Math.max(0, ...buckets.map((b) => b.models[m.key]?.total || 0))));
      const rOf = (v) => (v > 0 ? Math.max(1.8, rMax * Math.sqrt(v / maxCell)) : 0);
      const colorOf = (k) => { const idx = Math.max(0, legendModels.indexOf(k)); return LEGEND_COLORS[idx % LEGEND_COLORS.length]; };

      const showHeatTip = (e, b) => { setHover({ type: "heat", b, x: e.clientX, y: e.clientY }); };
      const showMonoTip = (e, b, idx, mk) => { setHover({ type: "mono", b, i: idx, mk: mk || null, x: e.clientX, y: e.clientY }); };

      const segBtn = (on) => ({ cursor: "pointer", border: "0", borderRadius: "5px", padding: "4px 12px", fontSize: "11px", fontFamily: "inherit", background: on ? "var(--dsw-alias-interactive-bg-active, rgba(245,165,36,0.22))" : "transparent", color: on ? "var(--dsw-alias-label-primary,#fff)" : "var(--dsw-alias-label-tertiary,#999)", fontWeight: on ? 600 : 400 });
      const inlineGrid = { display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", borderBottom: "1px solid var(--dsw-alias-border-l1, #333)", padding: "12px 0", marginBottom: "14px", width: "100%", boxSizing: "border-box" };
      const closeBtn = jsxRuntime.jsx("button", { type: "button", className: "cmx-u-iconbtn", style: { cursor: "pointer", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--dsw-alias-border-l2,#444)", background: "transparent", color: "inherit", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center", padding: "0", lineHeight: "1" }, title: t("usage.close"), onClick: onClose, children: "×" });
      const refreshBtn = jsxRuntime.jsx("button", { type: "button", className: "cmx-u-iconbtn", style: { cursor: "pointer", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--dsw-alias-border-l2,#444)", background: "transparent", color: "inherit", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center", padding: "0", lineHeight: "1" }, title: t("usage.refresh"), onClick: () => { setLoading(true); load(); }, children: "↻" });

      const bodyContent = loading ? jsxRuntime.jsx("div", { className: "cmx-u-wait", children: t("usage.loading") })
        : failed ? jsxRuntime.jsx("div", { className: "cmx-u-wait", children: t("usage.failed") })
        : jsxRuntime.jsxs(react.Fragment, { children: [
            // 6 张汇总卡
            jsxRuntime.jsxs("div", { className: "cmx-u-totals", style: inlineGrid, children: [
              ...metricDefs.map(([label, val], i) => jsxRuntime.jsxs("div", { className: "cmx-u-metric", children: [
                jsxRuntime.jsx("label", { children: label }),
                jsxRuntime.jsxs("div", { className: "cmx-u-val", title: uFull(val) + " Token", children: [uCompact(val), jsxRuntime.jsx("span", { className: "cmx-u-unit", children: "Token" })] }),
              ] }, "mt" + i)),
              (() => {
                const cb = data?.costByCurrency || {};
                const curs = Object.keys(cb).filter((k) => Number.isFinite(cb[k])).sort((a, b) => (a === "CNY" ? -1 : b === "CNY" ? 1 : a.localeCompare(b)));
                return jsxRuntime.jsxs("div", { className: "cmx-u-metric", children: [
                  jsxRuntime.jsx("label", { children: t("usage.costTotal") }),
                  ...(curs.length ? curs.map((cur) => jsxRuntime.jsx("div", { className: "cmx-u-val", title: uMoneyOne(cb[cur], cur), style: { fontSize: "16px", whiteSpace: "nowrap" }, children: uMoneyOne(cb[cur], cur) }, cur)) : [jsxRuntime.jsx("div", { className: "cmx-u-val", children: "—" }, "none")]),
                ] });
              })(),
            ] }),

            tab === "overview" ? jsxRuntime.jsxs("section", { className: "cmx-u-sec", children: [
              jsxRuntime.jsxs("div", { className: "cmx-u-sechead", children: [
                jsxRuntime.jsxs("div", { children: [
                  jsxRuntime.jsx("h2", { children: t("usage.tokenActivity") }),
                  jsxRuntime.jsx("div", { className: "cmx-u-muted", children: heatMode === "day" ? t("usage.eachDay") : t("usage.eachWeek") }),
                ] }),
                jsxRuntime.jsxs("div", { className: "cmx-u-controls", children: [
                  jsxRuntime.jsxs("div", { className: "cmx-u-seg", children: [
                    jsxRuntime.jsx("button", { type: "button", "aria-pressed": heatMode === "day", style: segBtn(heatMode === "day"), onClick: () => setHeatMode("day"), children: t("usage.everyDay") }),
                    jsxRuntime.jsx("button", { type: "button", "aria-pressed": heatMode === "week", style: segBtn(heatMode === "week"), onClick: () => setHeatMode("week"), children: t("usage.everyWeek") }),
                  ] }),
                  jsxRuntime.jsx("select", {
                    className: "cmx-u-select", value: y, "aria-label": "Year",
                    onChange: (e) => { setYear(e.target.value); setSelected(null); },
                    children: yearsList.map((v) => jsxRuntime.jsx("option", { value: v, children: v }, v)),
                  }),
                ] }),
              ] }),

              jsxRuntime.jsx("div", { className: "cmx-u-heatwrap", children: jsxRuntime.jsxs("div", { className: "cmx-u-cal", children: [
                heatMode === "day" ? jsxRuntime.jsx("div", {
                  className: "cmx-u-months", style: { gridTemplateColumns: `repeat(${weeks},minmax(0,1fr))` },
                  children: Array.from({ length: 12 }, (_, i) => {
                    const m = i + 1, col = Math.floor((Date.parse(`${y}-${String(m).padStart(2, "0")}-01`) - Date.parse(heatStart)) / 604800000) + 1;
                    return jsxRuntime.jsx("span", { style: { gridColumn: col, gridRow: 1 }, children: t("lang") === "en" ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i] : m + "月" }, "mo" + m);
                  }),
                }) : null,
                jsxRuntime.jsxs("div", { className: "cmx-u-heatrow", children: [
                  heatMode === "day" ? jsxRuntime.jsx("div", { className: "cmx-u-weekdays", children: [0, 2, 4, 6].map((i) => jsxRuntime.jsx("span", { children: ["一", "三", "五", "日"][[0, 2, 4, 6].indexOf(i)] }, "wd" + i)) }) : jsxRuntime.jsx("div", { style: { width: "26px", flex: "none" } }),
                  jsxRuntime.jsx("div", {
                    className: "cmx-u-heat" + (heatMode === "week" ? " cmx-u-heatweek" : ""),
                    style: { display: "grid", gridAutoFlow: heatMode === "week" ? "row" : "column", gridTemplateRows: heatMode === "week" ? "repeat(2, 14px)" : "repeat(7, 14px)", gridTemplateColumns: `repeat(${heatMode === "week" ? Math.ceil(weeks / 2) : weeks},minmax(0,1fr))`, gap: "3px", width: "100%" },
                    children: heatBuckets.map((b, idx) => {
                      const future = b.from > today || b.to < y + "-01-01" || b.from > y + "-12-31";
                      const level = b.total === 0 ? 0 : Math.min(4, Math.ceil(b.total / heatMax * 4));
                      const bg = level === 4 ? "#f5a524" : level === 3 ? "rgba(245,165,36,0.75)" : level === 2 ? "rgba(245,165,36,0.5)" : level === 1 ? "rgba(245,165,36,0.28)" : "rgba(128,128,128,0.2)";
                      return jsxRuntime.jsx("button", {
                        type: "button",
                        className: "cmx-u-cell" + (future ? " cmx-u-future" : ""),
                        style: { width: "13px", height: "13px", justifySelf: "center", borderRadius: "3px", border: "0", padding: "0", background: bg, opacity: future ? 0.22 : 1, cursor: future ? "default" : "pointer", display: "block" },
                        "data-level": String(level),
                        disabled: future,
                        tabIndex: -1,
                        onMouseEnter: future ? undefined : (e) => showHeatTip(e, b),
                        onMouseLeave: future ? undefined : () => setHover(null),
                        onClick: future ? undefined : () => { setSelected(b.from); setAnchor(b.from); },
                      }, "hb" + idx);
                    }),
                  }),
                ] }),
              ] }) }),

              jsxRuntime.jsxs("div", { className: "cmx-u-heatfoot", children: [
                jsxRuntime.jsx("span", { children: (t("lang") === "en" ? `${y} · ${uFull(annual.total)} tokens` : `${y} 年 · ${uFull(annual.total)} Token`) }),
                jsxRuntime.jsxs("span", { className: "cmx-u-scale", children: [
                  t("usage.less"),
                  ...[0, 1, 2, 3, 4].map((lv) => { const bg = lv === 4 ? "#f5a524" : lv === 3 ? "rgba(245,165,36,0.75)" : lv === 2 ? "rgba(245,165,36,0.5)" : lv === 1 ? "rgba(245,165,36,0.28)" : "rgba(128,128,128,0.2)"; return jsxRuntime.jsx("i", { className: "cmx-u-sw", "data-level": String(lv), style: { width: "11px", height: "11px", borderRadius: "3px", display: "inline-block", background: bg } }, "sw" + lv); }),
                  t("usage.more"),
                ] }),
              ] }),

              jsxRuntime.jsxs("div", { className: "cmx-u-selected", ref: selRowRef, style: { display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--dsw-alias-border-l1, #333)", paddingTop: "12px", marginTop: "8px" }, children: [
                jsxRuntime.jsxs("div", { children: [
                  jsxRuntime.jsx("div", { className: "cmx-u-seltitle", children: uBucketLabel(selBucket) }),
                  jsxRuntime.jsx("div", { className: "cmx-u-muted", children: `${uFull(selBucket.total)} Token · ${uFull(selBucket.requests)} ${t("usage.requests")}` }),
                ] }),
                jsxRuntime.jsx("button", {
                  type: "button", className: "cmx-u-linkbtn",
                  onClick: () => {
                    setAnchor(selBucket.from);
                    setPeriod("day");
                    setTab("details");
                  },
                  children: t("usage.viewDetails"),
                }),
              ] }),
            ] }) : jsxRuntime.jsxs("section", { className: "cmx-u-sec", children: [
              jsxRuntime.jsxs("div", { className: "cmx-u-sechead", children: [
                jsxRuntime.jsxs("div", { className: "cmx-u-detailhead", children: [
                  jsxRuntime.jsx("h2", { children: t("usage.byModelStats") }),
                  jsxRuntime.jsxs("span", { className: "cmx-u-muted", children: [
                    `${uCompact(rangeStats.total)} Token · ${uFull(rangeStats.requests)} ${t("usage.requests")}`,
                    rangeStats.costByCurrency ? ` · ${t("usage.approx")}${uCostText(rangeStats.costByCurrency)}` : "",
                  ] }),
                ] }),
                jsxRuntime.jsxs("div", { className: "cmx-u-controls", children: [
                  jsxRuntime.jsxs("div", { className: "cmx-u-range", children: [
                    jsxRuntime.jsx("button", { type: "button", className: "cmx-u-arrow", "aria-label": "Previous", onClick: () => shiftAnchor(-1), children: "‹" }),
                    jsxRuntime.jsx("strong", { className: "cmx-u-rangelabel", children: rangeLabel }),
                    jsxRuntime.jsx("button", { type: "button", className: "cmx-u-arrow", "aria-label": "Next", disabled: nextDisabled, onClick: () => shiftAnchor(1), children: "›" }),
                  ] }),
                  jsxRuntime.jsxs("div", { className: "cmx-u-seg", children: [
                    jsxRuntime.jsx("button", { type: "button", "aria-pressed": period === "day", style: segBtn(period === "day"), onClick: () => setPeriod("day"), children: t("usage.day") }),
                    jsxRuntime.jsx("button", { type: "button", "aria-pressed": period === "week", style: segBtn(period === "week"), onClick: () => setPeriod("week"), children: t("usage.weekShort") }),
                    jsxRuntime.jsx("button", { type: "button", "aria-pressed": period === "month", style: segBtn(period === "month"), onClick: () => setPeriod("month"), children: t("usage.monthUnit") }),
                  ] }),
                ] }),
              ] }),

              jsxRuntime.jsx("div", { className: "cmx-u-legend", children: legendModels.map((mk) => {
                const off = !!disabledSet[mk];
                return jsxRuntime.jsxs("button", {
                  type: "button", className: "cmx-u-legbtn", "aria-pressed": String(!off),
                  onClick: () => setDisabled(off ? disabled.filter((x) => x !== mk) : [...disabled, mk]),
                  children: [
                    jsxRuntime.jsx("i", { className: "cmx-u-dot", style: { background: colorOf(mk) } }),
                    nameOf(mk),
                  ],
                }, mk);
              }) }),

              !hasAnyBucket ? jsxRuntime.jsx("div", { className: "cmx-u-empty", children: t("usage.noData") }) :
              jsxRuntime.jsxs(react.Fragment, { children: [
                // 冰山图（图 01/02：水线上新增、水线下缓存读取，上下同一比例尺）
                jsxRuntime.jsxs("div", { className: "cmx-u-monohead", children: [
                  jsxRuntime.jsxs("div", { children: [
                    jsxRuntime.jsx("strong", { children: (period === "day" ? t("usage.perDay") : period === "week" ? t("usage.perWeek") : t("usage.perMonth")) + " Token · " + t("usage.iceberg") }),
                    jsxRuntime.jsx("span", { className: "cmx-u-muted", children: "　" + t("usage.icebergHint") }),
                  ] }),
                  jsxRuntime.jsxs("div", { className: "cmx-u-monokey", children: [
                    jsxRuntime.jsxs("span", { children: [jsxRuntime.jsx("i", { className: "cmx-u-swsolid" }), t("usage.fresh")] }),
                    jsxRuntime.jsxs("span", { children: [jsxRuntime.jsx("i", { className: "cmx-u-swhatch" }), t("usage.cacheRead")] }),
                  ] }),
                ] }),
                jsxRuntime.jsxs("svg", {
                  className: "cmx-u-svg", viewBox: `0 0 ${W} ${H}`, role: "img",
                  children: [
                    // 悬停列的竖向高亮背景带
                    hover && hover.type === "mono" && hover.i !== undefined && hover.i < n
                      ? jsxRuntime.jsx("rect", { x: L + hover.i * cell, y: 0, width: cell, height: H, fill: "rgba(245,165,36,0.11)" }, "hband")
                      : null,
                    // 新增部分（柱）：高亮列橙色
                    ...splits.map((s, i) => s.fresh > 0 ? jsxRuntime.jsx("path", {
                      d: roundEnd(cx(i) - bw / 2, wl - G - Math.max(1.5, s.fresh * kScale), bw, Math.max(1.5, s.fresh * kScale), 3, true),
                      fill: hover && hover.type === "mono" && hover.i === i ? "#f5a524" : "var(--dsw-alias-label-primary)",
                    }, "f" + i) : null),
                    // 缓存部分（斜线 + 描边）：高亮列橙色
                    ...splits.map((s, i) => {
                      if (s.cache <= 0) return null;
                      const isHot = hover && hover.type === "mono" && hover.i === i;
                      const hc = Math.max(1.5, s.cache * kScale), y0 = wl + G, x = cx(i) - bw / 2;
                      return jsxRuntime.jsxs(react.Fragment, { children: [
                        jsxRuntime.jsx("path", { d: roundEnd(x, y0, bw, hc, 3, false), fill: isHot ? "rgba(245,165,36,0.14)" : "none", stroke: isHot ? "#f5a524" : "var(--dsw-alias-label-tertiary)" }, "cb" + i),
                        jsxRuntime.jsx("path", { d: hatchPath(x + 0.8, y0, x + bw - 0.8, y0 + hc - 0.8), fill: "none", stroke: isHot ? "#f5a524" : "var(--dsw-alias-label-secondary)", strokeWidth: "1.1" }, "ch" + i),
                      ] }, "c" + i);
                    }),
                    // 横网格刻度
                    ...(() => {
                      const ticks = [];
                      const tf = niceStep(maxFresh);
                      if (tf && tf * kScale >= 14) ticks.push({ v: tf, y: wl - G - tf * kScale, key: "tf" });
                      const sb = niceStep(maxCache / 3);
                      if (sb) for (let v = sb; v <= maxCache; v += sb) ticks.push({ v, y: wl + G + v * kScale, key: "cb" + v });
                      return ticks.map((tk) => jsxRuntime.jsxs(react.Fragment, { children: [
                        jsxRuntime.jsx("line", { x1: L, x2: L + plotW, y1: tk.y, y2: tk.y, stroke: "var(--dsw-alias-border-l1, #333)" }),
                        jsxRuntime.jsx("text", { x: L - 8, y: tk.y + 3.5, textAnchor: "end", className: "cmx-u-svgt", children: uCompact(tk.v) }),
                      ] }, tk.key));
                    })(),
                    jsxRuntime.jsx("line", { x1: L - 4, x2: L + plotW + 4, y1: wl, y2: wl, stroke: "var(--dsw-alias-label-primary)", strokeWidth: "1.2" }, "water"),
                    jsxRuntime.jsx("text", { x: L - 8, y: wl + 3.5, textAnchor: "end", className: "cmx-u-svgt", children: "0" }, "zero"),
                    jsxRuntime.jsx("text", { x: 2, y: wl - (wl - topPad) / 2 - 2, style: { fontSize: "11px", fontWeight: 600 }, fill: "var(--dsw-alias-label-primary)", children: t("usage.fresh") }, "lblfresh"),
                    jsxRuntime.jsx("text", { x: 2, y: wl + (bottom - wl) / 2 - 4, style: { fontSize: "11px", fontWeight: 600 }, fill: "var(--dsw-alias-label-primary)", children: t("usage.cacheRead") }, "lblcache"),
                    jsxRuntime.jsx("text", { x: 2, y: wl + (bottom - wl) / 2 + 11, style: { fontSize: "10px" }, fill: "var(--dsw-alias-label-tertiary)", children: t("lang") === "en" ? "Cached input" : "命中缓存的输入" }, "lblcacheSub"),
                    buckets.map((b, i) => b.total > 0 ? null : (b.from <= today ? jsxRuntime.jsx("circle", { cx: cx(i), cy: wl, r: 2.2, fill: "none", stroke: "var(--dsw-alias-label-tertiary)" }, "rest" + i) : null)),
                    jsxRuntime.jsx("text", { x: L + plotW + 10, y: wl - 6, style: { fontSize: "11px", fontWeight: 600 }, fill: "var(--dsw-alias-label-primary)", children: t("usage.fresh") + " " + monoPct(sumFresh, grand) }, "sideF"),
                    jsxRuntime.jsx("text", { x: L + plotW + 10, y: wl + 16, style: { fontSize: "11px", fontWeight: 600 }, fill: "var(--dsw-alias-label-primary)", children: t("usage.cacheShort") + " " + monoPct(sumCache, grand) }, "sideC"),
                    (() => {
                      let peak = 0;
                      buckets.forEach((b, i) => { if (b.total > buckets[peak].total) peak = i; });
                      const isHotP = hover && hover.type === "mono" && hover.i === peak;
                      return jsxRuntime.jsx("text", { x: cx(peak), y: Math.max(10, wl - G - Math.max(1.5, splits[peak].fresh * kScale) - 7), textAnchor: "middle", style: { fontSize: "11px", fontWeight: isHotP ? 600 : 400 }, fill: isHotP ? "#f5a524" : "var(--dsw-alias-label-primary)", children: t("usage.peak") + " " + uCompact(buckets[peak].total) }, "peak");
                    })(),
                    ...buckets.map((b, i) => {
                      const isHot = hover && hover.type === "mono" && hover.i === i;
                      return jsxRuntime.jsx("text", {
                        x: cx(i), y: bottom + 18, textAnchor: "middle",
                        style: { fontSize: "10px", fontWeight: isHot ? 700 : (monoTick(i) ? 400 : 400), fill: isHot ? "#f5a524" : "var(--dsw-alias-label-tertiary)", opacity: isHot || monoTick(i) ? 1 : 0.45 },
                        children: monoLabel(b, i),
                      }, "x" + i);
                    }),
                    ...buckets.map((b, i) => jsxRuntime.jsx("rect", {
                      x: L + i * cell, y: 0, width: cell, height: H, fill: "transparent",
                      onMouseEnter: (e) => showMonoTip(e, b, i), onMouseMove: (e) => showMonoTip(e, b, i), onMouseLeave: () => setHover(null),
                    }, "hit" + i)),
                  ],
                }),

                // 模型 × 时间 · 打孔卡（右上带圆面积参考标尺）
                jsxRuntime.jsxs("div", { className: "cmx-u-monohead", style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "14px", paddingTop: "10px", borderTop: "1px solid var(--dsw-alias-border-l1)" }, children: [
                  jsxRuntime.jsxs("div", { children: [
                    jsxRuntime.jsx("strong", { children: t("usage.punchTitle") }),
                    jsxRuntime.jsx("span", { className: "cmx-u-muted", children: "　" + t("usage.punchHint") }),
                  ] }),
                  jsxRuntime.jsx("div", { style: { display: "flex", alignItems: "center", gap: "10px" }, children:
                    [...new Set([niceStep(maxCell / 100), niceStep(maxCell / 10), niceStep(maxCell)])].filter((v) => v > 0).sort((a, b) => a - b).map((v) => {
                      const r = Math.max(2, rOf(v));
                      return jsxRuntime.jsxs("span", { style: { display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "10px", color: "var(--dsw-alias-label-tertiary,#aaa)" }, children: [
                        jsxRuntime.jsx("i", { style: { width: (r * 2).toFixed(1) + "px", height: (r * 2).toFixed(1) + "px", borderRadius: "50%", background: "var(--dsw-alias-label-primary,#ddd)", display: "inline-block" } }),
                        uCompact(v),
                      ] }, "ref" + v);
                    })
                  }),
                ] }),
                jsxRuntime.jsxs("svg", {
                  className: "cmx-u-svg", viewBox: `0 0 ${W} ${24 + punchModels.length * ROW + 8}`, role: "img",
                  children: [
                    hover && hover.type === "mono" && hover.i !== undefined && hover.i < n
                      ? jsxRuntime.jsx("rect", { x: L + hover.i * cell, y: 0, width: cell, height: 24 + punchModels.length * ROW + 8, fill: "rgba(245,165,36,0.11)" }, "pband")
                      : null,
                    ...buckets.map((b, i) => {
                      const isHot = hover && hover.type === "mono" && hover.i === i;
                      return jsxRuntime.jsx("text", {
                        x: cx(i), y: 12, textAnchor: "middle",
                        style: { fontSize: "10px", fontWeight: isHot ? 700 : 400, fill: isHot ? "#f5a524" : "var(--dsw-alias-label-tertiary)", opacity: isHot || monoTick(i) ? 1 : 0.45 },
                        children: monoLabel(b, i),
                      }, "px" + i);
                    }),
                    jsxRuntime.jsx("text", { x: W - 2, y: 12, textAnchor: "end", className: "cmx-u-svgt", children: t("usage.sum") }, "psum"),
                    ...punchModels.map((m, j) => {
                      const yc = 22 + j * ROW + ROW / 2;
                      const lbl = nameOf(m.key).length > 16 ? nameOf(m.key).slice(0, 15) + "…" : nameOf(m.key);
                      return jsxRuntime.jsxs(react.Fragment, { children: [
                        jsxRuntime.jsx("text", { x: 0, y: yc + 4, style: { fontSize: "11px", fill: "var(--dsw-alias-label-primary,#ddd)" }, children: lbl }, "pl" + m.key),
                        jsxRuntime.jsx("text", { x: W - 2, y: yc + 3.5, textAnchor: "end", style: { fontSize: "11px", fill: "var(--dsw-alias-label-tertiary,#aaa)" }, children: uCompact(m.total) }, "pt" + m.key),
                        ...buckets.map((b, i) => {
                          const v = b.models[m.key]?.total || 0;
                          const isColHot = hover && hover.type === "mono" && hover.i === i;
                          const fill = isColHot ? "#f5a524" : "var(--dsw-alias-label-primary)";
                          return v > 0
                            ? jsxRuntime.jsx("circle", { cx: cx(i), cy: yc, r: rOf(v).toFixed(2), fill, fillOpacity: isColHot ? "1" : "0.85" }, "pc" + j + "_" + i)
                            : (b.from <= today ? jsxRuntime.jsx("circle", { cx: cx(i), cy: yc, r: 1.2, fill: "var(--dsw-alias-border-l2)" }, "pz" + j + "_" + i) : null);
                        }),
                      ] }, "prow" + m.key);
                    }),
                    ...buckets.map((b, i) => jsxRuntime.jsx("rect", {
                      x: L + i * cell, y: 0, width: cell, height: 24 + punchModels.length * ROW + 8, fill: "transparent",
                      onMouseEnter: (e) => showMonoTip(e, b, i), onMouseMove: (e) => showMonoTip(e, b, i), onMouseLeave: () => setHover(null),
                    }, "phit" + i)),
                  ],
                }),
              ] }),

              // 按模型明细表（截图 4 最下方）
              jsxRuntime.jsx("div", { className: "cmx-u-tablewrap", children: jsxRuntime.jsxs("table", { className: "cmx-u-table", style: { width: "100%", borderCollapse: "collapse", textAlign: "right", fontSize: "11px", marginTop: "8px", color: "var(--dsw-alias-label-secondary,#ccc)" }, children: [
                jsxRuntime.jsx("thead", { children: jsxRuntime.jsx("tr", { children: [
                  t("usage.model"), t("usage.totalTok"), t("usage.uncached"), t("usage.cacheRead"), t("usage.output"), t("usage.cacheRate"), t("usage.cost"),
                ].map((h) => jsxRuntime.jsx("th", { style: { textAlign: "right", padding: "6px 8px", fontWeight: 500, color: "var(--dsw-alias-label-tertiary,#999)", borderBottom: "1px solid var(--dsw-alias-border-l1,#333)" }, children: h }, h)) }) }),
                jsxRuntime.jsx("tbody", { children: tableModels.map((r) => {
                  const inp = r.uncached + r.cacheRead + (r.cacheWrite || 0);
                  const rate = inp > 0 ? r.cacheRead / inp * 100 : null;
                  const cellFull = (v) => ({ title: uFull(v) + " Token" });
                  return jsxRuntime.jsxs("tr", { children: [
                    jsxRuntime.jsxs("td", { children: [jsxRuntime.jsx("i", { className: "cmx-u-dot", style: { background: colorOf(r.key), marginRight: "6px" } }), nameOf(r.key)] }),
                    jsxRuntime.jsx("td", { ...cellFull(r.total), children: uShortNum(r.total) }),
                    jsxRuntime.jsx("td", { ...cellFull(r.uncached), children: uShortNum(r.uncached) }),
                    jsxRuntime.jsx("td", { ...cellFull(r.cacheRead), children: uShortNum(r.cacheRead) }),
                    jsxRuntime.jsx("td", { ...cellFull(r.output), children: uShortNum(r.output) }),
                    jsxRuntime.jsx("td", { children: rate === null ? "—" : jsxRuntime.jsxs("span", { className: "cmx-u-cachebarwrap", children: [
                      jsxRuntime.jsx("i", { className: "cmx-u-cachebar", children: jsxRuntime.jsx("i", { style: { width: Math.max(0, Math.min(100, rate)).toFixed(1) + "%" } }) }),
                      jsxRuntime.jsx("span", { className: "cmx-u-cachepct", children: rate.toFixed(1) + "%" }),
                    ] }) }),
                    jsxRuntime.jsx("td", { className: "cmx-u-costcell", children: r.hasCost ? uMoneyOne(r.cost, r.currency) : "—" }),
                  ] }, r.key);
                }) }),
              ] }) }),
            ] }),
          ] });

      // 底部状态栏
      const footer = jsxRuntime.jsxs("div", { className: "cmx-u-footer", children: [
        jsxRuntime.jsx("span", { children: data && data.requests !== undefined
          ? (t("lang") === "en"
            ? `${uFull(data.requests)} requests recorded${data.firstDate ? " · since " + data.firstDate : ""}`
            : `已记录 ${uFull(data.requests)} 次请求${data.firstDate ? " · 始于 " + data.firstDate : ""}`)
          : "" }),
        jsxRuntime.jsx("span", { children: "Asia/Shanghai · " + (loading ? t("usage.loading") : t("usage.local")) }),
      ] });

      // 详情浮框：固定 356px 宽（同参考），portal 挂到 document.body 不被 modal 裁切或挤压；
      // 位置固定在 Token 活动热力图下方的空白区域（selected 行下面），绝不遮挡热力图。
      let tipNode = null;
      if (hover && hover.b) {
        const b = hover.b;
        const rect = selRowRef.current ? selRowRef.current.getBoundingClientRect() : null;
        const left = rect ? rect.left : 220;
        const top = rect ? rect.bottom + 12 : 760;
        const tipBoxStyle = {
          position: "fixed", left: left, top: top, width: "356px", boxSizing: "border-box",
          zIndex: 2147483647, pointerEvents: "none",
          backgroundColor: "var(--dsw-specific-menu-solid, #2b2b2e)",
          border: "1px solid var(--dsw-alias-border-l2, #454548)", borderRadius: "12px",
          boxShadow: "0 10px 32px rgba(0,0,0,0.45)", padding: "12px 16px",
          color: "var(--dsw-alias-label-primary, #ededed)", fontSize: "13px", lineHeight: "1.5",
          fontVariantNumeric: "tabular-nums", fontFamily: "inherit",
        };
        const tipLabelStyle = { fontSize: "13px", color: "var(--dsw-alias-label-tertiary, #a8a8a8)", whiteSpace: "nowrap" };
        const tipTotalStyle = { fontSize: "18px", fontWeight: 650, margin: "4px 0 3px", whiteSpace: "nowrap", color: "var(--dsw-alias-label-primary, #f0f0f0)" };
        const rowStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "6px 0 2px", whiteSpace: "nowrap" };
        const dotStyle = (color) => ({ width: "8px", height: "8px", borderRadius: "50%", display: "inline-block", background: color, marginRight: "7px", flex: "none" });

        if (hover.type === "heat") {
          const allRows = Object.keys(b.models || {}).filter((k) => (b.models[k].total || 0) > 0).sort((a, c) => b.models[c].total - b.models[a].total);
          const rows = allRows.slice(0, 6);
          const rest = allRows.slice(6);
          const restTotal = rest.reduce((s, k) => s + (b.models[k].total || 0), 0);
          const renderRow = (label, val, color, key) => jsxRuntime.jsxs("div", { style: rowStyle, children: [
            jsxRuntime.jsxs("span", { style: { display: "inline-flex", alignItems: "center", minWidth: 0, overflow: "hidden", whiteSpace: "nowrap" }, children: [
              jsxRuntime.jsx("i", { style: dotStyle(color) }),
              jsxRuntime.jsx("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: label }),
            ] }),
            jsxRuntime.jsx("span", { style: { whiteSpace: "nowrap", flex: "none", marginLeft: "auto" }, children: `${uCompact(val)}  ${b.total ? (val / b.total * 100).toFixed(1) + "%" : "0%"}` }),
          ] }, key);
          tipNode = jsxRuntime.jsxs("div", { style: tipBoxStyle, children: [
            jsxRuntime.jsx("div", { style: tipLabelStyle, children: uBucketLabel(b) }),
            jsxRuntime.jsx("div", { style: tipTotalStyle, children: `${uFull(b.total)} Token` }),
            jsxRuntime.jsx("div", { style: { ...tipLabelStyle, marginBottom: "6px" }, children: `${uFull(b.requests)} ${t("usage.requests")}` }),
            ...rows.map((mk, i) => renderRow(nameOf(mk), b.models[mk].total || 0, colorOf(mk), "tr" + i)),
            ...(rest.length > 0 ? [renderRow(t("lang") === "en" ? `Other ${rest.length}` : `其他 ${rest.length} 个模型`, restTotal, "#8d8d86", "rest")] : []),
          ] });
        } else {
          // 「用量详情」悬停浮框（严格对齐图 01/02 字段与排版）
          const s = monoSplit(b);
          const rs = rangeTotals(b.from, b.to, false);
          const inpTotal = s.uncached + s.cache + s.write;
          const hitPct = inpTotal > 0 ? (s.cache / inpTotal * 100).toFixed(1) + "%" : "—";
          const modelRows = Object.keys(b.models || {})
            .filter((k) => !disabledSet[k] && (b.models[k].total || 0) > 0)
            .sort((a, c) => b.models[c].total - b.models[a].total).slice(0, 8);
          const tipW = 304;
          let left = hover.x + 26;
          if (left + tipW > window.innerWidth - 16) left = hover.x - tipW - 26;
          if (left < 12) left = 12;
          const estH = 230 + modelRows.length * 22;
          const top = Math.min(Math.max(14, hover.y - 110), Math.max(14, window.innerHeight - estH - 16));
          const kvRow = (k, v, indent) => jsxRuntime.jsxs("div", { style: { display: "flex", justifyContent: "space-between", gap: "12px", padding: indent ? "1px 0 4px 12px" : "5px 0 1px", fontSize: indent ? "11px" : "12.5px", color: indent ? "var(--dsw-alias-label-tertiary,#999)" : "var(--dsw-alias-label-secondary,#ccc)", whiteSpace: "nowrap" }, children: [
            jsxRuntime.jsx("span", { children: k }),
            jsxRuntime.jsx("span", { style: { color: indent ? "var(--dsw-alias-label-tertiary,#999)" : "var(--dsw-alias-label-primary,#eee)", fontWeight: indent ? 400 : 500 }, children: v }),
          ] }, indent ? "ind" + k : "kv" + k);
          tipNode = jsxRuntime.jsxs("div", { style: { ...tipBoxStyle, width: tipW + "px", left, top }, children: [
            jsxRuntime.jsx("div", { style: tipLabelStyle, children: uBucketLabel(b) }),
            jsxRuntime.jsx("div", { style: tipTotalStyle, children: `${uFull(b.total)} Token` }),
            jsxRuntime.jsx("div", { style: { ...tipLabelStyle, marginBottom: "8px" }, children: `${uFull(b.requests)} ${t("usage.requests")}` }),
            kvRow(t("usage.fresh"), uCompact(s.fresh), false),
            kvRow((t("lang") === "en" ? "Uncached " : "未缓存 ") + uCompact(s.uncached) + (t("lang") === "en" ? " · Write " : " · 写入 ") + uCompact(s.write) + (t("lang") === "en" ? " · Out " : " · 输出 ") + uCompact(s.output), "", true),
            kvRow(t("usage.cacheRead"), uCompact(s.cache), false),
            kvRow(t("usage.hitCache"), hitPct, false),
            kvRow(t("usage.cost"), rs.costByCurrency ? uCostText(rs.costByCurrency) : "—", false),
            jsxRuntime.jsx("div", { style: { borderTop: "1px solid var(--dsw-alias-border-l1, #3a3a3a)", margin: "7px 0 3px" } }),
            ...modelRows.map((mk) => jsxRuntime.jsxs("div", { style: { display: "flex", justifyContent: "space-between", gap: "10px", padding: "4px 0 0", fontSize: "12.5px", whiteSpace: "nowrap" }, children: [
              jsxRuntime.jsxs("span", { style: { display: "inline-flex", alignItems: "center", minWidth: 0, overflow: "hidden" }, children: [
                jsxRuntime.jsx("i", { style: dotStyle(colorOf(mk)) }),
                jsxRuntime.jsx("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: nameOf(mk) }),
              ] }),
              jsxRuntime.jsx("span", { style: { flex: "none" }, children: uCompact(b.models[mk].total || 0) }),
            ] }, "mr" + mk)),
          ] });
        }
      }
      const modalPortal = react_dom.createPortal(
        jsxRuntime.jsxs("div", {
          className: "cmx-u-backdrop",
          style: { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 2147483647, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: "32px", boxSizing: "border-box", overflow: "hidden" },
          onMouseDown: (e) => { if (e.target === e.currentTarget) onClose(); },
          children: [
            jsxRuntime.jsxs("div", {
              className: "cmx-u-modal", role: "dialog", "aria-modal": "true", "aria-label": t("usage.title"),
              style: { position: "relative", width: "min(1040px, calc(100vw - 64px))", height: "min(840px, calc(100dvh - 64px))", maxWidth: "100%", maxHeight: "100%", boxSizing: "border-box", backgroundColor: "var(--dsw-specific-menu-solid, var(--dsw-alias-bg-layer-1, #1e1e20))", backdropFilter: "blur(24px) saturate(150%)", WebkitBackdropFilter: "blur(24px) saturate(150%)", color: "var(--dsw-alias-label-primary, #ededed)", border: "1px solid var(--dsw-alias-border-l2, #3a3a3a)", borderRadius: "14px", boxShadow: "0 16px 60px rgba(0,0,0,0.45)", display: "flex", flexDirection: "column", overflow: "hidden", fontSize: "13px", lineHeight: "1.5", fontVariantNumeric: "tabular-nums" },
              children: [
              jsxRuntime.jsxs("div", { className: "cmx-u-head", children: [
                jsxRuntime.jsxs("div", { children: [
                  jsxRuntime.jsx("h1", { className: "cmx-u-h1", children: t("usage.title") }),
                  jsxRuntime.jsxs("div", { className: "cmx-u-sub", children: [
                    jsxRuntime.jsx("i", { className: "cmx-u-livedot" }),
                    t("lang") === "en" ? "Local · All recorded sessions" : "本机 · 全部已记录会话",
                  ] }),
                ] }),
                jsxRuntime.jsxs("div", { className: "cmx-u-actions", children: [refreshBtn, closeBtn] }),
              ] }),
              jsxRuntime.jsx("div", { className: "cmx-u-tabsbar", children: jsxRuntime.jsxs("nav", { className: "cmx-u-tabs", children: [
                jsxRuntime.jsx("button", { type: "button", "aria-selected": tab === "overview", style: { cursor: "pointer", border: "0", background: "transparent", padding: "0 2px 10px", fontSize: "13px", fontFamily: "inherit", color: tab === "overview" ? "var(--dsw-alias-label-primary,#fff)" : "var(--dsw-alias-label-tertiary,#999)", fontWeight: tab === "overview" ? 600 : 400, borderBottom: tab === "overview" ? "2px solid #f5a524" : "2px solid transparent" }, onClick: () => { setTab("overview"); setHover(null); }, children: t("usage.tabOverview") }),
                jsxRuntime.jsx("button", { type: "button", "aria-selected": tab === "details", style: { cursor: "pointer", border: "0", background: "transparent", padding: "0 2px 10px", fontSize: "13px", fontFamily: "inherit", color: tab === "details" ? "var(--dsw-alias-label-primary,#fff)" : "var(--dsw-alias-label-tertiary,#999)", fontWeight: tab === "details" ? 600 : 400, borderBottom: tab === "details" ? "2px solid #f5a524" : "2px solid transparent" }, onClick: () => { setTab("details"); setHover(null); }, children: t("usage.tabDetails") }),
              ] }) }),
              jsxRuntime.jsx("div", { className: "cmx-u-body", style: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", padding: "0 26px 14px", display: "flex", flexDirection: "column", boxSizing: "border-box" }, children: [bodyContent, footer] }),
              ],
            }),
          ],
        }),
        document.body,
      );
      return jsxRuntime.jsxs(react.Fragment, { children: [
        modalPortal,
        tipNode ? react_dom.createPortal(tipNode, document.body) : null,
      ] });
    }

    function beijingTodayStr() {
      const d = new Date(Date.now() + 8 * 3600 * 1000);
      return d.toISOString().slice(0, 10);
    }

    const I = primitives || {};
    /**
     * 计量图标：电池（数据库）图标。
     *
     * 为什么不用 sparkle：官方「Token 用量」pill 自己就用 sparkle，
     * 这个花费 pill 紧贴在它左边，两个 sparkle 并排会看起来是重复的同一个图标。
     * 电池图标与它区分开，且语义上更贴近「耗电 = 花钱」。
     *
     * 逐个回退，最后退到空 span，绝不让图标缺失把整个 pill 弄崩：
     *   IconDatabaseOutlineRegular（各版本都在）
     *   IconSparkleRegular（0.2.2 起 sparkle 的新名，仅作后备）
     *   IconSparkle（更早版本的 sparkle 名）
     */
    const CostIcon = I.IconDatabaseOutlineRegular
      ?? I.IconSparkleRegular
      ?? I.IconSparkle
      ?? function Fallback(props) { return react.createElement("span", props); };

    function Panel(props) {
      const { data, sessionId, t, onClose, onRefresh } = props;
      const [resetDone, setResetDone] = react.useState(false);
      const [copied, setCopied] = react.useState(false);
      const [uTotals, setUTotals] = react.useState(null);
      react.useEffect(() => {
        let alive = true;
        fetch("/ds-cost/usage", { cache: "no-store", headers: { accept: "application/json" } })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => { if (alive && j) setUTotals(j); })
          .catch(() => {});
        return () => { alive = false; };
      }, [data?.entry?.lastAt]);
      const entry = data?.entry ?? {};
      // 面板自身计算金额：此前误用了 CostPill 作用域里的 cost（未定义），
      // 点击展开时抛 ReferenceError，被槽位 ErrorBoundary 捕获后把整个 pill 卸载。
      const cost = Number(entry.cost) || 0;
      const currency = entry.currency || "CNY";

      // ---- 多币种：各币种独立展示，绝不相加 ----
      const byCurrency = entry.costByCurrency ?? {};
      const currencies = Object.keys(byCurrency).filter((c) => (byCurrency[c]?.samples ?? 0) > 0);
      const multi = currencies.length > 1;

      // ---- 按模型分组 ----
      const byModel = entry.byModel ?? {};
      const modelRows = Object.keys(byModel)
        .map((k) => ({ key: k, ...byModel[k] }))
        .filter((r) => (r.samples ?? 0) > 0)
        .sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0));

      // 金额部分：单币种时沿用峰谷两栏；多币种时逐币种列出。
      const rows = [];
      if (multi) {
        for (const c of currencies) {
          const s = byCurrency[c] ?? {};
          rows.push([c === "USD" ? "USD" : "CNY", moneyC(s.cost, c)]);
        }
      } else {
        rows.push([t("detail.peak"), moneyC(entry.costPeak, currency)]);
        rows.push([t("detail.off"), moneyC(entry.costOff, currency)]);
      }
      if ((entry.unknownSamples ?? 0) > 0) rows.push([t("detail.unknown"), String(entry.unknownSamples)]);

      // 面板标题右侧的金额：多币种时同样逐币种列出，不显示混币之和。
      const headLabel = multi
        ? currencies.map((c) => moneyC(byCurrency[c]?.cost, c)).join(" + ")
        : moneyC(entry.cost, currency);

      // token 明细：与官方「Token 用量」面板同一套数字、同一套口径。
      const tk = entry.tokens ?? {};
      const uIn = tk.uncachedInputTokens ?? 0;
      const cR = tk.cacheReadTokens ?? 0;
      const cW = tk.cacheWriteTokens ?? 0;
      const out = tk.outputTokens ?? 0;
      const totalTok = uIn + cR + cW + out;
      // 官方口径的缓存命中率：缓存读取 / (缓存读取 + 未缓存输入)
      const hitBase = cR + uIn;
      const tokenRows = [
        [t("t.hitRate"), hitBase > 0 ? Math.round(cR / hitBase * 100) + "%" : "—"],
        [t("t.uncached"), uIn.toLocaleString("en-US") + " tok"],
        [t("t.cacheRead"), cR.toLocaleString("en-US") + " tok"],
      ];
      if (cW > 0) tokenRows.push([t("t.cacheWrite"), cW.toLocaleString("en-US") + " tok"]);
      tokenRows.push([t("t.output"), out.toLocaleString("en-US") + " tok"]);
      if (totalTok > 0) tokenRows.push([t("t.total"), totalTok.toLocaleString("en-US") + " tok"]);
      // 综合单价只在单币种时有意义；多币种下混算会得出无意义的数字。
      if (totalTok > 0 && cost > 0 && !multi) tokenRows.push([t("rate"), moneyC(cost / totalTok * 1e6, currency) + " / 1M"]);

      const rowList = (items, prefix) => jsxRuntime.jsx("dl", {
        className: "cmx-rows",
        children: items.map(([k, v], i) =>
          jsxRuntime.jsxs("div", { className: "cmx-row", children: [
            react.createElement("dt", { key: "k" }, k),
            react.createElement("dd", { key: "v" }, v),
          ] }, prefix + i)
        ),
      });

      const doCopyBill = (e) => {
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
        const isZh = t("lang") === "zh";
        const totalTxt = headLabel;
        const peakOffTxt = multi
          ? ""
          : (isZh
            ? `\n- 高峰花费：${moneyC(entry.costPeak, currency)} ｜ 空闲花费：${moneyC(entry.costOff, currency)}`
            : `\n- Peak cost: ${moneyC(entry.costPeak, currency)} | Off-peak cost: ${moneyC(entry.costOff, currency)}`);
        const modelLines = modelRows.length > 0
          ? "\n" + modelRows.map((r) => `- ${r.label || r.key}: ${r.priced === false ? (isZh ? "未计价" : "unpriced") : moneyC(r.cost, r.currency)} (${compactTokens(r.tokens)} tok)`).join("\n")
          : "";
        const hitTxt = hitBase > 0 ? Math.round(cR / hitBase * 100) + "%" : "—";
        const periodTxt = data?.inPeak === true ? t("now.peak") : t("now.off");
        const updatedTxt = data?.pricingUpdatedAt || data?.pricing?.updatedAt || "";
        const txt = isZh
          ? `**本次会话花费：${totalTxt}**（${periodTxt}）${peakOffTxt}\n\n**按模型**：${modelLines}\n\n缓存命中率：${hitTxt}${updatedTxt ? `\n价目核对：${updatedTxt}` : ""}\n由 dsh-costbar 本地估算（非官方账单）· https://github.com/LINK01LI/dsh-costbar`
          : `**Session cost: ${totalTxt}** (${periodTxt})${peakOffTxt}\n\n**By model**:${modelLines}\n\nCache hit rate: ${hitTxt}${updatedTxt ? `\nPrice table checked: ${updatedTxt}` : ""}\nEstimated locally by dsh-costbar (not an official bill) · https://github.com/LINK01LI/dsh-costbar`;
        const legacyCopy = (s) => {
          try {
            const ta = document.createElement("textarea");
            ta.value = s;
            ta.style.cssText = "position:fixed;left:-9999px;opacity:0;";
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
          } catch { /* ignore */ }
        };
        const done = () => { setCopied(true); setTimeout(() => setCopied(false), 2000); };
        if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(txt).then(done).catch(() => { legacyCopy(txt); done(); });
        } else {
          legacyCopy(txt);
          done();
        }
      };

      return jsxRuntime.jsxs("div", {
        className: "cmx-panel",
        role: "dialog",
        children: [
          jsxRuntime.jsxs("div", { className: "cmx-head", children: [
            react.createElement(CostIcon, { className: "cmx-ico" }),
            react.createElement("span", { children: t("title") }),
            jsxRuntime.jsx("span", { className: "cmx-fig", children: headLabel }),
          ]}),
          jsxRuntime.jsx("div", { className: "cmx-sub", children: (data?.inPeak === true ? t("now.peak") : t("now.off")) + (data?.live === true ? " · " + t("live") : "") }),
          jsxRuntime.jsx("div", { className: "cmx-rule" }),
          // 每行包一层 div.cmx-row：CSS 的 .cmx-row 是 flex 左右分布，
          // 此前把 dt/dd 平铺成兄弟节点，导致标签与数值各占一行、面板被撑高一倍。
          rowList(rows, "r"),

          // ---- 按模型分行（同会话换模型时各自独立显示）----
          modelRows.length > 1 ? jsxRuntime.jsxs(react.Fragment, { children: [
            jsxRuntime.jsx("div", { className: "cmx-rule" }),
            jsxRuntime.jsx("div", { className: "cmx-sub", children: t("byModel") }),
            jsxRuntime.jsx("dl", {
              className: "cmx-rows",
              children: modelRows.map((r, i) => jsxRuntime.jsxs("div", { className: "cmx-row", children: [
                react.createElement("dt", { key: "k", title: r.key },
                  (r.label || r.key) + (r.priced === false ? " · " + t("unpriced") : "")),
                react.createElement("dd", { key: "v" },
                  (r.priced === false ? "—" : moneyC(r.cost, r.currency)) + "  " + compactTokens(r.tokens)),
              ] }, "m" + i)),
            }),
          ]}) : null,

          tokenRows.length > 0 ? jsxRuntime.jsxs(react.Fragment, { children: [
            jsxRuntime.jsx("div", { className: "cmx-rule" }),
            rowList(tokenRows, "tk"),
          ]}) : null,

          // ---- 单价：按模型展示其峰/谷价 ----
          modelRows.filter((r) => r.priced !== false).slice(0, 4).map((r, i) => {
            const rp = rateOf(r.key, data?.pricing);
            if (rp === null) return null;
            return jsxRuntime.jsxs(react.Fragment, { children: [
              jsxRuntime.jsx("div", { className: "cmx-rule" }),
              jsxRuntime.jsx("div", { className: "cmx-sub", children: t("rates") + " · " + (r.label || r.key) }),
              rowList([
                [t("peak") + " ↑ / ↓ / out", rp.peak.input + " / " + rp.peak.cacheRead + " / " + rp.peak.output],
                [t("off") + " ↑ / ↓ / out", rp.off.input + " / " + rp.off.cacheRead + " / " + rp.off.output],
              ], "p" + i),
              jsxRuntime.jsx("div", { className: "cmx-sub", children: r.currency === "USD" ? t("perMillionUsd") : t("perMillion") }),
            ]}, "pr" + i);
          }),

          modelRows.length === 1 && modelRows[0].priced === false
            ? jsxRuntime.jsx("div", { className: "cmx-sub", children: t("unknown") }) : null,

          jsxRuntime.jsxs("div", { className: "cmx-actions", children: [
            react.createElement("button", {
              type: "button",
              className: "cmx-reset",
              onClick: () => {
                // 重置本次会话 = 重新计算本次会话价格：不再删除会话数据，token 统计保留。
                fetch("/ds-cost/reset?id=" + encodeURIComponent(sessionId), { method: "POST" })
                  .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
                  .then(() => {
                    setResetDone(true);
                    if (typeof onRefresh === "function") onRefresh();
                  })
                  .catch(() => {});
              },
            }, t("reset")),
            jsxRuntime.jsx("button", {
              type: "button",
              className: "cmx-reset cmx-copy",
              onClick: doCopyBill,
              children: copied ? t("copyBill.done") : t("copyBill"),
            }),
          ]}),

          resetDone ? jsxRuntime.jsx("div", { className: "cmx-sub", children: t("reset.done") }) : null,

          // 固定位置的「统计用量」入口行（仿参考截图 1：今日用量 / 本周用量 / 统计用量 ›）
          jsxRuntime.jsxs("div", { className: "cmx-u-entry", children: [
            jsxRuntime.jsxs("div", { children: [
              jsxRuntime.jsx("span", { className: "cmx-u-entry-label", children: t("usage.today") }),
              jsxRuntime.jsx("div", { className: "cmx-u-entry-val", children: (uTotals ? uCompact(uTotals.todayTokens) : "—") + " toks" }),
            ] }),
            jsxRuntime.jsxs("div", { children: [
              jsxRuntime.jsx("span", { className: "cmx-u-entry-label", children: t("usage.week") }),
              jsxRuntime.jsx("div", { className: "cmx-u-entry-val", children: (uTotals ? uCompact(uTotals.weekTokens) : "—") + " toks" }),
            ] }),
            jsxRuntime.jsx("button", {
              type: "button", className: "cmx-u-entry-link",
              onClick: (e) => { e.stopPropagation(); uiStore.set({ open: false, usageOpen: true }); },
              children: t("usage.open") + " ›",
            }),
          ] }),
        ].filter(Boolean),
      });
    }

    /**
     * 从 host 下发的 pricing 表里取出某模型的现行单价（用于面板展示）。
     * @returns {{peak:object, off:object} | null}
     */
    function rateOf(modelKey, pricing) {
      if (!pricing || !Array.isArray(pricing.vendors)) return null;
      for (const v of pricing.vendors) {
        for (const m of v.models ?? []) {
          if (m.id !== modelKey) continue;
          // 分档模型：展示第一档（标准档）价格
          if (Array.isArray(m.tiers) && m.tiers.length > 0) {
            const t0 = m.tiers[0];
            return { peak: t0, off: t0 };
          }
          const peak = m.peak ?? m.off;
          const off = m.off ?? m.peak;
          if (!peak || !off) return null;
          return { peak, off };
        }
      }
      return null;
    }

    /**
     * 面板错误边界：面板内部的任何渲染错误都不应连累 pill 本身。
     * 槽位级的 ErrorBoundary 会把"本条目的整棵子树"卸载，所以面板需要自己的边界。
     */
    class PanelBoundary extends react.Component {
      constructor(props) { super(props); this.state = { failed: false }; }
      static getDerivedStateFromError() { return { failed: true }; }
      componentDidCatch() { try { this.props.onError?.(); } catch { /* ignore */ } }
      render() { return this.state.failed ? null : this.props.children; }
    }

    /** 状态栏中间的花费 pill。 */
    function CostPill(props) {
      ensureStyles();
      // 注意：slot 注入的 props 里确实含 sessionId 与 t（实测确认），
      // 但早期渲染/极端时序下可能尚未就绪，故一律做防御性取值，
      // 避免整个 dock 槽位因一次读取失败而崩溃。
      const p = props || {};
      const sessionId = typeof p.sessionId === "string" ? p.sessionId : "";
      const t = typeof p.t === "function" ? p.t : (k) => k;
      // 官方会话 hook：running=true 表示本轮正在流式输出（此时花费正在累积）。
      const running = typeof p.useSession === "function" ? p.useSession((st) => st.running) : false;
      const { data, failed, refresh } = useCostData(sessionId, sessionId !== "", running === true);
      const ui = useUiState();
      const open = ui.open;
      const pos = ui.pos;
      const rootRef = react.useRef(null);
      const panelRef = react.useRef(null);
      const setOpen = (v) => { if (v) uiStore.set({ open: true }); else uiStore.close(); };

      // 点击外部关闭
      react.useEffect(() => {
        if (!open) return void 0;
        const onDown = (e) => {
          const root = rootRef.current;
          const panel = panelRef.current;
          if (root !== null && root.contains(e.target)) return;
          if (panel !== null && panel.contains(e.target)) return;
          uiStore.close();
        };
        document.addEventListener("mousedown", onDown, true);
        return () => document.removeEventListener("mousedown", onDown, true);
      }, [open]);

      // 面板定位（与官方弹层一致：贴 pill 上方）
      react.useEffect(() => {
        if (!open) return void 0;
        const place = () => {
          const root = rootRef.current;
          if (root === null) return;
          const r = root.getBoundingClientRect();
          uiStore.set({ pos: { left: Math.max(8, Math.min(r.left, window.innerWidth - 288)), bottom: Math.max(8, window.innerHeight - r.top + 8) } });
        };
        place();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
          window.removeEventListener("resize", place);
          window.removeEventListener("scroll", place, true);
        };
      }, [open]);

      if (failed) return null;
      const entry = data?.entry;
      const cost = entry?.cost ?? 0;
      const has = (entry?.samples ?? 0) > 0;
      // 实时：本轮运行中即使还没有新采样，也显示"仍在累积"的脉冲点。
      // 【0.2.1 适配】0.2.1 的 slot 标准 props 不再提供 useSession
      // （uiSession.provide 只声明 hooks: ["conversation","input"]，
      //  props: ["inputActions"]），导致上面的 running 恒为 false、绿点消失。
      // host 侧已在 payload 里给出权威的 live 字段（turn/start→true，
      // turn/end→false），优先用它；useSession 仍在时作为回退。
      const serverLive = data?.live === true;
      const live = has && (serverLive || running === true);
      // ---- 多币种：主金额按币种分别显示，绝不相加 ----
      // entry.cost 是跨币种的算术和，只用于兼容旧字段，**不能**直接当金额显示，
      // 否则「¥ + $」会被加在一起、再套上单一货币符号。
      const curMap = entry?.costByCurrency ?? {};
      const activeCurs = Object.keys(curMap).filter((c) => (curMap[c]?.samples ?? 0) > 0);
      let label;
      if (!has) {
        label = t("loading");
      } else if (activeCurs.length === 0) {
        label = symbolOf(entry?.currency) + " 0.00";
      } else if (activeCurs.length === 1) {
        const c = activeCurs[0];
        label = moneyC(curMap[c].cost, c);
      } else {
        // 多币种：按固定顺序（CNY 在前）逐币种列出
        label = activeCurs
          .sort((a, b) => (a === "CNY" ? -1 : b === "CNY" ? 1 : a.localeCompare(b)))
          .map((c) => moneyC(curMap[c].cost, c))
          .join(" + ");
      }
      const aria = t("title") + (has ? ": " + label : "") + (live ? " — " + t("live") : "");
      const tip = aria + (has && typeof data?.inPeak === "boolean" ? " · " + (data.inPeak ? t("now.peak") : t("now.off")) : "");

      return jsxRuntime.jsxs("span", {
        ref: rootRef,
        className: "cmx-root",
        children: [
          jsxRuntime.jsxs("button", {
            type: "button",
            className: "cmx-pill",
            "aria-haspopup": "dialog",
            "aria-expanded": open,
            "aria-label": aria,
            title: tip,
            onClick: () => {
              // 打开前同步算好位置，避免依赖 effect 里的 setPos 造成的竞态
              // （面板此前要等 pos 就绪才渲染，窗口期内可能"看不到面板"）。
              const next = !open;
              let nextPos = pos;
              if (next) {
                try {
                  const r = rootRef.current?.getBoundingClientRect();
                  if (r) {
                    // 水平夹紧到视口内；垂直用 bottom 锚定（面板自下向上生长），
                    // 配合 .cmx-anchor 的 max-height，任何窗口都不会跑出屏幕。
                    const width = 288;
                    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
                    const bottom = Math.max(8, window.innerHeight - r.top + 8);
                    nextPos = { left, bottom };
                  }
                } catch { /* ignore */ }
              }
              uiStore.set({ open: next, pos: nextPos });
            },
            children: [
              jsxRuntime.jsx(CostIcon, { className: "cmx-ico" }),
              jsxRuntime.jsx("span", { className: "cmx-val cmx-peak", children: label }),
              live ? jsxRuntime.jsx("span", { className: "cmx-live", title: t("live") }) : null,
            ].filter(Boolean),
          }),
          open ? react_dom.createPortal(
            jsxRuntime.jsx(PanelBoundary, {
              onError: () => setOpen(false),
              children: jsxRuntime.jsx("div", {
                ref: panelRef,
                className: "cmx-anchor",
                style: pos === null
                  ? { left: "8px", bottom: "8px" }
                  : { left: pos.left + "px", bottom: pos.bottom + "px" },
                children: jsxRuntime.jsx(Panel, { data, sessionId, t, onClose: () => setOpen(false), onRefresh: refresh }),
              }),
            }),
            document.body,
          ) : null,
          ui.usageOpen === true ? react_dom.createPortal(
            jsxRuntime.jsx(UsageDashboard, { t, onClose: () => uiStore.set({ usageOpen: false }) }),
            document.body,
          ) : null,
        ],
      });
    }

    const inject = ["slots", "locale"];
    function apply(ctx) {
      ensureStyles();
      // 仅清理此前调试版本留在 window 上的匿名 error 监听器与 #cmx-err 残留红框：
      // 匿名监听器无法被组件卸载移除，只有整页重载能清掉；用 sessionStorage 标记保证最多重载一次。
      try {
        if (typeof window !== "undefined" && typeof document !== "undefined" &&
            document.getElementById("cmx-err") !== null &&
            window.sessionStorage.getItem("cmx-clean-reload") !== "1") {
          window.sessionStorage.setItem("cmx-clean-reload", "1");
          window.location.reload();
          return;
        }
      } catch { /* ignore */ }
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), "cost-meter: dictionaries");
      const t = ctx.locale.bind(NS);
      // order 2：0.4 起官方 dock 注册 activity（order 0）与 usage（order 1）两个 pill，
      // 上下文 meter 紧随 dock 之后，因此 order 2 恰好插在官方用量 pill 与上下文之间。
      //
      // 重要：slot 自身注入的是 {keyboard, addFiles, hooks…}，**不含 sessionId**。
      // 必须在本条目自己的 inject(sessionId) 里把 sessionId 传下去，否则组件拿不到，
      // 会在读取 sessionId 时抛错并让整个 dock 槽位崩溃（实测
      // "Cannot read properties of undefined (reading 'sessionId')"）。
      ctx.slots.inject("conversation.composer.dock", () =>
        ctx.slots.register(
          {
            name: "conversation.composer.dock",
            id: "cost-meter",
            order: 2,
            locale: NS,
            // 防御：sessionId 来自 scope binding 的 key；绑定尚未就绪时
            // 该参数为 undefined，这里一律归一化为字符串，避免下游读取崩溃。
            inject: (sessionId) => ({ sessionId: typeof sessionId === "string" ? sessionId : "" }),
          },
          CostPill,
        ),
      );
    }

    module.exports = { inject, apply, name: "dsh-costbar-client", t: undefined };
    return module.exports;
  },
});
