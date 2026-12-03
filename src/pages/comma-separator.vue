<template>
  <ToolWorkspace
    kind="comma"
    title="逗号分隔器"
    summary="把多行文本整理成逗号列表，或拆回每行一项。"
    group="文本与格式"
  >
    <section class="workbench" aria-label="文本转换">
      <div class="bench-heading">
        <h2 class="direction-title" aria-live="polite">
          {{ sourceLabel }} <span aria-hidden="true">→</span><span class="sr-only">转为</span>
          {{ resultLabel }}
        </h2>
      </div>
      <div class="editor-pair switch-grid converter">
        <div class="edit-pane">
          <div class="pane-top">
            <label for="separator-in">输入</label><span class="muted">{{ sourceLabel }}</span>
          </div>
          <textarea
            id="separator-in"
            v-model="inputText"
            class="textarea"
            spellcheck="false"
            :placeholder="
              reverse ? '苹果, 香蕉, 橙子' : '每行一个值，也可以粘贴 Excel 的一行或一列。'
            "
          ></textarea>
        </div>
        <button
          class="switch-btn direction-switch"
          @click="swapDirection"
          aria-label="换向，将当前结果作为输入"
          title="换向，将当前结果作为输入"
        >
          <span class="swap-icon" aria-hidden="true">⇄</span><span>换向</span>
        </button>
        <div class="edit-pane">
          <div class="pane-top">
            <label for="separator-out">输出</label>
            <div class="pane-actions">
              <span class="muted">{{ items.length }} 项</span
              ><button class="copy-btn" :disabled="!outputText" @click="copyResult">
                {{ copied ? "已复制" : "复制" }}
              </button>
            </div>
          </div>
          <textarea
            id="separator-out"
            :value="outputText"
            class="textarea textarea--output"
            readonly
            spellcheck="false"
            :placeholder="reverse ? '解析后的文本，每行一项' : '转换结果将显示在这里'"
          ></textarea>
        </div>
      </div>
      <fieldset class="format-box">
        <legend>输出格式</legend>
        <p v-if="reverse" class="reverse-format">多行文本 <span>每行一项</span></p>
        <div v-else class="format-grid">
          <label
            v-for="format in formats"
            :key="format.value"
            class="format-option"
            :class="{ selected: mode === format.value }"
          >
            <input type="radio" name="separator-format" v-model="mode" :value="format.value" />
            <span
              ><b>{{ format.label }}</b
              ><code>{{ format.sample }}</code></span
            >
          </label>
        </div>
      </fieldset>
    </section>

    <template #guide>
      <article class="tool-desc">
        <h2>关于逗号分隔器</h2>
        <p>
          将多行文本一键转换为逗号分隔格式。最典型的使用场景是拼写 SQL 的 IN
          查询：从系统里复制一列 ID 或名称，粘贴进来，一键转成
          <code>WHERE id IN ('a', 'b', 'c')</code>
          所需的格式，省去手动逐行添加引号和逗号的繁琐操作。
        </p>
        <h3>使用方法</h3>
        <ol>
          <li>在输入框中每行粘贴一个值（从 Excel、Notepad 或终端复制均可）</li>
          <li>
            在两个窗口下方选择输出格式，可生成逗号分隔文本、带引号的列表、数字列表或 SQL IN 条件。
          </li>
          <li>点击「复制」取用结果。要把列表拆回多行，点击两个窗口之间的「换向」，可继续使用当前结果，也可以粘贴新的列表。</li>
        </ol>
        <h3>适用场景</h3>
        <p>
          拼写 SQL IN 语句时批量处理 ID 或名称列表；将 Excel 某列数据转成
          Python/JavaScript
          数组字面量；整理接口请求参数时把多行条目格式化成单行传参；快速统计行数（结果栏实时显示项目数）。工具完全在浏览器端处理，不联网、无任何数据存储。
        </p>
      </article>
    </template>
    <template #related>
      <nav class="related-tools">
        <p class="related-title">相关工具</p>
        <div class="related-links">
          <NuxtLink to="/md-excel/" class="related-link"
            >Markdown ↔ Excel</NuxtLink
          >
          <NuxtLink to="/caculate/" class="related-link">简易算帐</NuxtLink>
          <NuxtLink to="/currency/" class="related-link">汇率计算器</NuxtLink>
        </div>
      </nav>
    </template>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from "vue";

const pageTitle = `换行转逗号 - 文本转逗号分隔/加单引号 SQL IN 拼接 - ${useSiteConfig().name}`;
useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,
  description:
    "把多行文本一键转成逗号分隔格式：换行转逗号、给每行加单引号/双引号、生成 SQL IN 查询列表、Excel 列转一行、转 Python/JS 数组。浏览器本地处理，不上传。",
  ogDescription:
    "把多行文本一键转成逗号分隔格式：换行转逗号、给每行加单引号/双引号、生成 SQL IN 查询列表、Excel 列转一行、转 Python/JS 数组。浏览器本地处理，不上传。",
  keywords: "换行转逗号,逗号分隔器,文本转逗号分隔,sql in 拼接,加单引号,多行转逗号,excel列转逗号",
});

const formats = [
  { value: "plain", label: "逗号分隔文本", sample: "a, b, c" },
  { value: "quoted", label: "单引号分隔", sample: "'a', 'b', 'c'" },
  { value: "list", label: "双引号列表", sample: '["a", "b", "c"]' },
  { value: "list-single", label: "单引号列表", sample: "['a', 'b', 'c']" },
  { value: "list-number", label: "数字列表", sample: "[1, 2, 3]" },
  { value: "sql-in", label: "SQL IN（单引号）", sample: "('a', 'b', 'c')" },
  { value: "sql-in-plain", label: "SQL IN（无引号）", sample: "(1, 2, 3)" },
] as const;
type Format = (typeof formats)[number]["value"];

const inputText = ref("");
const reverse = ref(false);
const mode = ref<Format>("plain");
const copied = ref(false);
const formatLabel = computed(() => formats.find((format) => format.value === mode.value)!.label);
const sourceLabel = computed(() => (reverse.value ? formatLabel.value : "多行文本"));
const resultLabel = computed(() => (reverse.value ? "多行文本" : formatLabel.value));

function parseFields(input: string): string[] {
  let text = input.trim();
  const list = text.startsWith("[") && text.endsWith("]");
  if (list) {
    try {
      const values: unknown = JSON.parse(text);
      if (Array.isArray(values) && values.every((value) => typeof value === "string"))
        return values;
    } catch {
      /* Single-quoted lists also use square brackets. */
    }
  }
  if (list || (text.startsWith("(") && text.endsWith(")"))) text = text.slice(1, -1);
  const separator = !list && text.includes("\t") ? "\t" : ",";
  const values: string[] = [];
  let field = "";
  let quote = "";
  let quoted = false;
  function finish() {
    const value = quoted ? field : field.trim();
    if (value || quoted) values.push(value);
    field = "";
    quoted = false;
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote && text[i + 1] === quote) {
        field += quote;
        i++;
      } else if (ch === quote) quote = "";
      else if (list && ch === "\\" && (text[i + 1] === quote || text[i + 1] === "\\"))
        field += text[++i];
      else field += ch;
    } else if (ch === separator || ch === "\n" || ch === "\r") finish();
    else if (!quoted && !field.trim() && (ch === "'" || ch === '"')) {
      field = "";
      quote = ch;
      quoted = true;
    } else if (!quoted || !/\s/.test(ch)) field += ch;
  }
  finish();
  return values;
}

function formatFields(values: string[], format: Format) {
  if (!values.length) return "";
  const bare = values.join(", ");
  const sqlQuoted = (value: string) => "'" + value.replace(/'/g, "''") + "'";
  switch (format) {
    case "plain":
      return values
        .map((value) =>
          /[,"\r\n]|^(?:'|\[|\()|(?:\]|\))$/.test(value)
            ? '"' + value.replace(/"/g, '""') + '"'
            : value
        )
        .join(", ");
    case "quoted":
      return values.map(sqlQuoted).join(", ");
    case "list":
      return "[" + values.map((value) => JSON.stringify(value)).join(", ") + "]";
    case "list-single":
      return (
        "[" +
        values
          .map((value) => "'" + value.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'")
          .join(", ") +
        "]"
      );
    case "list-number":
      return "[" + bare + "]";
    case "sql-in":
      return "(" + values.map(sqlQuoted).join(", ") + ")";
    case "sql-in-plain":
      return "(" + bare + ")";
  }
}

const items = computed(() =>
  reverse.value
    ? parseFields(inputText.value)
    : inputText.value
        .split(/[\r\n\t]+/)
        .map((line) => line.trim())
        .filter(Boolean)
);
const outputText = computed(() =>
  reverse.value ? items.value.join("\n") : formatFields(items.value, mode.value)
);

function swapDirection() {
  const nextInput = outputText.value;
  reverse.value = !reverse.value;
  inputText.value = nextInput;
  copied.value = false;
}

let copyTimer: ReturnType<typeof setTimeout>;
async function copyResult() {
  if (!outputText.value) return;
  try {
    await navigator.clipboard.writeText(outputText.value);
    copied.value = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copied.value = false;
    }, 1600);
  } catch {
    const field = document.querySelector<HTMLTextAreaElement>("#separator-out");
    field?.focus();
    field?.select();
  }
}
onBeforeUnmount(() => clearTimeout(copyTimer));
</script>

<style scoped>
.direction-title > span[aria-hidden] {
  margin: 0 6px;
  color: var(--muted);
  font-weight: 400;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.switch-btn.direction-switch {
  flex-direction: column;
  gap: 1px;
  height: auto;
  min-width: 52px;
  padding: 7px 10px;
}
.direction-switch > span:last-child {
  font-size: 12px;
}
.format-box {
  min-width: 0;
  border: 0;
  margin: 24px 0 0;
  padding: 0;
}
.format-box legend {
  font-size: 15px;
  font-weight: 650;
  padding: 0 0 10px;
}
.format-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}
.format-option {
  display: flex;
  align-items: start;
  gap: 7px;
  padding: 8px 10px;
  border: 1px solid var(--rule);
  border-radius: 5px;
  cursor: pointer;
}
.format-option.selected {
  border-color: var(--ink);
  background: #f9facb;
}
.format-option input {
  accent-color: var(--ink);
  margin-top: 3px;
}
.format-option b,
.format-option code {
  display: block;
}
.format-option b {
  font-size: 13px;
  font-weight: 600;
}
.format-option code,
.reverse-format span {
  color: var(--muted);
  font-size: 12px;
}
.reverse-format span {
  margin-left: 8px;
}
@media (min-width: 701px) {
  .switch-btn.direction-switch {
    transform: translateY(21px);
  }
}
@media (max-width: 700px) {
  .switch-btn.direction-switch {
    flex-direction: row;
    gap: 5px;
    width: 80px;
  }
  .format-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
