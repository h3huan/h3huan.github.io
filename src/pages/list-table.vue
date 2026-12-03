<template>
  <ToolWorkspace kind="table">
    <section class="workbench" :aria-label="t('table.title')">
      <div class="tabs" role="group" :aria-label="t('direction')">
        <button
          class="tab"
          :class="{ 'tab--active': tab === 'list2table' }"
          :aria-pressed="tab === 'list2table'"
          @click="tab = 'list2table'"
        >
          {{ t('listToTable') }}
        </button>
        <button
          class="tab"
          :class="{ 'tab--active': tab === 'table2list' }"
          :aria-pressed="tab === 'table2list'"
          @click="tab = 'table2list'"
        >
          {{ t('tableToList') }}
        </button>
      </div>
      <div v-if="tab === 'list2table'" class="editor-pair">
        <div class="edit-pane">
          <div class="pane-top">
            <label for="list-in">{{ t('listIn') }}</label
            ><select v-model="listInputFormat" :aria-label="t('listInFormat')">
              <option value="json">JSON</option>
              <option value="python">Python</option>
            </select>
          </div>
          <textarea
            id="list-in"
            v-model="listInput"
            class="textarea"
            spellcheck="false"
            :placeholder="listInputFormat === 'json' ? placeholderJson : placeholderPython"
          ></textarea>
        </div>
        <div class="edit-pane">
          <div class="pane-top">
            <label for="table-out">{{ t('tableOut') }}</label>
            <div class="pane-actions">
              <select v-model="listOutputTableFormat" :aria-label="t('tableOutFormat')">
                <option value="markdown">Markdown</option>
                <option value="tsv">Excel (TSV)</option></select
              ><button class="copy-btn" :disabled="!tableTextOutput" @click="copyTable">
                {{ copiedTable ? t('copied') : t('copy') }}
              </button>
            </div>
          </div>
          <textarea
            id="table-out"
            :value="tableTextOutput"
            class="textarea textarea--output"
            readonly
            :placeholder="t('tableResult')"
          ></textarea>
        </div>
      </div>
      <div v-else class="editor-pair">
        <div class="edit-pane">
          <div class="pane-top">
            <label for="table-in">{{ t('tableIn') }}</label
            ><select v-model="tableInputFormat" :aria-label="t('tableInFormat')">
              <option value="markdown">Markdown</option>
              <option value="tsv">Excel (TSV)</option>
            </select>
          </div>
          <textarea
            id="table-in"
            v-model="tableInput"
            class="textarea"
            spellcheck="false"
            :placeholder="tableInputFormat === 'tsv' ? placeholderTsv : placeholderMd"
          ></textarea>
        </div>
        <div class="edit-pane">
          <div class="pane-top">
            <label for="list-out">{{ tableRows.length === 1 ? t('flatList') : t('listOut') }}</label>
            <div class="pane-actions">
              <select v-model="listOutputFormat" :aria-label="t('listOutFormat')">
                <option value="json">JSON</option>
                <option value="python">Python</option></select
              ><button class="copy-btn" :disabled="!listTextOutput" @click="copyList">
                {{ copiedList ? t('copied') : t('copy') }}
              </button>
            </div>
          </div>
          <textarea
            id="list-out"
            :value="listTextOutput"
            class="textarea textarea--output"
            readonly
            :placeholder="t('listResult')"
          ></textarea>
        </div>
      </div>
      <p
        v-if="tab === 'list2table' ? listParseError : tableParseError"
        class="msg--error"
        role="status"
      >
        {{ tab === "list2table" ? listParseError : tableParseError }}
      </p>
      <div v-if="previewRows.length" class="table-preview">
        <table>
          <caption>
            {{ t('tablePreview') }}
          </caption>
          <thead>
            <tr>
              <th v-for="(cell, i) in previewRows[0]" :key="i" scope="col">{{ cell }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, ri) in previewRows.slice(1)" :key="ri">
              <td v-for="(cell, ci) in row" :key="ci">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <template #guide>
      <article class="tool-desc">
        <h2>关于列表与表格双向转换</h2>
        <p>支持 JSON / Python 列表格式与 Markdown 表格、Excel（TSV）之间的任意组合转换，输入后即时渲染为可视化表格预览。</p>
        <h3>列表 → 表格</h3>
        <ol>
          <li>输入 JSON 或 Python 格式的二维数组，第一行视为表头</li>
          <li>选择输出格式：Markdown 可直接用于文档；Excel (TSV) 可粘贴到 Excel</li>
          <li>一维数组将生成只含表头的单行表格</li>
        </ol>
        <h3>表格 → 列表</h3>
        <ol>
          <li>Markdown：粘贴含 <code>|</code> 的表格文本</li>
          <li>Excel (TSV)：在 Excel 选中区域 <code>Ctrl+C</code>，粘贴到输入框</li>
          <li>选择输出格式（JSON / Python），若去除分隔行后只剩一行则输出一维列表</li>
        </ol>
      </article>
    </template>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';

import { useSiteLanguage } from '../i18n/useSiteLanguage'
const { t } = useSiteLanguage()

const tab = ref<'list2table' | 'table2list'>('list2table');

// ── placeholders ───────────────────────────────────────────
const sampleRows = computed(() => [[t('sampleName'), t('sampleCity')], ['Alex', 'Tokyo'], ['Sam', 'Paris']]);
const placeholderJson = computed(() => JSON.stringify(sampleRows.value));
const placeholderPython = computed(() => '[' + sampleRows.value.map(row => '[' + row.map(toPyStr).join(', ') + ']').join(', ') + ']');
const placeholderMd = computed(() => toMarkdown(sampleRows.value));
const placeholderTsv = computed(() => t('copyExcelCells'));

// ── format refs ────────────────────────────────────────────
const listInputFormat     = ref<'json' | 'python'>('json');
const listOutputTableFormat = ref<'markdown' | 'tsv'>('markdown');
const tableInputFormat    = ref<'markdown' | 'tsv'>('markdown');
const listOutputFormat    = ref<'json' | 'python'>('json');

// ── copy state ─────────────────────────────────────────────
const copiedTable = ref(false);
const copiedList  = ref(false);

// ── helpers ────────────────────────────────────────────────

function pythonToJson(raw: string): unknown {
  let s = raw.replace(/\\'/g, '\x00AP\x00');
  s = s.replace(/'([^']*)'/g, (_, inner) => '"' + inner.replace(/"/g, '\\"') + '"');
  s = s.replace(/\x00AP\x00/g, "'");
  s = s.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null');
  return JSON.parse(s);
}

function toPyStr(s: string): string {
  return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function toMarkdown(rows: string[][]): string {
  const cols = rows[0].length;
  const widths = Array.from({ length: cols }, (_, ci) =>
    Math.max(3, ...rows.map(r => (r[ci] ?? '').length))
  );
  const fmt = (cells: string[]) =>
    '| ' + cells.map((c, i) => (c ?? '').padEnd(widths[i])).join(' | ') + ' |';
  const sep = '| ' + widths.map(w => '-'.repeat(w)).join(' | ') + ' |';
  const [header, ...data] = rows;
  return [fmt(header), sep, ...data.map(fmt)].join('\n');
}

function toTsv(rows: string[][]): string {
  return rows.map(r => r.join('\t')).join('\n');
}

function serializeList(rows: string[][]): string {
  const data: string[] | string[][] = rows.length === 1 ? rows[0] : rows;
  if (listOutputFormat.value === 'python') {
    if (!Array.isArray(data[0])) {
      return '[' + (data as string[]).map(toPyStr).join(', ') + ']';
    }
    const inner = (data as string[][]).map(row => '[' + row.map(toPyStr).join(', ') + ']');
    return '[\n  ' + inner.join(',\n  ') + '\n]';
  }
  return JSON.stringify(data, null, 2);
}

// ── 列表 → 表格 ────────────────────────────────────────────

const listInput      = ref('');
const listParseError = ref('');

const listRows = computed((): string[][] => {
  listParseError.value = '';
  const raw = listInput.value.trim();
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = listInputFormat.value === 'python' ? pythonToJson(raw) : JSON.parse(raw);
  } catch {
    listParseError.value = t('parseListError', { format: listInputFormat.value === 'python' ? 'Python' : 'JSON' });
    return [];
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    listParseError.value = t('emptyArray');
    return [];
  }

  // 一维 → 单行
  if (!Array.isArray((parsed as unknown[])[0])) {
    return [(parsed as unknown[]).map(v => String(v ?? ''))];
  }

  const rows = (parsed as unknown[][]).map(r => r.map(v => String(v ?? '')));
  const colCount = rows[0].length;
  if (rows.some(r => r.length !== colCount)) {
    listParseError.value = t('unevenRows');
    return [];
  }
  return rows;
});

const tableTextOutput = computed((): string => {
  const rows = listRows.value;
  if (!rows.length) return '';
  return listOutputTableFormat.value === 'tsv' ? toTsv(rows) : toMarkdown(rows);
});

const copyTable = async () => {
  if (!tableTextOutput.value) return;
  await navigator.clipboard.writeText(tableTextOutput.value);
  copiedTable.value = true;
  setTimeout(() => { copiedTable.value = false; }, 2000);
};

// ── 表格 → 列表 ────────────────────────────────────────────

const tableInput      = ref('');
const tableParseError = ref('');

const tableRows = computed((): string[][] => {
  tableParseError.value = '';
  const raw = tableInput.value.trim();
  if (!raw) return [];

  if (tableInputFormat.value === 'tsv') {
    const rows = raw
      .split('\n')
      .map(l => l.trimEnd())
      .filter(l => l.length > 0)
      .map(l => l.split('\t').map(c => c.trim()));
    if (!rows.length) return [];
    const colCount = Math.max(...rows.map(r => r.length));
    return rows.map(r => { while (r.length < colCount) r.push(''); return r; });
  }

  // Markdown
  const rows = raw
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)
    .filter(l => !/^\|[\s|:-]+\|$/.test(l))
    .map(l => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim()));

  if (!rows.length) return [];
  const colCount = rows[0].length;
  if (rows.some(r => r.length !== colCount)) {
    tableParseError.value = t('mdError');
    return [];
  }
  return rows;
});

const previewRows = computed(() => tab.value === 'list2table' ? listRows.value : tableRows.value);

const listTextOutput = computed((): string => {
  const rows = tableRows.value;
  if (!rows.length) return '';
  return serializeList(rows);
});

const copyList = async () => {
  if (!listTextOutput.value) return;
  await navigator.clipboard.writeText(listTextOutput.value);
  copiedList.value = true;
  setTimeout(() => { copiedList.value = false; }, 2000);
};
</script>

<style scoped>
.table-preview {
  max-width: 100%;
  margin-top: 20px;
  overflow-x: auto;
}
.table-preview table {
  border-collapse: collapse;
  min-width: 50%;
  text-align: left;
  font-size: 14px;
}
.table-preview caption {
  text-align: left;
  padding: 0 0 7px;
  font-weight: 650;
}
.table-preview :is(th, td) {
  border: 1px solid var(--rule);
  padding: 7px 12px;
}
.table-preview th {
  background: #ffeddf;
}
</style>
