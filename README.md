# dsh-costbar

[中文](./README.md) | [English](./README.en.md)

> **在 DeepSeek Harness 状态栏实时显示本次会话花费，换模型、跨峰谷时段也能一笔一笔算准——零配置、纯本地的小电池账本，附可分享的会话账单与年度用量年鉴。**

> **English**: A zero-config, local-only session cost pill for [DeepSeek Harness](https://github.com/deepseek-ai) (DSH). Priced per sample by its real model and timestamp — mid-session model switches and DeepSeek peak/off-peak windows are split accurately. One-click Markdown bill copy, CNY/USD kept separate, and a visual usage dashboard.

> ℹ️ **原名 `dsh-cost-meter`**：因 npm 上的 `dsh-cost-meter` 已被另一个项目占用，本仓库与包名自 0.4.1 起更名为 `dsh-costbar`。请勿执行 `dsh plugin add dsh-cost-meter`（那会装到别人的包）；内部行 id 与 `cost-meter.json` 数据文件保持不变，已有累计数据不受影响。

![status](https://img.shields.io/badge/DSH-0.4.x-blue) [![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

## 功能特性

- **实时金额**：对话进行中即时累加，数字旁有脉冲圆点提示「仍在上涨」
- **多厂商计价**：内置 13 家厂商、108 个模型的价目表，国内厂商计人民币、国外厂商计美元
- **逐样本按真实模型计费**：每个采样用**自身携带的** `message.source.model` + provider 定价（处理路由组短代号歧义），同一会话中途切换模型也能分别准确计费
- **峰谷分价**：按每次采样**自身时间戳**判定高峰/空闲（DeepSeek 适用），跨时段会话可精确拆分
- **多币种独立累计**：人民币与美元**绝不相加**，各自独立统计与展示
- **一键复制账单**：明细面板内置「复制账单」按钮，一键复制含模型分项、峰谷金额与核对日期的 Markdown 摘要，方便贴到群聊/笔记里分享或归档
- **自定义价格覆盖表（0.4.2 新增）**：支持本地覆盖文件给中转私有模型名做别名映射、自定义单价或设置折扣倍率，改完文件数秒内自动生效、无需重启
- **年度用量年鉴与图表大窗口**：内置「统计用量」入口，提供「活动概览」（年度贡献热力图）与「用量详情」（冰山图、模型×时间打孔卡、按模型明细表）
- **重置 = 重新计价（不丢数据）**：「重置本次会话」不会删除会话记录或 token 统计，只按当前价目表重新计算价格并刷新显示
- **与官方 token 统计逐位一致**：复刻官方 tokenMeter 的 `addReplacing` + 重试去重 + 同 `(turn,step)` 唯一规则
- **冷启动重建**：DSH 重启后首次访问时从磁盘会话日志（多帧 zstd）完整重建并记录 `baselineSeq`
- **零官方文件改动**：纯插件方式，固定注册到官方 `conversation.composer.dock` 槽位（order 2）

## 界面预览

> 以下预览图均由插件真实前端组件配合**纯虚构合成数据**渲染生成，仅用于功能展示，**不包含任何真实用户的用量、费用或配置数据**。

### 动态演示（真实 DSH 界面 + 合成数据模拟）

![dsh-costbar 动态演示](./assets/demo.gif)

### 1. 状态栏位置与本次会话明细

电池图标 pill 固定在官方用量 pill 与「上下文」之间。点击展开明细面板，可查看高峰/空闲花费、按模型分项、缓存命中率、峰谷单价与当前单价；
面板最底部固定一行 **今日用量 / 本周用量 / 统计用量 ›**。

![状态栏位置与明细面板](./docs/images/preview-panel.png)

### 2. 用量统计 · 活动概览

- 顶部 5 张汇总卡：**今日用量 / 本周用量 / 本月用量 / 累计用量 / 累计金额**（累计金额按币种分行显示，人民币与美元绝不相加）
- **Token 活动热力图**：支持每天 / 每周切换与年份下拉，月份与星期刻度、四档色阶、年度 Token 合计
- 鼠标悬停任意格子时，**当日详情卡片显示在热力图下方空白区域**（总 Token、请求数、各模型 token 与占比），**不遮挡热力图**
- 底部选中日期可点击「**查看明细**」直接跳转「用量详情」

![用量统计 - 活动概览](./docs/images/preview-overview.png)

### 3. 用量统计 · 用量详情

- 「按模型统计」区间合计（总 Token · 请求数 · 约金额）+ `‹ 区间 ›` 翻页 + **天 / 周 / 月** 切换（天=当月按日、周=近 12 周、月=近 12 个月）
- **模型图例**：点击可隐藏/显示对应模型，过滤结果实时作用于图表与表格
- **冰山图**：水线以上为新增（未缓存输入 + 缓存写入 + 输出），水线以下为缓存读取，上下同一比例尺
- **模型 × 时间打孔卡**：每行一个模型，圆面积代表 Token（右上角带圆面积参考标尺）
- **按模型明细表**：`模型 | 总 Token | 未缓存输入 | 缓存读取 | 输出 | 缓存率 | 换算金额`
- **悬停交互**：悬停某列时该列出现竖向高亮背景带，当前柱子/圆点/日期数字高亮，并在旁边弹出完整字段详情框（不遮挡当前高亮列）

![用量统计 - 用量详情](./docs/images/preview-details.png)

## 界面位置

插件固定挂载在官方 InputBar 的 dock 区：

```
[ ActivityPill (order 0) ] [ UsagePill (order 1) ] [ dsh-costbar (order 2) ] [ ContextMeter ]
```

它**恰好**落在官方「用量」pill 与「上下文」之间，与状态栏同排、视觉一体，位置固定不变。

## 安装

> 要求：Node.js ≥ 24.9，DSH `^0.4.0-rc.1`（内核 `0.4.0-rc.1` 已验证）

> [!IMPORTANT]
> npm 上的 `dsh-cost-meter` 是另一个同名插件，**不是本项目**（本项目原名也叫 `dsh-cost-meter`，现已更名为 `dsh-costbar`）。请不要执行 `dsh plugin add dsh-cost-meter`，否则会装到别人的包。

**最简方式**：直接把下面这句话发给 DSH：

> 帮我安装插件“https://github.com/LINK01LI/dsh-costbar”

也可以使用 GitHub Release 的预构建包（适用于 `dsh web` / CLI；把 `<profile>` 换成你的 profile 名）：

```bash
dsh plugin --profile <profile> add https://github.com/LINK01LI/dsh-costbar/releases/download/v0.4.2/dsh-costbar-0.4.2.tgz
```

本地开发安装：

```bash
# 在你的 DSH profile 目录下（例如 ~/.dsh/profiles/desktop）
pnpm add file:/path/to/dsh-costbar
```

然后在 profile 的 `package.json` 里把 `dsh-costbar` 加入 `dsh.profile.bundles`：

```json
{
  "dsh": {
    "profile": {
      "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-costbar"]
    }
  }
}
```

重启 DSH 客户端后生效。

## 计价规则

价目表维护在 **`src/pricing.js` 的 `PRICING`** 常量中（数据与逻辑分离，改价只需改数据）。
所有价格取自各厂商官方公开定价页（最近核对日期：**2026-12-24**），单位均为「每百万 tokens」。

### 币种约定

| 类别 | 币种 | 说明 |
|---|---|---|
| 国内厂商 | **人民币（CNY，¥）** | 取中国站人民币刊例价 |
| 国外厂商 | **美元（USD，$）** | 取官方美元原价 |

> 两种币种**分别累计、绝不换算相加**。面板与统计窗口在同时存在两种币种时，会分别列出各币种金额。

### 内置厂商一览

| 厂商 | 币种 | 模型数 | 峰谷计价 |
|---|---|---|---|
| DeepSeek | ¥ | 2 | ✅ 有峰谷 |
| 智谱 GLM | ¥ | 9 | — |
| 通义千问 | ¥ | 8 | — |
| MiniMax | ¥ | 4 | — |
| 月之暗面 Kimi | ¥ | 7 | — |
| 字节豆包 | ¥ | 4 | — |
| 腾讯混元 | ¥ | 10 | — |
| 小米 MiMo | ¥ | 3 | — |
| 阶跃星辰 StepFun | ¥ | 6 | — |
| OpenAI | $ | 18 | — |
| Anthropic | $ | 13 | — |
| Google Gemini | $ | 16 | — |
| xAI Grok | $ | 8 | — |
| **合计** | — | **108** | — |

### DeepSeek 峰谷价（元 / 百万 tokens）

| 模型 | 时段 | 输入 | 输出 | 缓存读取 |
|---|---|---|---|---|
| DeepSeek V4.1 Flash | 高峰 | 2 | 8 | 0.04 |
| DeepSeek V4.1 Flash | 空闲 | 1 | 4 | 0.02 |
| DeepSeek V4 Pro | 高峰 | 9 | 27 | 0.3 |
| DeepSeek V4 Pro | 空闲 | 4.5 | 13.5 | 0.15 |

**高峰时段**（北京时间）：`09:00–12:00`、`14:00–18:00`
**法定节假日**：按 `CN_HOLIDAYS` 表全天视为空闲价。

### 长度阶梯价

部分厂商按**单次请求的输入长度**分档计价（智谱、通义、MiniMax、OpenAI、Grok 等）。
价目表中用 `tiers` 字段表达，计价时按本次采样的输入总量自动选档，例如：

```js
tiers: [
  { upTo: 512000, input: 2.1,  output: 8.4,  cacheRead: 0.42 },
  { upTo: Infinity, input: 4.2, output: 16.8, cacheRead: 0.84 },
]
```

### 渠道与促销的处理口径

计价**只看模型本身，统一按官方标准刊例价计费**，与外部调用渠道无关：

- 第三方渠道免费或打折 → 仍按该模型官方标准价计，不记 0
- 第三方渠道加价倍率 → 忽略，不用渠道价格
- 官方限时促销 → 按**标准刊例价**计，促销说明只写进模型 `note` 备查
- 官方已公布的**将来**调价 → 按**当前已生效**价计，到期后需同步更新 `PRICING`

### 缓存写入口径

`cacheWrite` 的含义如下：

| 值 | 含义 | 计价 |
|---|---|---|
| `0` | 官方明确**写入免费** | 0 |
| `null` | 官方**未单列**写入价 | 按「未命中输入」价计 |
| 数字 | 官方有独立写入价 | 按该价计 |

### 完全忽略的模型与未知模型

- 少量早期灰测模型或免费渠道专用代号不属于常规在用计费模型，完全不计入（不累计 token、不计入「未计价」），名单维护在 `src/pricing.js` 的 `IGNORED` 中。
- 其余不在价目表中的模型**不猜价**：只累计 token、不产生金额，并在面板标记「未计价」，避免金额悄悄偏小而不被察觉。

> ⚠️ 模型与价格会随时间变化。**请定期核对各厂商官方定价页**，并更新 `PRICING` 与 `updatedAt`。

### 自定义价格覆盖表（本地覆盖文件，0.4.2 新增）

如果你的中转/路由组使用私有模型代号（不在内置表里会显示「未计价」），或者你拿到的是官方刊例价之外的**折扣价**，不用改代码——新建文件：

```
<DSH_HOME>/cost-meter-pricing-override.json
```

（Windows 默认即 `C:\Users\<你的用户名>\.dsh\cost-meter-pricing-override.json`；Linux/macOS 为 `~/.dsh/cost-meter-pricing-override.json`。）

**三种写法 + 一个全局倍率**（所有单价单位均为「每百万 tokens」）：

```json
{
  "updatedAt": "2026-12-27",
  "multiplier": 1,
  "models": {
    "my-private-code": "deepseek-v4.1-flash",
    "magpie/discount-code": { "aliasOf": "deepseek-v4.1-flash", "label": "私有通道(5折)", "multiplier": 0.5 },
    "my-relay-model": { "label": "自建中转", "currency": "CNY", "input": 1.5, "output": 6, "cacheRead": 0.15 },
    "peak-relay": { "currency": "CNY", "input": 1, "output": 4, "peak": { "input": 2, "output": 8 } },
    "usd-relay": { "currency": "USD", "input": 2, "output": 10 }
  }
}
```

- **字符串简写**：`"私有代号": "内置模型id"` —— 直接按内置模型的官方价算；
- **别名 + 折扣**：`{ "aliasOf": "内置模型id", "multiplier": 0.5, "label": "..." }` —— 按内置模型价格的指定倍率算；
- **自定义单价**：必须提供非负数字 `input` 和 `output`；可选 `currency`（`CNY` 默认，或 `USD`）、`cacheRead`（默认 0）、`cacheWrite`（缺省按 input 计）；给了 `peak` 子对象就启用高峰/空闲双档，顶层作为空闲价；
- **顶层 `multiplier`**：对全局价格乘系数（例如某些中转全场 6 折可设为 `0.6`）；
- **键的作用域**：写 `"provider/模型名"` 可只对指定路由组生效（优先于裸模型名），解决同名短代号在不同路由组指代不同模型的问题；
- **优先级与安全**：用户覆盖**优先于内置表**；非法条目（缺字段、负价格、错误币种等）会逐条跳过，可在 `/ds-cost/state` 返回的 `overrideInfo.errors` 里查看原因，绝不影响插件运行；覆盖模型的单价会原样显示在面板「当前单价」区；
- **热生效与重算**：文件修改后约 3 秒内自动重读，无需重启；此后点面板的「重置本次会话」即可让历史会话也按新价格完整重算。

## 工作原理

### Host half（`src/index.js` + `src/pricing.js` + `src/override.js`）

- 监听 `session/event`，对 `assistant/message` 的 `usage` 采样
- **模型识别优先级**：
  1. `event.data.message.source.model` —— 样本自带的真实后端模型
  2. `state.model` —— 会话级模型选择，仅作兜底
- 用**该事件自身时间戳**判定高峰/空闲，按当时模型单价累加，并同时记录按日按模型的 `byDay` 累计供用量统计使用
- 累计结果持久化到 `<DSH_HOME>/cost-meter.json`（home 级，跨 profile 共享）
- 通过 `webServer` 暴露 HTTP 接口

### Browser half（`client/client.js`）

- 固定注册到 `conversation.composer.dock`（order 2）
- 通过 `EventSource` 订阅 `/ds-cost/stream`（SSE），失败时 4 秒轮询回退
- 计费栏明细面板最底部固定显示今日/本周用量与「统计用量 ›」入口
- 点击「统计用量 ›」弹出**独立的「用量统计」大窗口**（包含「活动概览」与「用量详情」两个标签页）
- **「重置本次会话」= 重新计算本次会话价格**：不删除会话数据，token 统计原样保留，从会话日志重新折叠后刷新计费栏
- **不维护价目表副本**：单价一律由 host 下发（`pricing` 字段），避免两端不同步

## 用量统计口径

统计口径对齐参考项目（`antigrative-dashboard`）的本地用量账本：

- **total = uncached input + cache read + cache write + output**（output 已含 thinking）
- 日期按 **Asia/Shanghai**，**周一为一周起始**
- 今日 / 本周（周一起）/ 本月（本月 1 号起）均截至今天；累计 = 全部
- 按模型字段：总 Token / 未缓存输入 / 缓存读取 / 输出 / 缓存率 / 换算金额，其中：
  **缓存率 = cacheRead ÷ (uncached + cacheRead + cacheWrite)**
- 统计窗口顶部汇总的今日、本周、累计用量与「用量详情」中选中时间区间的按模型汇总均以同一口径计算

## HTTP 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/ds-cost/state` | 全部会话累计 + 价目表 + 峰谷状态 |
| GET | `/ds-cost/session?id=<sessionId>` | 单会话累计明细（含按模型分组） |
| GET | `/ds-cost/stream?id=<sessionId>` | SSE 实时推送 |
| GET | `/ds-cost/pricing` | 只读价目表（便于核对与调试） |
| GET | `/ds-cost/usage` | 用量统计：按日按模型数据（`days[]`）+ 今日/本周/本月/累计汇总 |
| POST | `/ds-cost/reset?id=<sessionId>` | 重新计算该会话价格（保留会话记录与 token 统计，不删除） |

> 注意：`live` 字段只在 `/ds-cost/session` 与 SSE 推送中返回，`/ds-cost/state` 不含。

## 目录结构

```
dsh-costbar/
├── src/
│   ├── index.js          # Host half：事件折叠 + 累计 + HTTP 接口
│   ├── pricing.js        # 价目表（PRICING）+ 模型匹配 + 计价纯函数
│   └── override.js       # 本地自定义价格覆盖表解析与合并（纯函数）
├── client/client.js      # Browser half：状态栏 pill + 明细面板 + 用量统计大窗口
├── docs/images/          # README 预览图（虚构合成数据渲染）
├── assets/               # 演示 GIF、图标与社交预览图
├── test/pricing.test.mjs # 计价自测（node 直接运行，无需 DSH）
├── cordis.patch.yml      # 向 profile 注入插件行
├── package.json
├── README.md
└── LICENSE
```

## 测试

```bash
node test/pricing.test.mjs
```

覆盖模型名归一化、峰谷计价、长度阶梯价、同会话切换模型分别计费、重试替换不漂移、多币种独立、本地自定义价格覆盖表、
按日统计（`byDay`）与用量汇总口径、重置不删数据语义、客户端样式与 JSX 结构护栏等。

当前共 **241 项**断言测试。

## 兼容性

兼容性由 `package.json` 的 `engines.dsh` 声明；DSH 会**优先**按它判定，命中后不再看 `peerDependencies`。

| DSH 内核 | 状态 |
|---|---|
| 0.4.0-rc.1 | ✅ 已验证（当前声明范围） |
| 0.3.0-rc.5 | 历史版本已验证（当前 0.4.x 版本不声明支持） |
| 0.2.2-rc.5 | 历史版本已验证（当前 0.4.x 版本不声明支持） |

## 已知限制

- 价目表为**内置常量**，官方调价后需手动更新（`src/pricing.js` 的 `PRICING`）
- 法定节假日表需按年维护
- 仅统计 `assistant/message` 与 `assistant/attempt` 的 usage，不含其他计费项
- 多模态音频输入价高于文本价，本插件按文本档计价
- 不在价目表及别名表中的模型会判为未计价而非估算

<details>
<summary>历史更新记录</summary>

### 0.4.x（2026-12）

- 0.4.2：新增本地自定义价格覆盖表（`cost-meter-pricing-override.json`，支持别名/自定义单价/折扣倍率，热重读免重启）、明细面板「一键复制账单」按钮、状态栏悬停提示当前峰谷时段；补齐完整英文 README；测试扩充至 241 项；定位融合为「零配置纯本地小电池账本 + 换模型/跨峰谷逐样本精算 + 可分享账单与用量年鉴」
- 0.4.1：包名与仓库更名为 `dsh-costbar`（原 `dsh-cost-meter`），避免与 npm 同名包冲突；内部行 id、`cost-meter.json` 数据文件与 `/ds-cost/*` 接口不变
- 适配 DSH 0.4.0-rc.1，`engines.dsh` 声明 `^0.4.0-rc.1`
- 官方 dock 新增 activity（order 0）、usage（order 1）两个 pill；本插件改为 order 2，保持在官方用量 pill 与上下文 meter 之间

### 0.3.x（2026-12）

- 适配 DSH 0.3 路由 `auth` 默认 `required` 的变化，`engines.dsh` 声明 `^0.3.0-rc.5`
- 新增「用量统计」独立大窗口（活动概览 + 用量详情），计费栏底部固定入口行
- 「重置本次会话」改为保留数据的重新计价
- 新增多款新模型官方刊例价：GLM-5.4、Kimi K3.2 Flash、MiniMax M4 系列、Gemini Helium / Decision 2、
  GPT-6.3 Astra、Claude Opus 5.6 / Sonnet 5.6、Qwen4-Max / Qwen4-35B-A3B、Step 5 正式版等；
  价目表扩充至 13 家厂商 108 个模型，Gemini 4 Carbon / Argon 按 2026-12-01 生效价更新

</details>

## 和同类插件怎么选（诚实建议）

- 想要**官方余额、各类 Coding Plan 套餐额度、全网价格一键同步、预算报警**等全家桶能力 → 社区里已有非常成熟的全能型计费插件可选。
- 想要**零配置、零运行依赖、纯本地隐私**，只看清楚「本次会话花了几块钱、每个模型各占多少、高峰空闲各多少」，顺便看一眼漂亮的年度用量图表，还能一键复制账单去报销/分享 → 选 **dsh-costbar**。

## 相关插件 / 搭配推荐

- [TUcookie/dsh-offpeak-saver](https://github.com/TUcookie/dsh-offpeak-saver)：DeepSeek Harness 错峰省钱调度器（把非紧急任务排到谷时执行）。它负责「什么时候跑更省」，dsh-costbar 负责精确核算「到底花了多少、省了多少」。

## 反馈

问题与建议请提交到 [GitHub Issues](https://github.com/LINK01LI/dsh-costbar/issues)。

## License

[MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)
