<template>
  <ToolWorkspace
    kind="currency"
    title="汇率计算器"
    summary="按每日更新的汇率，换算 20 种常用货币。"
    group="计算与换算"
  >
    <section class="workbench" aria-label="汇率换算">
      <p v-if="loading" class="rate-status" role="status">正在获取最新汇率…</p>
      <p v-else-if="fetchErr" class="msg--error" role="alert">
        获取汇率失败，请检查网络连接后刷新页面。
      </p>
      <template v-else>
        <div class="editor-pair switch-grid money-pair">
          <div class="money-box">
            <label for="from-amount">原始金额</label>
            <select v-model="fromCode" aria-label="源货币">
              <option v-for="c in currencies" :key="c.code" :value="c.code">
                {{ c.code }} · {{ c.name }}
              </option>
            </select>
            <input
              id="from-amount"
              v-model.number="fromAmt"
              type="number"
              min="0"
              placeholder="0"
              @input="calcTo"
            />
          </div>
          <button class="switch-btn" aria-label="互换货币" title="互换货币" @click="swap">
            <span class="swap-icon" aria-hidden="true">⇄</span>
          </button>
          <div class="money-box money-result">
            <label for="to-amount">换算金额</label>
            <select v-model="toCode" aria-label="目标货币">
              <option v-for="c in currencies" :key="c.code" :value="c.code">
                {{ c.code }} · {{ c.name }}
              </option>
            </select>
            <input
              id="to-amount"
              v-model.number="toAmt"
              type="number"
              min="0"
              placeholder="0"
              @input="calcFrom"
            />
          </div>
        </div>
        <div class="rate-line">
          <strong>1 {{ fromCode }} = {{ crossRate }} {{ toCode }}</strong
          ><span v-if="rateDate">更新于 {{ rateDate }} · 仅供参考</span>
        </div>
        <div class="quick-targets">
          <span>快速切换目标</span>
          <button
            v-for="code in quickTargets"
            :key="code"
            class="chip"
            :class="{ 'chip--active': toCode === code }"
            :aria-pressed="toCode === code"
            @click="toCode = code"
          >
            {{ code }}
          </button>
        </div>
        <h2 class="section-title rates-heading">
          参考汇率 <small>1 {{ fromCode }} 可兑换</small>
        </h2>
        <div class="rate-grid">
          <button
            v-for="c in refCurrencies"
            :key="c.code"
            class="rate-tile"
            :aria-pressed="toCode === c.code"
            @click="toCode = c.code"
          >
            <span
              >{{ c.code }} <small>{{ c.name }}</small></span
            ><b>{{ getRefRate(c.code) }}</b>
          </button>
        </div>
      </template>
    </section>

    <template #guide>
      <article class="tool-desc">
        <h2>关于汇率计算器</h2>
        <p>
          基于开源汇率项目 fawazahmed0/currency-api 发布的每日汇率数据，通过
          jsDelivr CDN
          加速获取，支持人民币、美元、欧元、英镑、日元、港元、韩元、新加坡元、澳元、加拿大元、瑞士法郎等
          20 种主要货币之间的实时换算，数据每天更新。
        </p>
        <h3>使用方法</h3>
        <ol>
          <li>在「从」一栏选择源货币并输入金额，「到」一栏实时显示换算结果</li>
          <li>
            点击 ⇅ 按钮互换两种货币；底部参考汇率表列出 1
            单位源货币对各主要货币的换算值
          </li>
          <li>使用快速切换按钮（USD / EUR / JPY 等）快速切换目标货币</li>
        </ol>
        <h3>适用场景</h3>
        <p>
          海淘购物时核算商品实际人民币价格；出境旅游前换算需要携带的外币金额；跨境转账时估算到账金额；了解当日主要货币汇率行情。注意：本工具数据仅供参考，实际汇率以各银行或交易平台为准，购汇/售汇会有一定点差。
        </p>
      </article>
    </template>
    <template #related>
      <nav class="related-tools">
        <p class="related-title">相关工具</p>
        <div class="related-links">
          <NuxtLink to="/caculate/" class="related-link">简易算帐</NuxtLink>
          <NuxtLink to="/function-plot/" class="related-link"
            >函数绘图器</NuxtLink
          >
          <NuxtLink to="/comma-separator/" class="related-link"
            >逗号分隔器</NuxtLink
          >
        </div>
      </nav>
    </template>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";

const pageTitle = `汇率换算 - 实时汇率计算器/美元日元欧元兑人民币 - ${useSiteConfig().name}`
useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,
  description:
    "实时汇率在线换算，支持人民币、美元、欧元、英镑、日元、港元等 20+ 主要货币，数据每日更新。适合海淘比价、出境换汇、跨境转账估算，汇率仅供参考。",
  ogDescription:
    "实时汇率在线换算，支持人民币、美元、欧元、英镑、日元、港元等 20+ 主要货币，数据每日更新。适合海淘比价、出境换汇、跨境转账估算，汇率仅供参考。",
  keywords: "汇率换算,汇率计算器,实时汇率,货币换算,美元兑人民币,日元汇率,外汇换算",
});

const currencies = [
  { code: "CNY", name: "人民币" },
  { code: "USD", name: "美元" },
  { code: "EUR", name: "欧元" },
  { code: "GBP", name: "英镑" },
  { code: "JPY", name: "日元" },
  { code: "HKD", name: "港元" },
  { code: "KRW", name: "韩元" },
  { code: "SGD", name: "新加坡元" },
  { code: "AUD", name: "澳大利亚元" },
  { code: "CAD", name: "加拿大元" },
  { code: "CHF", name: "瑞士法郎" },
  { code: "THB", name: "泰铢" },
  { code: "MYR", name: "马来西亚林吉特" },
  { code: "INR", name: "印度卢比" },
  { code: "MXN", name: "墨西哥比索" },
  { code: "BRL", name: "巴西雷亚尔" },
  { code: "NZD", name: "新西兰元" },
  { code: "SEK", name: "瑞典克朗" },
  { code: "NOK", name: "挪威克朗" },
  { code: "ZAR", name: "南非兰特" },
];

const referenceCodes = ["USD", "CNY", "EUR", "GBP", "JPY", "HKD", "KRW", "SGD", "AUD", "CHF"];
const quickTargets = ["USD", "EUR", "GBP", "JPY", "HKD", "KRW", "SGD"];

// State
const loading = ref(true);
const fetchErr = ref(false);
const rateDate = ref("");
// Rates are stored relative to EUR (ECB base). EUR itself = 1.
const rates = ref<Record<string, number>>({});

const fromCode = ref("CNY");
const toCode = ref("USD");
const refCurrencies = computed(() =>
  currencies.filter(c => c.code !== fromCode.value && referenceCodes.includes(c.code))
);
const fromAmt = ref<number | null>(100);
const toAmt = ref<number | null>(null);

// Get EUR-based rate for a currency code
const getEurRate = (code: string) =>
  code === "EUR" ? 1 : rates.value[code] ?? 1;

// Cross rate: 1 fromCode = X toCode
const crossRate = computed(() => {
  const r = getEurRate(toCode.value) / getEurRate(fromCode.value);
  if (r === 0) return "—";
  if (r >= 1000) return r.toFixed(1);
  if (r >= 10) return r.toFixed(3);
  if (r >= 1) return r.toFixed(4);
  return r.toFixed(5);
});

const calcTo = () => {
  if (fromAmt.value == null) {
    toAmt.value = null;
    return;
  }
  const r = getEurRate(toCode.value) / getEurRate(fromCode.value);
  const result = fromAmt.value * r;
  toAmt.value = parseFloat(
    result.toFixed(result >= 100 ? 2 : result >= 1 ? 4 : 6)
  );
};

const calcFrom = () => {
  if (toAmt.value == null) {
    fromAmt.value = null;
    return;
  }
  const r = getEurRate(fromCode.value) / getEurRate(toCode.value);
  const result = toAmt.value * r;
  fromAmt.value = parseFloat(
    result.toFixed(result >= 100 ? 2 : result >= 1 ? 4 : 6)
  );
};

const swap = () => {
  [fromCode.value, toCode.value] = [toCode.value, fromCode.value];
  calcTo();
};

// Reference table rate: 1 fromCode = X c
const getRefRate = (code: string) => {
  const r = getEurRate(code) / getEurRate(fromCode.value);
  if (r >= 10000) return r.toFixed(0);
  if (r >= 100) return r.toFixed(2);
  if (r >= 1) return r.toFixed(4);
  return r.toFixed(5);
};

watch([fromCode, toCode], calcTo);

async function fetchRates() {
  // Primary: jsDelivr CDN  Fallback: Cloudflare Pages
  const urls = [
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json",
    "https://latest.currency-api.pages.dev/v1/currencies/eur.json",
  ];
  for (const url of urls) {
    try {
      const data = await fetch(url).then((r) => r.json());
      // Keys are lowercase, convert to uppercase to match existing logic
      const raw = data.eur as Record<string, number>;
      const converted: Record<string, number> = {};
      for (const [k, v] of Object.entries(raw)) converted[k.toUpperCase()] = v;
      rates.value = converted;
      rateDate.value = data.date as string;
      return true;
    } catch {
      /* try next */
    }
  }
  return false;
}

onMounted(async () => {
  const ok = await fetchRates();
  loading.value = false;
  if (!ok) {
    fetchErr.value = true;
    return;
  }
  calcTo();
});
</script>

<style scoped>
.rate-status {
  padding: 28px 0;
  color: var(--muted);
}
.money-box {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 14px 8px;
  min-width: 0;
  padding: clamp(14px, 2.5vw, 27px);
  border: 1px solid var(--rule);
  border-radius: 8px;
}
.money-box label {
  font-size: 14px;
  font-weight: 600;
}
.money-box input {
  grid-column: 1 / -1;
  min-width: 0;
  width: 100%;
  font-size: clamp(30px, 4.4vw, 54px);
  line-height: 1.2;
  font-weight: 550;
  letter-spacing: -0.045em;
  border: 0;
  background: transparent;
}
.money-result {
  background: #e7f6fc;
  border-color: #bdd8e5;
}
.rate-line,
.quick-targets {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 16px;
  margin-top: 16px;
  font-size: 14px;
}
.rate-line span,
.rates-heading small,
.quick-targets > span {
  color: var(--muted);
  font-size: 13px;
  font-weight: 400;
}
.quick-targets {
  gap: 6px;
  align-items: center;
}
.quick-targets > span {
  margin-right: 6px;
}
.section-title.rates-heading {
  border-top: 1px solid var(--rule);
  padding-top: 20px;
  margin-top: 22px;
}
.rates-heading small {
  margin-left: 8px;
}
.rate-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
  margin-top: 12px;
}
.rate-tile {
  display: flex;
  flex-direction: column;
  align-items: start;
  padding: 10px 12px;
  border: 1px solid var(--rule);
  border-radius: 5px;
  background: white;
  font-size: 14px;
}
.rate-tile b {
  font-variant-numeric: tabular-nums;
}
.rate-tile small {
  font-size: 12px;
  color: var(--muted);
}
.rate-tile:hover,
.rate-tile[aria-pressed="true"] {
  border-color: var(--ink);
  background: #f1f9fc;
}
@media (max-width: 700px) {
  .rate-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
