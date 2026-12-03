<template>
  <ToolWorkspace
    kind="markdown"
    title="Markdown ↔ Excel"
    summary="在 Markdown 表格与可粘贴到电子表格的文本之间转换。"
    group="文本与格式"
  >
    <section class="workbench" aria-label="表格转换">
      <div class="tabs" role="group" aria-label="转换方向">
        <button
          class="tab"
          :class="{ 'tab--active': tab === 'md2excel' }"
          :aria-pressed="tab === 'md2excel'"
          @click="tab = 'md2excel'"
        >
          Markdown → Excel
        </button>
        <button
          class="tab"
          :class="{ 'tab--active': tab === 'excel2md' }"
          :aria-pressed="tab === 'excel2md'"
          @click="tab = 'excel2md'"
        >
          Excel → Markdown
        </button>
      </div>
      <div v-if="tab === 'md2excel'" class="editor-pair">
        <div class="edit-pane">
          <label class="pane-top" for="md-in">Markdown 输入</label>
          <textarea
            id="md-in"
            v-model="mdInput"
            class="textarea"
            spellcheck="false"
            placeholder="| 姓名 | 城市 |&#10;| --- | --- |&#10;| 小林 | 杭州 |"
          ></textarea>
          <p v-if="md2excelError" class="msg--error" role="status">{{ md2excelError }}</p>
        </div>
        <div class="edit-pane">
          <div class="pane-top">
            <label for="tsv-out">Excel 输出</label
            ><button class="copy-btn" :disabled="!excelOutput" @click="copyExcel">
              {{ copiedExcel ? "已复制" : "复制" }}
            </button>
          </div>
          <textarea
            id="tsv-out"
            class="textarea textarea--output"
            :value="excelOutput"
            readonly
            placeholder="转换后的制表符文本"
          ></textarea>
          <p class="hint">复制后粘贴到 Excel 的起始单元格。</p>
        </div>
      </div>
      <div v-else class="editor-pair">
        <div class="edit-pane">
          <label class="pane-top" for="tsv-in">Excel 输入</label>
          <textarea
            id="tsv-in"
            v-model="excelInput"
            class="textarea"
            spellcheck="false"
            placeholder="从 Excel 复制单元格区域并粘贴"
          ></textarea>
          <p v-if="excel2mdError" class="msg--error" role="status">{{ excel2mdError }}</p>
        </div>
        <div class="edit-pane">
          <div class="pane-top">
            <label for="md-out">Markdown 输出</label
            ><button class="copy-btn" :disabled="!mdOutput" @click="copyMd">
              {{ copiedMd ? "已复制" : "复制" }}
            </button>
          </div>
          <textarea
            id="md-out"
            class="textarea textarea--output"
            :value="mdOutput"
            readonly
            placeholder="转换后的 Markdown 表格"
          ></textarea>
        </div>
      </div>
    </section>

    <template #guide>
      <article class="tool-desc">
        <h2>关于 Markdown 表格与 Excel 双向转换</h2>
        <p>在写 Markdown 文档和使用 Excel 处理数据之间反复切换时，手动重新排版表格既费时又容易出错。本工具提供双向一键转换：将 Markdown 表格转成可直接粘贴到 Excel 的制表符格式，或将 Excel 数据转成标准 Markdown 表格语法。</p>
        <h3>Markdown → Excel 使用方法</h3>
        <ol>
          <li>把 Markdown 表格（包含 <code>|</code> 分隔符的格式）粘贴到输入框</li>
          <li>点击「复制」，在 Excel 中选中目标单元格后 <code>Ctrl+V</code> 粘贴，列结构自动对齐</li>
        </ol>
        <h3>Excel → Markdown 使用方法</h3>
        <ol>
          <li>在 Excel 中选中表格区域，<code>Ctrl+C</code> 复制</li>
          <li>粘贴到输入框，工具自动生成列宽对齐的标准 Markdown 表格</li>
        </ol>
        <h3>Markdown 表格语法说明</h3>
        <p>标准 Markdown 表格由三部分组成：表头行（<code>| 列名 | 列名 |</code>）、分隔行（<code>| --- | --- |</code>）和数据行。生成的 Markdown 在 GitHub、Notion、Typora、Obsidian 等平台均可直接渲染为表格。</p>
      </article>
    </template>
    <template #related>
      <nav class="related-tools">
        <p class="related-title">相关工具</p>
        <div class="related-links">
          <NuxtLink to="/comma-separator/" class="related-link">逗号分隔器</NuxtLink>
          <NuxtLink to="/caculate/" class="related-link">简易算帐</NuxtLink>
          <NuxtLink to="/currency/" class="related-link">汇率计算器</NuxtLink>
        </div>
      </nav>
    </template>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';

const pageTitle = `Markdown 转 Excel - 表格双向转换/Excel 转 Markdown - ${useSiteConfig().name}`
useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,
  description: 'Markdown 表格与 Excel 数据一键互转，复制粘贴即用，列结构自动对齐。生成的表格可直接在 GitHub、Notion、Typora、Obsidian 渲染。',
  ogDescription: 'Markdown 表格与 Excel 数据一键互转，复制粘贴即用，列结构自动对齐。生成的表格可直接在 GitHub、Notion、Typora、Obsidian 渲染。',
  keywords: 'markdown转excel,excel转markdown,markdown表格转换,md表格,表格转markdown,markdown表格生成器',
})

const tab = ref<'md2excel' | 'excel2md'>('md2excel');

// ── Markdown → Excel (tab-separated) ─────────────────────────
const mdInput      = ref('');
const copiedExcel  = ref(false);
const md2excelError = ref('');

const excelOutput = computed(() => {
  md2excelError.value = '';
  const raw = mdInput.value.trim();
  if (!raw) return '';

  const rows = raw
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)
    .filter(l => !/^\|[\s|:-]+\|$/.test(l)); // skip separator rows

  if (!rows.length) return '';

  const parsed = rows.map(row =>
    row.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())
  );

  const colCount = parsed[0].length;
  if (parsed.some(r => r.length !== colCount)) {
    md2excelError.value = '表格列数不一致，请检查 Markdown 格式';
    return '';
  }

  return parsed.map(r => r.join('\t')).join('\n');
});

const copyExcel = async () => {
  if (!excelOutput.value) return;
  await navigator.clipboard.writeText(excelOutput.value);
  copiedExcel.value = true;
  setTimeout(() => { copiedExcel.value = false; }, 2000);
};

// ── Excel (tab-separated) → Markdown ─────────────────────────
const excelInput    = ref('');
const copiedMd      = ref(false);
const excel2mdError = ref('');

const mdOutput = computed(() => {
  excel2mdError.value = '';
  const raw = excelInput.value.trim();
  if (!raw) return '';

  const rows = raw
    .split('\n')
    .map(l => l.trimEnd())
    .filter(l => l.length > 0)
    .map(l => l.split('\t').map(c => c.trim()));

  if (!rows.length) return '';

  const colCount  = Math.max(...rows.map(r => r.length));
  const normalized = rows.map(r => { while (r.length < colCount) r.push(''); return r; });
  const widths     = Array.from({ length: colCount }, (_, ci) =>
    Math.max(3, ...normalized.map(r => r[ci].length))
  );

  const fmt = (cells: string[]) =>
    '| ' + cells.map((c, i) => c.padEnd(widths[i])).join(' | ') + ' |';
  const sep = '| ' + widths.map(w => '-'.repeat(w)).join(' | ') + ' |';

  const [header, ...data] = normalized;
  return [fmt(header), sep, ...data.map(fmt)].join('\n');
});

const copyMd = async () => {
  if (!mdOutput.value) return;
  await navigator.clipboard.writeText(mdOutput.value);
  copiedMd.value = true;
  setTimeout(() => { copiedMd.value = false; }, 2000);
};
</script>
