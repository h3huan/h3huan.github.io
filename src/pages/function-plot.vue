<template>
  <ToolWorkspace
    kind="plot"
    title="函数绘图器"
    summary="在同一坐标系比较最多四条曲线，拖动平移，滚轮或双指缩放。"
    group="计算与换算"
  >
    <div class="plot-layout">
      <section class="graph-board" aria-label="函数图像">
        <div class="plot-toolbar">
          <h2>图像</h2>
          <div class="view-row">
            <button aria-label="缩小" @click="zoomOut">−</button><output>{{ scalePct }}%</output
            ><button aria-label="放大" @click="zoomIn">＋</button>
            <button class="reset-btn" @click="resetView">重置视图</button>
          </div>
        </div>
        <div class="canvas-wrap" ref="canvasWrap">
          <canvas
            ref="canvas"
            class="plot-canvas"
            aria-label="所列函数在笛卡尔坐标系中的图像"
            @wheel.prevent="onWheel"
            @mousedown="onMouseDown"
            @mousemove="onMouseMove"
            @mouseup="onMouseUp"
            @mouseleave="onMouseLeave"
            @touchstart.prevent="onTouchStart"
            @touchmove.prevent="onTouchMove"
            @touchend="onTouchEnd"
            @touchcancel="onTouchEnd"
          ></canvas>
          <div v-if="hoverXY" class="coords-pill">x {{ hoverXY.x }} · y {{ hoverXY.y }}</div>
        </div>
        <div class="curve-key" aria-label="图例">
          <button
            v-for="fn in fns"
            :key="fn.id"
            :aria-pressed="fn.id === activeId"
            :aria-label="'选中曲线 ' + fn.id"
            @click="activeId = fn.id"
          >
            <i :style="{ background: fn.color }"></i
            ><span>{{ fn.id }}(x) = {{ fn.expr || "…" }}</span>
          </button>
        </div>
      </section>
      <section
        class="workbench curve-editor"
        :style="{ '--curve': activeCurve.color }"
        aria-label="曲线编辑器"
      >
        <div class="bench-heading">
          <h2>曲线</h2>
          <button class="primary-btn" :disabled="fns.length >= curveStyles.length" @click="addFn">
            ＋ 添加曲线
          </button>
        </div>
        <div class="fn-list">
          <div
            v-for="fn in fns"
            :key="fn.id"
            class="fn-row"
            :class="{ active: fn.id === activeId }"
            :style="{ '--curve': fn.color }"
            @click="activeId = fn.id"
          >
            <label :for="'curve-' + fn.id">{{ fn.id }}(x)</label><span aria-hidden="true">=</span>
            <input
              :id="'curve-' + fn.id"
              v-model="fn.expr"
              class="fn-input"
              :aria-label="'曲线 ' + fn.id + ' 的表达式'"
              :aria-invalid="!!fn.expr.trim() && !compile(fn.expr)"
              type="text"
              placeholder="输入表达式"
              spellcheck="false"
              autocomplete="off"
              @focus="activeId = fn.id"
            />
            <button
              v-if="fns.length > 1"
              class="fn-del"
              :aria-label="'删除曲线 ' + fn.id"
              @click.stop="removeFn(fn.id)"
            >
              ×
            </button>
            <small v-if="fn.expr.trim() && !compile(fn.expr)" class="expr-error"
              >表达式有误，请检查函数名和运算符。</small
            >
          </div>
        </div>
        <p v-if="overlappingLabels.length" class="overlap-note" role="status">
          {{ activeId }}(x) 与 {{ overlappingLabels.join("、") }} 重合，图中交替显示曲线颜色。
        </p>
        <div class="example-heading">
          <h3>示例</h3>
          <span>应用到 {{ activeId }}(x)</span>
        </div>
        <div class="ex-grid">
          <button
            v-for="ex in examples"
            :key="ex.expr"
            class="ex-btn"
            :aria-pressed="activeCurve.expr === ex.expr"
            @click="loadExample(ex.expr)"
          >
            {{ ex.label }}
          </button>
        </div>
        <details class="syntax-help">
          <summary>表达式写法</summary>
          <p>
            用 <code>*</code> 表示乘法，<code>^</code> 表示乘方，例如
            <code>2*x+1</code>、<code>x^2</code>。支持三角函数、对数、绝对值和常数
            <code>pi</code>、<code>e</code>。
          </p>
        </details>
      </section>
    </div>

    <template #guide>
      <article class="tool-desc">
        <h2>关于函数绘图器</h2>
        <p>
          在线数学函数可视化工具，在笛卡尔坐标系中实时绘制函数图像。支持最多同时绘制
          4
          条曲线，坐标系可自由缩放和平移，适合验证数学计算结果、辅助教学演示或探索函数行为规律。
        </p>
        <h3>支持的函数与符号</h3>
        <p>
          三角函数：<code>sin(x)</code>、<code>cos(x)</code>、<code>tan(x)</code>；反三角：<code>asin</code>、<code>acos</code>、<code>atan</code>；指数与对数：<code>exp(x)</code>（即
          eˣ）、<code>log(x)</code>（自然对数）；其他：<code>sqrt(x)</code>（平方根）、<code>abs(x)</code>（绝对值）、<code>ceil</code>、<code>floor</code>；常数：<code>pi</code>（π）、<code>e</code>；乘方用
          <code>^</code>，乘法用 <code>*</code>。
        </p>
        <h3>操作说明</h3>
        <ol>
          <li>
            在函数输入框中输入表达式，如 <code>sin(x)</code> 或
            <code>x^2 - 2*x + 1</code>，图像实时更新
          </li>
          <li>
            鼠标滚轮缩放坐标系；按住鼠标拖拽平移视图；点击「重置」还原初始视角
          </li>
          <li>
            添加曲线后可直接绘图。点击曲线名称或输入框选中它，再点示例只会修改该曲线
          </li>
          <li>
            移动鼠标到画布上可实时读取当前坐标值；触屏设备支持双指捏合缩放
          </li>
        </ol>
      </article>
    </template>
    <template #related>
      <nav class="related-tools">
        <p class="related-title">相关工具</p>
        <div class="related-links">
          <NuxtLink to="/caculate/" class="related-link">简易算帐</NuxtLink>
          <NuxtLink to="/currency/" class="related-link">汇率计算器</NuxtLink>
          <NuxtLink to="/comma-separator/" class="related-link"
            >逗号分隔器</NuxtLink
          >
        </div>
      </nav>
    </template>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch, onMounted, onBeforeUnmount } from "vue";

const pageTitle = `在线函数绘图 - 函数图像生成器/画 sin cos 二次函数图 - ${useSiteConfig().name}`
useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,
  description:
    "在线绘制数学函数图像，笛卡尔坐标系实时作图，支持三角函数、对数、平方根、绝对值等，可同时绘制多条曲线并缩放平移。适合验算、教学演示与函数探究。",
  ogDescription:
    "在线绘制数学函数图像，笛卡尔坐标系实时作图，支持三角函数、对数、平方根、绝对值等，可同时绘制多条曲线并缩放平移。适合验算、教学演示与函数探究。",
  keywords:
    "在线函数绘图,函数图像,函数绘图器,画函数图,数学作图,函数图像生成器,三角函数图像",
});

const BASE_SCALE = 60;
const curveStyles = [
  { id: "f", color: "#6741ca", expr: "sin(x)" },
  { id: "g", color: "#c34a23", expr: "cos(x)" },
  { id: "h", color: "#08786d", expr: "x^2" },
  { id: "k", color: "#2462ac", expr: "x" },
];

const examples = [
  { label: "sin(x)", expr: "sin(x)" },
  { label: "cos(x)", expr: "cos(x)" },
  { label: "tan(x)", expr: "tan(x)" },
  { label: "x²", expr: "x^2" },
  { label: "x³", expr: "x^3" },
  { label: "√x", expr: "sqrt(x)" },
  { label: "1/x", expr: "1/x" },
  { label: "|x|", expr: "abs(x)" },
  { label: "eˣ", expr: "exp(x)" },
  { label: "ln(x)", expr: "log(x)" },
];

// ── Refs ─────────────────────────────────────────────────────
const canvas = ref<HTMLCanvasElement | null>(null);
const canvasWrap = ref<HTMLElement | null>(null);

const fns = ref([{ ...curveStyles[0] }]);
const activeId = ref(curveStyles[0].id);
const activeCurve = computed(() => fns.value.find(fn => fn.id === activeId.value) ?? fns.value[0]);
const expressionKey = (expr: string) => expr.replace(/\s+/g, "").toLowerCase();
const curveGroups = computed(() => {
  const groups = new Map<string, string[]>();
  for (const fn of fns.value) {
    if (!compile(fn.expr)) continue;
    const key = expressionKey(fn.expr);
    const group = groups.get(key);
    if (group) group.push(fn.id);
    else groups.set(key, [fn.id]);
  }
  return groups;
});
const overlappingLabels = computed(() => {
  const group = curveGroups.value.get(expressionKey(activeCurve.value.expr)) ?? [];
  return group.filter(id => id !== activeId.value).map(id => id + "(x)");
});
const viewX = ref(0);
const viewY = ref(0);
const scale = ref(BASE_SCALE);
const hoverXY = ref<{ x: string; y: string } | null>(null);

const scalePct = computed(() => Math.round((scale.value / BASE_SCALE) * 100));

// ── Expression parser (no eval / new Function) ───────────────

type Tok =
  | { t: "n"; v: number }
  | { t: "id"; v: string }
  | { t: "op"; v: string }
  | { t: "lp" } // (
  | { t: "rp" } // )
  | { t: "cm" }; // ,

type ASTNode =
  | { k: "n"; v: number }
  | { k: "x" }
  | { k: "u"; a: ASTNode } // unary minus
  | { k: "b"; op: string; l: ASTNode; r: ASTNode }
  | { k: "f"; fn: (...a: number[]) => number; args: ASTNode[] };

const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };
const FUNS: Record<string, (...a: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sign: Math.sign,
  log: Math.log,
  ln: Math.log,
  log2: Math.log2,
  log10: Math.log10,
  exp: Math.exp,
  ceil: Math.ceil,
  floor: Math.floor,
  round: Math.round,
  pow: Math.pow,
  hypot: Math.hypot,
  min: Math.min,
  max: Math.max,
};

function lex(s: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c <= " ") {
      i++;
      continue;
    }
    if ((c >= "0" && c <= "9") || c === ".") {
      let num = "";
      while (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === "."))
        num += s[i++];
      if (i < s.length && (s[i] === "e" || s[i] === "E")) {
        const save = i;
        num += s[i++];
        if (i < s.length && (s[i] === "+" || s[i] === "-")) num += s[i++];
        if (i < s.length && s[i] >= "0" && s[i] <= "9") {
          while (i < s.length && s[i] >= "0" && s[i] <= "9") num += s[i++];
        } else {
          i = save + 1;
          num = num.slice(0, -1);
        } // not sci notation, backtrack
      }
      out.push({ t: "n", v: parseFloat(num) });
    } else if ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_") {
      let id = "";
      while (
        i < s.length &&
        ((s[i] >= "a" && s[i] <= "z") ||
          (s[i] >= "A" && s[i] <= "Z") ||
          (s[i] >= "0" && s[i] <= "9") ||
          s[i] === "_")
      )
        id += s[i++];
      out.push({ t: "id", v: id });
    } else if ("+-*/^%".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
    } else if (c === "(") {
      out.push({ t: "lp" });
      i++;
    } else if (c === ")") {
      out.push({ t: "rp" });
      i++;
    } else if (c === ",") {
      out.push({ t: "cm" });
      i++;
    } else i++;
  }
  return out;
}

function buildAST(src: string): ASTNode | null {
  if (!src.trim()) return null;
  const toks = lex(src.trim());
  let pos = 0;
  const peek = () => toks[pos];
  const next = () => toks[pos++];

  // addSub → mulDiv ((+|-) mulDiv)*
  function addSub(): ASTNode | null {
    let left = mulDiv();
    if (!left) return null;
    while (true) {
      const t = peek();
      if (t?.t !== "op" || (t.v !== "+" && t.v !== "-")) break;
      next();
      const right = mulDiv();
      if (!right) return null;
      left = { k: "b", op: t.v, l: left, r: right };
    }
    return left;
  }

  // mulDiv → unary ((*|/ unary) | (implicit) power)*
  function mulDiv(): ASTNode | null {
    let left = unary();
    if (!left) return null;
    while (true) {
      const t = peek();
      if (t?.t === "op" && (t.v === "*" || t.v === "/" || t.v === "%")) {
        next();
        const right = unary();
        if (!right) return null;
        left = { k: "b", op: t.v, l: left, r: right };
      } else if (t && (t.t === "n" || t.t === "id" || t.t === "lp")) {
        // implicit multiplication: 2x, 2(x+1), pi x  (NOT triggered by - or +)
        const right = power();
        if (!right) return null;
        left = { k: "b", op: "*", l: left, r: right };
      } else break;
    }
    return left;
  }

  // unary → (-|+) unary | power
  function unary(): ASTNode | null {
    const t = peek();
    if (t?.t === "op" && t.v === "-") {
      next();
      const a = unary();
      if (!a) return null;
      if (a.k === "n") return { k: "n", v: -a.v };
      return { k: "u", a };
    }
    if (t?.t === "op" && t.v === "+") {
      next();
      return unary();
    }
    return power();
  }

  // power → primary (^ unary)?   right-associative
  function power(): ASTNode | null {
    const base = primary();
    if (!base) return null;
    const pt = peek();
    if (pt?.t === "op" && pt.v === "^") {
      next();
      const exp = unary();
      if (!exp) return null;
      return { k: "b", op: "^", l: base, r: exp };
    }
    return base;
  }

  // primary → num | '(' expr ')' | id '(' args ')' | id (var/const)
  function primary(): ASTNode | null {
    const t = peek();
    if (!t) return null;

    if (t.t === "n") {
      next();
      return { k: "n", v: t.v };
    }

    if (t.t === "lp") {
      next();
      const inner = addSub();
      if (peek()?.t === "rp") next();
      return inner;
    }

    if (t.t === "id") {
      next();
      const name = t.v;
      const lname = name.toLowerCase();

      // function call: name(arg, arg, ...)
      if (peek()?.t === "lp") {
        next();
        const args: ASTNode[] = [];
        if (peek()?.t !== "rp") {
          const a = addSub();
          if (a) args.push(a);
          while (peek()?.t === "cm") {
            next();
            const a2 = addSub();
            if (a2) args.push(a2);
          }
        }
        if (peek()?.t === "rp") next();
        const fn = FUNS[name] ?? FUNS[lname];
        if (!fn) return null;
        return { k: "f", fn, args };
      }

      // variable x
      if (lname === "x") return { k: "x" };

      // named constant
      const cv = CONSTS[lname];
      if (cv !== undefined) return { k: "n", v: cv };

      return null;
    }

    return null;
  }

  try {
    const ast = addSub();
    // must consume all tokens for a valid expression
    return ast && pos >= toks.length ? ast : null;
  } catch {
    return null;
  }
}

function evalAST(node: ASTNode, x: number): number {
  switch (node.k) {
    case "n":
      return node.v;
    case "x":
      return x;
    case "u":
      return -evalAST(node.a, x);
    case "b": {
      const l = evalAST(node.l, x);
      const r = evalAST(node.r, x);
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return l / r;
        case "^":
          return Math.pow(l, r);
        case "%":
          return l % r;
      }
      break;
    }
    case "f":
      return node.fn(...node.args.map((a) => evalAST(a, x)));
  }
  return NaN;
}

// Compile cache: expression string → evaluator function (or null if invalid)
const cache = new Map<string, ((x: number) => number) | null>();

function compile(expr: string): ((x: number) => number) | null {
  if (cache.has(expr)) return cache.get(expr)!;
  const ast = buildAST(expr);
  const fn = ast
    ? (x: number) => {
        try {
          return evalAST(ast, x);
        } catch {
          return NaN;
        }
      }
    : null;
  cache.set(expr, fn);
  return fn;
}

// ── Grid helpers ─────────────────────────────────────────────
const niceNum = (n: number): number => {
  if (n <= 0) return 1;
  const e = Math.floor(Math.log10(n));
  const m = n / 10 ** e;
  const nice = m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10;
  return nice * 10 ** e;
};

const fmtLabel = (n: number): string => {
  if (n === 0) return "0";
  const a = Math.abs(n);
  if (a >= 1e5 || (a < 1e-3 && a > 0)) return n.toExponential(0);
  return (+(+n.toPrecision(4))).toString();
};

// ── Draw ─────────────────────────────────────────────────────
const draw = () => {
  const c = canvas.value;
  if (!c) return;
  const ctx = c.getContext("2d")!;
  const dpr = window.devicePixelRatio || 1;
  const W = c.width / dpr;
  const H = c.height / dpr;
  const s = scale.value;
  const ox = W / 2;
  const oy = H / 2;

  const toX = (x: number) => (x - viewX.value) * s + ox;
  const toY = (y: number) => -(y - viewY.value) * s + oy;

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Grid
  const gridW = niceNum(80 / s);
  const xMin = -ox / s + viewX.value;
  const xMax = (W - ox) / s + viewX.value;
  const yMin = -(H - oy) / s + viewY.value;
  const yMax = oy / s + viewY.value;

  ctx.strokeStyle = "#e5e5df";
  ctx.lineWidth = 1;

  const x0 = Math.ceil(xMin / gridW) * gridW;
  for (let gx = x0; gx <= xMax; gx += gridW) {
    const cx = toX(gx);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();
  }
  const y0 = Math.ceil(yMin / gridW) * gridW;
  for (let gy = y0; gy <= yMax; gy += gridW) {
    const cy = toY(gy);
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.stroke();
  }

  // Axes
  const axY = toY(0);
  const axX = toX(0);
  ctx.strokeStyle = "#565650";
  ctx.lineWidth = 1.5;

  if (axY >= 0 && axY <= H) {
    ctx.beginPath();
    ctx.moveTo(0, axY);
    ctx.lineTo(W, axY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 10, axY - 5);
    ctx.lineTo(W, axY);
    ctx.lineTo(W - 10, axY + 5);
    ctx.stroke();
  }
  if (axX >= 0 && axX <= W) {
    ctx.beginPath();
    ctx.moveTo(axX, 0);
    ctx.lineTo(axX, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(axX - 5, 10);
    ctx.lineTo(axX, 0);
    ctx.lineTo(axX + 5, 10);
    ctx.stroke();
  }

  // Axis labels
  const fontSize = 11;
  ctx.font = `${fontSize}px 'SF Mono','Fira Code',monospace`;
  ctx.fillStyle = "#64748b";

  const labelY = Math.min(Math.max(axY, 2), H - fontSize - 4);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let gx = x0; gx <= xMax; gx += gridW) {
    if (Math.abs(gx) < gridW * 0.01) continue;
    ctx.fillText(fmtLabel(gx), toX(gx), labelY + 4);
  }

  const labelX = Math.min(Math.max(axX, 2), W - 44);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (let gy = y0; gy <= yMax; gy += gridW) {
    if (Math.abs(gy) < gridW * 0.01) continue;
    ctx.fillText(fmtLabel(gy), labelX + 4, toY(gy));
  }

  ctx.fillStyle = "#94a3b8";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("O", labelX + 4, labelY + 4);

  ctx.fillStyle = "#475569";
  ctx.font = `italic ${fontSize + 1}px serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  if (axY >= 0 && axY <= H) ctx.fillText("x", W - 8, axY - 2);
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  if (axX >= 0 && axX <= W) ctx.fillText("y", axX - 4, 2);

  // At a crossing the selected curve stays on top. Identical expressions share the stroke.
  const curves = [...fns.value.filter(fn => fn.id !== activeId.value), activeCurve.value];
  for (const fn of curves) {
    const fnEval = compile(fn.expr);
    if (!fnEval) continue;

    ctx.strokeStyle = fn.color;
    const group = curveGroups.value.get(expressionKey(fn.expr))!;
    ctx.setLineDash(group.length > 1 ? [10, 10 * (group.length - 1)] : []);
    ctx.lineDashOffset = -10 * group.indexOf(fn.id);
    ctx.lineWidth = fn.id === activeId.value ? 3.2 : 2.4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();

    let penDown = false;
    let prevCy = 0;

    for (let px = 0; px <= W; px++) {
      const x = (px - ox) / s + viewX.value;
      const y = fnEval(x);

      if (!Number.isFinite(y)) {
        penDown = false;
        continue;
      }

      const cy = toY(y);

      if (penDown && Math.abs(cy - prevCy) > H * 0.5) {
        const middle = toY(fnEval(x - 0.5 / s));
        if (!Number.isFinite(middle) || Math.abs(middle - (cy + prevCy) / 2) > H * 0.12) penDown = false;
      }

      penDown ? ctx.lineTo(px, cy) : ctx.moveTo(px, cy);
      penDown = true;
      prevCy = cy;
    }
    ctx.stroke();
  }

  ctx.restore();
};

let drawFrame = 0;
const scheduleDraw = () => {
  if (drawFrame) return;
  drawFrame = requestAnimationFrame(() => {
    drawFrame = 0;
    draw();
  });
};
watch([fns, activeId], scheduleDraw, { deep: true, flush: "post" });

// ── Resize ───────────────────────────────────────────────────
const resizeCanvas = () => {
  const wrap = canvasWrap.value;
  const c = canvas.value;
  if (!wrap || !c) return;
  const dpr = window.devicePixelRatio || 1;
  c.width = wrap.clientWidth * dpr;
  c.height = wrap.clientHeight * dpr;
  draw();
};

// ── View controls ─────────────────────────────────────────────
const zoomIn = () => {
  scale.value = Math.min(scale.value * 1.4, BASE_SCALE * 200);
  draw();
};
const zoomOut = () => {
  scale.value = Math.max(scale.value / 1.4, BASE_SCALE / 100);
  draw();
};
const resetView = () => {
  scale.value = BASE_SCALE;
  viewX.value = 0;
  viewY.value = 0;
  draw();
};

// ── Function management ───────────────────────────────────────
function revealExample(expr: string) {
  const wrap = canvasWrap.value;
  const evaluate = compile(expr);
  if (!wrap || !evaluate) return;
  const width = wrap.clientWidth / scale.value;
  const halfHeight = wrap.clientHeight / (2 * scale.value);
  for (let i = 0; i <= 64; i++) {
    const x = viewX.value + width * (i / 64 - 0.5);
    if (Math.abs(evaluate(x) - viewY.value) <= halfHeight) return;
  }
  resetView();
}

const addFn = async () => {
  const style = curveStyles.find(style => !fns.value.some(fn => fn.id === style.id));
  if (!style) return;
  const candidates = [style.expr, ...examples.map(example => example.expr)];
  const expr = candidates.find(candidate => !curveGroups.value.has(expressionKey(candidate))) ?? style.expr;
  fns.value.push({ ...style, expr });
  activeId.value = style.id;
  revealExample(expr);
  await nextTick();
  const field = document.getElementById("curve-" + style.id) as HTMLInputElement | null;
  field?.focus({ preventScroll: true });
  field?.select();
};
const removeFn = (id: string) => {
  if (fns.value.length === 1) return;
  const index = fns.value.findIndex(fn => fn.id === id);
  if (index < 0) return;
  fns.value.splice(index, 1);
  if (activeId.value === id) activeId.value = fns.value[Math.min(index, fns.value.length - 1)].id;
};
const loadExample = (expr: string) => {
  activeCurve.value.expr = expr;
  revealExample(expr);
};

// ── Mouse ─────────────────────────────────────────────────────
let dragging = false,
  lastMX = 0,
  lastMY = 0;

const onWheel = (e: WheelEvent) => {
  const factor = e.deltaY > 0 ? 1 / 1.12 : 1.12;
  scale.value = Math.min(
    Math.max(scale.value * factor, BASE_SCALE / 100),
    BASE_SCALE * 200
  );
  draw();
};

const onMouseDown = (e: MouseEvent) => {
  dragging = true;
  lastMX = e.clientX;
  lastMY = e.clientY;
  if (canvas.value) canvas.value.style.cursor = "grabbing";
};

const onMouseMove = (e: MouseEvent) => {
  const c = canvas.value;
  if (!c) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = c.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const W = c.width / dpr;
  const H = c.height / dpr;
  hoverXY.value = {
    x: ((px - W / 2) / scale.value + viewX.value).toFixed(3),
    y: (-(py - H / 2) / scale.value + viewY.value).toFixed(3),
  };

  if (!dragging) return;
  viewX.value -= (e.clientX - lastMX) / scale.value;
  viewY.value += (e.clientY - lastMY) / scale.value;
  lastMX = e.clientX;
  lastMY = e.clientY;
  draw();
};

const onMouseUp = () => {
  dragging = false;
  if (canvas.value) canvas.value.style.cursor = "crosshair";
};
const onMouseLeave = () => {
  dragging = false;
  hoverXY.value = null;
  if (canvas.value) canvas.value.style.cursor = "crosshair";
};

// ── Touch ─────────────────────────────────────────────────────
let lastTouchDist = 0,
  lastTX = 0,
  lastTY = 0;

const onTouchStart = (e: TouchEvent) => {
  if (e.touches.length === 1) {
    lastTX = e.touches[0].clientX;
    lastTY = e.touches[0].clientY;
  } else if (e.touches.length === 2) {
    lastTouchDist = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
  }
};

const onTouchMove = (e: TouchEvent) => {
  if (e.touches.length === 1) {
    viewX.value -= (e.touches[0].clientX - lastTX) / scale.value;
    viewY.value += (e.touches[0].clientY - lastTY) / scale.value;
    lastTX = e.touches[0].clientX;
    lastTY = e.touches[0].clientY;
    draw();
  } else if (e.touches.length === 2) {
    const d = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
    scale.value = Math.min(
      Math.max(scale.value * (d / lastTouchDist), BASE_SCALE / 100),
      BASE_SCALE * 200
    );
    lastTouchDist = d;
    draw();
  }
};

const onTouchEnd = (e: TouchEvent) => {
  if (e.touches.length === 1) {
    lastTX = e.touches[0].clientX;
    lastTY = e.touches[0].clientY;
  }
};

let ro: ResizeObserver | null = null;
onMounted(() => {
  resizeCanvas();
  ro = new ResizeObserver(resizeCanvas);
  if (canvasWrap.value) ro.observe(canvasWrap.value);
});
onBeforeUnmount(() => {
  ro?.disconnect();
  if (drawFrame) cancelAnimationFrame(drawFrame);
});
</script>

<style scoped>
.plot-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.9fr) minmax(285px, 0.92fr);
  gap: 16px;
  align-items: start;
}
.graph-board {
  min-width: 0;
  border: 1px solid var(--rule);
  border-radius: 12px;
  overflow: hidden;
  background: white;
}
.plot-toolbar,
.view-row,
.curve-key {
  display: flex;
  align-items: center;
}
.plot-toolbar {
  min-height: 56px;
  justify-content: space-between;
  padding: 8px 14px;
  gap: 8px;
  border-bottom: 1px solid var(--rule);
}
.plot-toolbar h2,
.example-heading h3 {
  font-size: 16px;
  font-weight: 650;
}
.view-row {
  gap: 3px;
}
.view-row button,
.curve-key button,
.ex-btn {
  border: 1px solid var(--rule);
  border-radius: 5px;
  background: #fff;
}
.view-row button {
  min-width: 32px;
  height: 32px;
  font-size: 17px;
}
.view-row .reset-btn {
  margin-left: 5px;
  padding: 0 8px;
  font-size: 12px;
}
.view-row output {
  min-width: 42px;
  text-align: center;
  font: 12px var(--mono);
}
.canvas-wrap {
  position: relative;
  height: clamp(330px, 35vw, 470px);
  background: white;
}
.plot-canvas {
  width: 100%;
  height: 100%;
  display: block;
  cursor: crosshair;
  touch-action: none;
}
.coords-pill {
  position: absolute;
  left: 9px;
  bottom: 8px;
  pointer-events: none;
  border: 1px solid var(--rule);
  background: white;
  border-radius: 4px;
  padding: 3px 6px;
  font: 12px var(--mono);
}
.curve-key {
  flex-wrap: wrap;
  gap: 5px;
  border-top: 1px solid var(--rule);
  padding: 7px 10px;
}
.curve-key button {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  gap: 6px;
  padding: 5px 7px;
  border-color: transparent;
  font: 12px var(--mono);
}
.curve-key button[aria-pressed="true"] {
  background: var(--soft);
  border-color: var(--rule);
}
.curve-key span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.curve-key i {
  display: block;
  width: 18px;
  height: 3px;
  flex: none;
  border-radius: 3px;
}
.tool-shell .curve-editor {
  padding: clamp(15px, 1.8vw, 22px);
}
.fn-list {
  display: grid;
  gap: 7px;
}
.fn-row {
  display: grid;
  align-items: center;
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  gap: 6px;
  padding: 5px 7px;
  border: 1px solid var(--rule);
  border-left: 4px solid var(--curve);
  border-radius: 6px;
  cursor: text;
}
.fn-row.active {
  border-color: var(--curve);
  background: color-mix(in srgb, var(--curve) 6%, white);
  box-shadow: inset 0 0 0 1px var(--curve);
}
.fn-row label {
  font: 600 14px var(--mono);
  color: var(--curve);
}
.fn-input {
  width: 100%;
  min-width: 0;
  background: transparent;
  border: 0;
  padding: 8px 2px;
  font: 15px var(--mono);
}
.fn-input:focus-visible {
  outline-offset: 0;
}
.fn-del {
  border: 0;
  background: transparent;
  min-width: 25px;
  min-height: 32px;
  font-size: 20px;
}
.expr-error {
  grid-column: 1 / -1;
  color: #a3272a;
  font-size: 12px;
}
.example-heading {
  margin: 21px 0 8px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.overlap-note {
  margin-top: 8px;
  font-size: 13px;
  color: var(--muted);
}
.example-heading span {
  color: var(--curve);
  font-size: 12px;
}
.ex-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.ex-btn {
  min-height: 35px;
  font: 14px var(--mono);
}
.ex-btn:hover,
.view-row button:hover {
  border-color: var(--ink);
}
.ex-btn[aria-pressed="true"] {
  background: color-mix(in srgb, var(--curve) 10%, white);
  border-color: var(--curve);
}
.syntax-help {
  margin-top: 18px;
  border-top: 1px solid var(--rule);
  font-size: 13px;
}
.syntax-help summary {
  padding-top: 10px;
  cursor: pointer;
}
.syntax-help p {
  margin-top: 8px;
  color: var(--muted);
}
@media (max-width: 800px) {
  .plot-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .canvas-wrap {
    height: clamp(235px, 49vw, 345px);
  }
  .ex-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
@media (max-width: 440px) {
  .plot-toolbar {
    padding-inline: 9px;
  }
  .ex-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
