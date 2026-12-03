<template>
  <ToolWorkspace kind="budget">
    <section class="budget-layout" :aria-label="t('budget.title')">
      <aside class="budget-overview">
        <label for="budget-input">{{ t('budgetTotal') }}</label>
        <div class="budget-input" :class="{ 'unit-after': unitAfter }">
          <span>{{ symbol }}</span
          ><input
            id="budget-input"
            type="number"
            v-model.number="budget"
            :placeholder="t('budgetInput')"
            min="0"
            step="0.01"
          />
        </div>
        <dl class="totals">
          <div>
            <dt>{{ t('spent') }}</dt>
            <dd>{{ formatAmount(totalAmount) }}</dd>
          </div>
          <div v-if="typeof budget === 'number'">
            <dt>{{ t('remaining') }}</dt>
            <dd :class="{ negative: remainingAmount < 0 }">{{ formatAmount(remainingAmount) }}</dd>
          </div>
        </dl>
      </aside>
      <div class="workbench ledger">
        <div class="bench-heading">
          <h2>{{ t('expenses') }}</h2>
          <button class="primary-btn" @click="addItem">＋ {{ t('expenseAdd') }}</button>
        </div>
        <ul class="item-list">
          <li
            v-for="(item, i) in items"
            :key="item.id"
            class="item-row"
            :class="{ 'is-disabled': !item.enabled }"
          >
            <input
              class="item-check"
              type="checkbox"
              v-model="item.enabled"
              :aria-label="t('expenseInclude', { n: i + 1 })"
            />
            <input
              class="item-name"
              type="text"
              v-model="item.name"
              :disabled="!item.enabled"
              :placeholder="t('expenseHint')"
              :aria-label="t('expenseName', { n: i + 1 })"
            />
            <label class="item-money" :class="{ 'unit-after': unitAfter }">
              <span>{{ symbol }}</span>
              <input
                type="number"
                v-model.number="item.amount"
                :disabled="!item.enabled"
                step="0.01"
                min="0"
                placeholder="0.00"
                :aria-label="t('expenseAmount', { n: i + 1 })"
            /></label>
            <button
              class="item-remove"
              :aria-label="t('expenseRemove', { n: i + 1 })"
              @click="removeItem(item.id)"
            >
              ×
            </button>
          </li>
        </ul>
        <p v-if="!items.length" class="hint">{{ t('emptyBudget') }}</p>
      </div>
    </section>

    <template #guide>
      <article class="tool-desc">
        <h2>关于日常开支计算器</h2>
        <p>
          轻量级在线预算跟踪工具，帮助你随时记录和核算日常开销，无需下载任何
          App，打开即用。适合旅行费用核算、聚餐均摊、月末账单整理等一次性临时计算场景。
        </p>
        <h3>使用方法</h3>
        <ol>
          <li>
            输入你的<strong>总预算</strong>（例如出行费用上限或月度预算）
          </li>
          <li>点击「＋ 增加项目」逐条添加每笔支出，填写名称和金额</li>
          <li>
            通过复选框临时排除某项，预算栏实时显示合计与剩余预算；红色表示超支
          </li>
        </ol>
        <h3>适用场景</h3>
        <p>
          旅行前预估各项花费是否超出预算；聚餐时快速合计人均份额；月底对账时逐项核查账单；临时估算采购清单的总金额。工具完全运行在浏览器本地，数据不会上传，关闭页面后自动清空。
        </p>
      </article>
    </template>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";

import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { recognizeLanguage, type Language } from '../i18n/routes'
const { t, language } = useSiteLanguage()

interface Item {
  id: string;
  name: string;
  amount: number | null;
  enabled: boolean;
}

const defaultRegion: Record<Language, string> = {
  zh: 'CN', en: 'US', ja: 'JP', ko: 'KR', fr: 'FR', ru: 'RU', es: 'ES',
};
const regionalSymbol: Record<string, string> = {
  CN: '¥', JP: '￥', KR: '₩', RU: '₽', FR: '€', ES: '€', IE: '€', BE: '€',
  US: '$', GB: '£', CA: '$', AU: '$', NZ: '$', IN: '₹', PH: '₱',
  HK: '$', TW: '$', SG: '$', MX: '$', AR: '$', CL: '$', CO: '$',
  DO: '$', UY: '$', PE: 'S/', KZ: '₸',
};
const browserLanguages = ref<readonly string[]>([]);
const locale = computed(() => {
  const languageTag = browserLanguages.value.find(tag => recognizeLanguage(tag) === language.value.code);
  try {
    return new Intl.Locale((languageTag || language.value.tag).replace(/_/g, '-'));
  } catch {
    return new Intl.Locale(language.value.tag);
  }
});
const region = computed(() => {
  const preferred = locale.value.region;
  return preferred && regionalSymbol[preferred] ? preferred : defaultRegion[language.value.code];
});
const symbol = computed(() => {
  const { code } = language.value;
  if (code === 'en' || code === 'zh') return regionalSymbol[defaultRegion[code]];
  return regionalSymbol[region.value];
});
// Intl supplies grouping, signs, spacing and placement. The budget itself has no currency denomination.
const money = computed(() => new Intl.NumberFormat(locale.value, {
  style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  minimumFractionDigits: 2, maximumFractionDigits: 2,
}));
const unitAfter = computed(() => money.value.formatToParts(0)[0].type !== 'currency');
function formatAmount(amount: number) {
  return money.value.formatToParts(amount).map(part => part.type === 'currency' ? symbol.value : part.value).join('');
}
const budget = ref<number | null>(null);
const defaultAmounts = { lunch: 25, metro: 8, cinema: 50 };
const sampleAmountsByRegion: Record<string, typeof defaultAmounts> = {
  KR: { lunch: 10_000, metro: 1_500, cinema: 15_000 },
  RU: { lunch: 600, metro: 70, cinema: 500 },
  JP: { lunch: 1_000, metro: 200, cinema: 2_000 },
};
const sampleAmounts = computed(() => sampleAmountsByRegion[region.value] ?? defaultAmounts);
function sampleItems(amounts: typeof defaultAmounts): Item[] {
  const names = ['lunch', 'metro', 'cinema'] as const;
  return names.map(name => ({
    id: name, name: t(name), amount: amounts[name], enabled: name !== 'cinema',
  }));
}
const items = ref(sampleItems(sampleAmounts.value));
onMounted(() => {
  const initialAmounts = sampleAmounts.value;
  browserLanguages.value = navigator.languages?.length ? navigator.languages : [navigator.language];
  if (initialAmounts !== sampleAmounts.value) items.value = sampleItems(sampleAmounts.value);
});

const totalAmount = computed(() =>
  items.value
    .filter((i) => i.enabled)
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
);

const remainingAmount = computed(
  () => (Number(budget.value) || 0) - totalAmount.value
);

const addItem = () => {
  items.value.push({
    id: crypto.randomUUID(),
    name: "",
    amount: null,
    enabled: true,
  });
};

const removeItem = (id: string) => {
  items.value = items.value.filter((i) => i.id !== id);
};
</script>

<style scoped>
.budget-layout {
  display: grid;
  grid-template-columns: minmax(220px, 0.8fr) minmax(0, 1.7fr);
  gap: 16px;
  align-items: start;
}
.budget-overview {
  background: #e4f4d7;
  border: 1px solid #c2d6ad;
  padding: clamp(18px, 2.4vw, 30px);
  border-radius: 12px;
}
.budget-overview > label,
.totals dt {
  font-size: 14px;
  font-weight: 600;
}
.budget-input {
  display: flex;
  align-items: center;
  gap: 6px;
  border-bottom: 1px solid #83947b;
  padding: 10px 0;
  font-size: 24px;
}
.budget-input input {
  width: 100%;
  min-width: 0;
  border: 0;
  background: transparent;
  font-size: clamp(19px, 2vw, 27px);
}
.totals {
  display: grid;
  gap: 16px;
  margin-top: 22px;
}
.totals dd {
  font-size: clamp(23px, 3vw, 37px);
  letter-spacing: -0.05em;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.negative {
  color: #9b2328;
}
.item-list {
  list-style: none;
}
.item-row {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) minmax(6.5rem, 0.5fr) 32px;
  align-items: center;
  gap: 8px;
  border-top: 1px solid var(--rule);
  padding: 12px 0;
}
.item-check {
  width: 18px;
  height: 18px;
  accent-color: #1b1b1b;
}
.item-name,
.item-money {
  min-width: 0;
  padding: 8px 6px;
  border: 1px solid var(--rule);
  border-radius: 5px;
  background: #fff;
}
.unit-after > span {
  order: 1;
}
.item-money {
  display: flex;
  align-items: center;
  gap: 3px;
}
.item-money input {
  min-width: 0;
  width: 100%;
  border: none;
  font-variant-numeric: tabular-nums;
}
.item-row.is-disabled :is(.item-name, .item-money) {
  color: #686862;
  background: var(--soft);
}
.item-remove {
  border: 0;
  background: transparent;
  font-size: 22px;
  min-height: 36px;
}
.item-remove:hover {
  color: #a3272a;
}
@media (max-width: 760px) {
  .budget-layout {
    grid-template-columns: 1fr;
  }
  .totals {
    display: flex;
    flex-wrap: wrap;
  }
  .totals > div {
    flex: 1 1 auto;
    min-width: 0;
  }
}
@media (max-width: 420px) {
  .item-row {
    gap: 4px;
    grid-template-columns: 18px minmax(0, 1fr) 6.5rem 25px;
  }
}
</style>
