<template>
  <ToolWorkspace
    kind="budget"
    title="日常开支计算器"
    summary="逐项记录支出，查看合计和剩余预算。"
    group="计算与换算"
  >
    <section class="budget-layout" aria-label="预算与开支">
      <aside class="budget-overview">
        <label for="budget-input">总预算</label>
        <div class="budget-input">
          <span>¥</span
          ><input
            id="budget-input"
            type="number"
            v-model.number="budget"
            placeholder="输入预算"
            min="0"
            step="0.01"
          />
        </div>
        <dl class="totals">
          <div>
            <dt>支出合计</dt>
            <dd>¥ {{ totalAmount.toFixed(2) }}</dd>
          </div>
          <div v-if="typeof budget === 'number'">
            <dt>剩余预算</dt>
            <dd :class="{ negative: remainingAmount < 0 }">¥ {{ remainingAmount.toFixed(2) }}</dd>
          </div>
        </dl>
      </aside>
      <div class="workbench ledger">
        <div class="bench-heading">
          <h2>开支项目</h2>
          <button class="primary-btn" @click="addItem">＋ 增加项目</button>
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
              :aria-label="'计入第 ' + (i + 1) + ' 项开支'"
            />
            <input
              class="item-name"
              type="text"
              v-model="item.name"
              :disabled="!item.enabled"
              placeholder="费用说明"
              :aria-label="'第 ' + (i + 1) + ' 项名称'"
            />
            <label class="item-money"
              >¥
              <input
                type="number"
                v-model.number="item.amount"
                :disabled="!item.enabled"
                step="0.01"
                min="0"
                placeholder="0.00"
                :aria-label="'第 ' + (i + 1) + ' 项金额'"
            /></label>
            <button
              class="item-remove"
              :aria-label="'删除第 ' + (i + 1) + ' 项'"
              @click="removeItem(item.id)"
            >
              ×
            </button>
          </li>
        </ul>
        <p v-if="!items.length" class="hint">点击「增加项目」记录第一笔支出。</p>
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
    <template #related>
      <nav class="related-tools">
        <p class="related-title">相关工具</p>
        <div class="related-links">
          <NuxtLink to="/currency/" class="related-link">汇率计算器</NuxtLink>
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
import { ref, computed } from "vue";

const pageTitle = `开支预算计算器 - 在线简易记账/AA 分账实时算余额 - ${useSiteConfig().name}`
useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,
  description:
    "在线记账与预算核算工具，逐项记录支出、实时计算合计与剩余预算、超支提醒。适合旅行费用预估、聚餐 AA 均摊、月末对账，无需下载 App，数据本地不上传。",
  ogDescription:
    "在线记账与预算核算工具，逐项记录支出、实时计算合计与剩余预算、超支提醒。适合旅行费用预估、聚餐 AA 均摊、月末对账，无需下载 App，数据本地不上传。",
  keywords: "在线记账,开支计算器,预算计算,简易记账本,aa分账,余额计算,旅行费用核算",
});

interface Item {
  id: string;
  name: string;
  amount: number | null;
  enabled: boolean;
}

const budget = ref<number | null>(null);
const items = ref<Item[]>([
  { id: crypto.randomUUID(), name: "午餐", amount: 25, enabled: true },
  { id: crypto.randomUUID(), name: "地铁通勤", amount: 8, enabled: true },
  { id: crypto.randomUUID(), name: "电影票", amount: 50, enabled: false },
]);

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
  grid-template-columns: 20px minmax(0, 1fr) minmax(76px, 0.5fr) 32px;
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
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 420px) {
  .item-row {
    gap: 4px;
    grid-template-columns: 18px minmax(0, 1fr) 80px 25px;
  }
}
</style>
