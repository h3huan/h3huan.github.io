// Generates the static, crawlable pages of the 像素工坊 graphics docs under public/zh/cg.
// Data sources stay the same files the workbench uses: app/guides.js, app/reference.js,
// catalog.json and app/reading.json. Run: node scripts/build-cg-pages.mjs
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'public/zh/cg')
const site = 'https://petitool.com'
const base = '/zh/cg/'

const sandbox = { window: {} }
vm.createContext(sandbox)
for (const f of ['app/guides.js', 'app/reference.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), sandbox)
const { guides, references: books } = sandbox.window.LECTURE_READER
const refs = sandbox.window.REFERENCE
const catalog = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'), 'utf8'))
const reading = JSON.parse(fs.readFileSync(path.join(dir, 'app/reading.json'), 'utf8'))

// ---------- URL plan ----------
const guideSlugs = {
  1: 'what-is-computer-graphics', 2: 'vectors-dot-cross-product', 3: 'homogeneous-coordinates-transforms',
  4: 'mvp-perspective-projection', 5: 'triangle-rasterization', 6: 'sampling-antialiasing',
  7: 'z-buffer-diffuse-shading', 8: 'blinn-phong-texture-mapping', 9: 'barycentric-texture-filtering',
  10: 'texture-applications-geometry', 11: 'bezier-curves-surfaces', 12: 'mesh-subdivision-shadow-mapping',
  13: 'ray-tracing-intersection', 14: 'bvh-radiometry', 15: 'brdf-rendering-equation',
  16: 'monte-carlo-path-tracing', 17: 'microfacet-materials', 18: 'advanced-light-transport-appearance',
  19: 'camera-lens-depth-of-field', 20: 'light-field-color', 21: 'animation-mass-spring',
  22: 'physics-simulation-fluids',
}
const courseInfo = {
  'games101-official': { label: 'GAMES101 作业', slug: l => l.id === 'final' ? 'games101-final-project' : 'games101-hw' + l.id.slice(1) },
  games101: { label: 'GAMES101 扩展练习', slug: l => 'games101-practice-' + l.id },
  rtweekend: { label: 'Ray Tracing in One Weekend', slug: l => 'rtweekend-' + l.id },
  learnopengl: { label: 'LearnOpenGL', slug: l => 'learnopengl-' + l.id },
}
for (const g of guides) if (!guideSlugs[g.n]) throw new Error('missing slug for lecture ' + g.n)
const guideUrl = n => base + 'guide/' + guideSlugs[n] + '.html'
const refUrl = id => base + 'ref/' + id + '.html'
const labs = []
for (const c of catalog) {
  const info = courseInfo[c.id]
  if (!info) continue
  for (const l of c.lessons) {
    const extra = reading[c.id]?.[l.id] || {}
    const lectures = (c.id.startsWith('games101') ? l.lectures : extra.guideLectures) || []
    labs.push({ course: c, lesson: l, label: info.label, url: base + 'lab/' + info.slug(l) + '.html', lectures, refs: l.refs || [] })
  }
}
const labUrl = (c, l) => labs.find(x => x.course.id === c && x.lesson.id === l)?.url
const workbenchUrl = lab => base + '?course=' + encodeURIComponent(lab.course.id) + '&lesson=' + encodeURIComponent(lab.lesson.id)

// ---------- helpers ----------
const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const pad = n => String(n).padStart(2, '0')
const paras = v => (Array.isArray(v) ? v : [v]).filter(Boolean).map(t => '<p>' + esc(t) + '</p>').join('')
const ext = (url, label) => '<a class="ext" target="_blank" rel="noopener" href="' + esc(url) + '">' + esc(label) + ' ↗</a>'
const clip = (s, n = 150) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s }
const bookLinks = keys => (keys || []).map(k => books[k]).filter(Boolean)
  .map(r => r.url ? ext(r.url, r.book + ' · ' + r.section) : '<span class="ext">' + esc(r.book) + '</span>').join('')

function sectionHtml(s, id) {
  return '<section id="' + id + '">' + (s.pages ? '<small>原讲义 · 第 ' + s.pages.join('–') + ' 页</small>' : '') +
    '<h2>' + esc(s.title) + '</h2>' + paras(s.body || s.text) +
    (s.formula || s.code ? '<pre>' + esc(s.formula || s.code) + '</pre>' : '') + bookLinks(s.refs) + '</section>'
}

function nav(active) {
  const a = (url, label) => '<a' + (url === active ? ' class="active" aria-current="page"' : '') + ' href="' + url + '">' + esc(label) + '</a>'
  const groups = [...new Set(refs.map(r => r.group))]
  return '<nav aria-label="文档目录">' +
    '<h3><a href="' + base + 'guide.html">图形学教程首页</a></h3>' +
    '<h3>GAMES101 · 22 讲</h3>' + guides.map(g => a(guideUrl(g.n), pad(g.n) + '　' + g.title)).join('') +
    groups.map(gr => '<h3>' + esc(gr) + '</h3>' + refs.filter(r => r.group === gr).map(r => a(refUrl(r.id), r.title)).join('')).join('') +
    Object.entries(courseInfo).map(([id, info]) => '<details' + (labs.some(x => x.url === active && x.course.id === id) ? ' open' : '') + '><summary>在线实验 · ' + esc(info.label) + '</summary>' +
      labs.filter(x => x.course.id === id).map(x => a(x.url, x.lesson.title)).join('') + '</details>').join('') +
    '<h3>其他</h3>' + a(base + 'about.html', '使用说明与来源') + '</nav>'
}

function breadcrumb(items) {
  const html = '<ol class="crumb">' + items.map((x, i) => '<li>' + (i < items.length - 1 ? '<a href="' + x.url + '">' + esc(x.name) + '</a>' : '<span aria-current="page">' + esc(x.name) + '</span>') + '</li>').join('') + '</ol>'
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: site + x.url })) }
  return { html, ld }
}
const crumbRoot = [{ name: '像素工坊', url: base }, { name: '图形学教程', url: base + 'guide.html' }]

function page({ url, title, description, h1, kicker, crumbs, body, type = 'Article', head = '' }) {
  const bc = breadcrumb(crumbs)
  const ld = [bc.ld]
  if (type) ld.push({ '@context': 'https://schema.org', '@type': type, headline: h1, name: h1, description, inLanguage: 'zh-CN', url: site + url, isPartOf: { '@type': 'WebSite', name: 'petitool', url: site + '/' } })
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site + url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="petitool"><meta property="og:locale" content="zh_CN">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${site + url}">
<link rel="icon" href="/petitool-icon.svg"><link rel="stylesheet" href="${base}app/guide.css">
${head}<script type="application/ld+json">${JSON.stringify(ld.length > 1 ? ld : ld[0]).replaceAll('<', '\\u003c')}</script>
<script defer src="${base}app/guide.js"></script>
</head>
<body><header><a href="${base}">← 返回工作台</a><a class="title" href="${base}guide.html">图形学教程</a><button type="button" id="toc" aria-controls="side">目录</button><a href="${base}about.html">使用说明</a></header>
<main><aside id="side"><input id="q" type="search" placeholder="搜索讲义、公式、库与 API" aria-label="搜索文档">${nav(url)}</aside>
<article>${bc.html}${kicker ? '<small>' + esc(kicker) + '</small>' : ''}<h1>${esc(h1)}</h1>
${body}</article></main></body>
</html>
`
}

const out = new Map()
const emit = (url, html) => out.set(url, html)
const related = (title, items) => items.length ? '<section class="related"><h2>' + esc(title) + '</h2><ul>' + items.join('') + '</ul></section>' : ''
const li = (url, label, note) => '<li><a href="' + url + '">' + esc(label) + '</a>' + (note ? '<span>' + esc(note) + '</span>' : '') + '</li>'
const labItem = x => li(x.url, x.label + ' · ' + x.lesson.title, x.lesson.task ? clip(x.lesson.task, 60) : '')
const guideItem = n => { const g = guides.find(x => x.n === n); return g ? li(guideUrl(n), '第 ' + n + ' 讲 · ' + g.title, clip(g.lead, 60)) : '' }
const refItem = id => { const r = refs.find(x => x.id === id); return r ? li(refUrl(id), r.title, clip(r.summary, 60)) : '' }

// ---------- lecture pages ----------
for (const g of guides) {
  const url = guideUrl(g.n)
  const prev = guides.find(x => x.n === g.n - 1), next = guides.find(x => x.n === g.n + 1)
  const toc = '<ol class="toc">' + g.sections.map((s, i) => '<li><a href="#s' + (i + 1) + '">' + esc(s.title) + '</a></li>').join('') + '</ol>'
  const extras = [['例题', g.example, 'example'], ['补充阅读', g.supplement, 'supplement'], ['自测', g.check, 'check']]
  const body = paras(g.lead) +
    '<p class="meta">' + ext('https://sites.cs.ucsb.edu/~lingqi/teaching/resources/GAMES101_Lecture_' + pad(g.n) + '.pdf', '打开 GAMES101 第 ' + g.n + ' 讲原课件') + '</p>' + toc +
    g.sections.map((s, i) => sectionHtml(s, 's' + (i + 1))).join('') +
    extras.filter(x => x[1]).map(([k, s, id]) => sectionHtml({ ...s, title: k + '　' + s.title }, id)).join('') +
    related('在线实验：动手写代码', labs.filter(x => x.lectures.includes(g.n)).map(labItem)) +
    '<p class="pager">' + (prev ? '<a rel="prev" href="' + guideUrl(prev.n) + '">← 第 ' + prev.n + ' 讲　' + esc(prev.title) + '</a>' : '<span></span>') +
    (next ? '<a rel="next" href="' + guideUrl(next.n) + '">第 ' + next.n + ' 讲　' + esc(next.title) + ' →</a>' : '') + '</p>'
  emit(url, page({
    url, h1: g.title, kicker: 'GAMES101　/　第 ' + g.n + ' 讲',
    title: g.title + '｜GAMES101 第 ' + g.n + ' 讲图形学讲义 · 像素工坊',
    description: clip('GAMES101 第 ' + g.n + ' 讲「' + g.title + '」中文讲义导读：' + g.lead + ' 涵盖' + g.sections.map(s => s.title).join('、') + '。'),
    crumbs: [...crumbRoot, { name: '第 ' + g.n + ' 讲 · ' + g.title, url }], body,
  }))
}

// ---------- reference pages ----------
for (const r of refs) {
  const url = refUrl(r.id)
  const users = labs.filter(x => x.refs.includes(r.id))
  const lectures = [...new Set(users.flatMap(x => x.lectures))].sort((a, b) => a - b)
  const body = paras(r.summary) + r.sections.map((s, i) => sectionHtml(s, 's' + (i + 1))).join('') +
    related('相关讲义', lectures.map(guideItem)) + related('在线实验', users.map(labItem)) +
    (r.sources.length ? '<section><h2>延伸阅读</h2>' + r.sources.filter(x => x.url.startsWith('https://')).map(x => ext(x.url, x.title)).join('') + '</section>' : '')
  emit(url, page({
    url, h1: r.title, kicker: r.group,
    title: r.title + '｜图形学' + (r.group === '库与 API' ? '库与 API 速查' : '数学基础') + ' · 像素工坊',
    description: clip(r.title + '：' + r.summary + ' ' + r.sections.map(s => s.title).join('、') + '。'),
    crumbs: [...crumbRoot, { name: r.title, url }], body,
  }))
}

// ---------- lab pages ----------
for (const x of labs) {
  const l = x.lesson, c = x.course
  const rows = (l.tasks || []).map(t => '<tr><td>' + esc(t.kind) + '</td><td><code>' + esc(t.file) + '</code></td><td><code>' + esc(t.symbol) + '</code></td><td>' + esc(t.detail) + '</td></tr>').join('')
  const block = (title, html) => html ? '<section><h2>' + title + '</h2>' + html + '</section>' : ''
  const body = '<p class="lead">' + esc(l.concept || l.task) + '</p>' +
    '<p><a class="run" href="' + workbenchUrl(x) + '">▶ 在浏览器中打开并运行这个实验</a></p>' +
    '<p class="note">无需安装：在工作台中直接编辑起始代码，按 F5 由浏览器内的 Clang 编译 C++ 并显示结果' + (c.id === 'learnopengl' ? '，GLSL 由 WebGL 2 实时渲染' : '') + '。</p>' +
    block('实验任务', paras(l.task)) +
    block('需要修改的代码', rows ? '<div class="table"><table><thead><tr><th>类型</th><th>文件</th><th>函数 / 位置</th><th>说明</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
    block('预期结果', paras(l.expect)) +
    block('运行方式', l.modes?.length > 1 ? '<ul>' + l.modes.map(m => '<li>' + esc(m.name) + '</li>').join('') + '</ul>' : '') +
    block('评分要点', l.rubric?.length ? '<ul>' + l.rubric.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
    block('提交要求', paras(l.submission)) +
    (l.url ? '<p class="meta">' + ext(l.url, '原题与勘误') + '</p>' : '') +
    related('配套讲义', x.lectures.map(guideItem)) + related('相关数学与 API', x.refs.map(refItem)) +
    '<p><a class="run" href="' + workbenchUrl(x) + '">▶ 打开工作台开始编写</a></p>'
  emit(x.url, page({
    url: x.url, h1: x.label + ' · ' + l.title, kicker: '在线实验　/　' + x.label + (l.group ? '　/　' + l.group : ''),
    title: x.label + ' ' + l.title + '：在线编译运行 C++' + (c.id === 'learnopengl' ? ' 与 GLSL' : '') + ' · 像素工坊',
    description: clip(x.label + '「' + l.title + '」在线实验：' + (l.task || '') + ' ' + (l.expect || '') + ' 浏览器内直接编译运行。'),
    crumbs: [...crumbRoot, { name: '在线实验', url: base + 'guide.html#labs' }, { name: x.label + ' · ' + l.title, url: x.url }],
    body, type: 'LearningResource',
  }))
}

// ---------- about ----------
{
  const url = base + 'about.html'
  const body = '<p>按 F5 在当前设备编译整个项目。首次运行加载约 29 MB 的 Clang、LLD 和标准库，复杂项目可能需要几分钟。可随时点击停止。修改代码后会复用未改动的编译结果。</p>' +
    '<section><h2>浏览器版的范围</h2><p>使用 C++17 和 WebAssembly。编译项目中的 .cpp、.cc 与 .cxx 文件。需要标准输入时，在构建栏提前填写。系统窗口、线程及自定义 CMake 构建脚本不在支持范围内。Eigen 和 GLM 按需加载。课程中的图像读写、鼠标和 OpenGL 调用通过作业所需的兼容接口接入 Canvas 和 WebGL 2，桌面库的完整 API 仍需原生环境。</p><p>项目自动保存在当前浏览器的 IndexedDB。清理网站数据会移除进度，请从项目菜单导出源码备份。未上传本地项目或练习记录。按原题正式提交前请将算法移回原框架并自行验证。</p></section>' +
    '<section><h2>课程与来源</h2><p>本工具为独立学习项目。GAMES101 作业框架来自课程组，已为浏览器适配。讲义导读为学习笔记，页码指向原课件。作业要求请以原题及勘误为准。</p>' +
    ext('https://games-cn.org/forums/topic/allhw/', 'GAMES101 作业与勘误') + ext('https://raytracing.github.io/', 'Ray Tracing in One Weekend') + ext('https://learnopengl.com/', 'LearnOpenGL') + ext(base + 'licenses.txt', '依赖与许可') + '</section>'
  emit(url, page({
    url, h1: '在浏览器运行 C++ 与 GLSL', kicker: '像素工坊　/　使用说明', type: 'WebPage',
    title: '使用说明：在浏览器编译运行 C++ 与 GLSL · 像素工坊',
    description: '像素工坊使用 WebAssembly 版 Clang 22 在浏览器内编译多文件 C++17 项目，并用 WebGL 2 实时预览 GLSL。了解支持范围、数据保存方式与课程来源。',
    crumbs: [...crumbRoot, { name: '使用说明', url }], body,
  }))
}

// ---------- hub ----------
{
  const url = base + 'guide.html'
  const groups = [...new Set(refs.map(r => r.group))]
  const body = '<p>从顶点到像素，系统学习计算机图形学。22 篇 GAMES101 中文讲义导读覆盖变换、光栅化、着色、纹理、几何、光线追踪、材质与动画；每篇都配有可以直接在浏览器中编译运行的 C++ 实验。</p>' +
    '<p><a class="run" href="' + base + '">▶ 打开像素工坊工作台</a></p>' +
    '<section id="lectures"><h2>GAMES101 讲义导读 · 22 讲</h2><ul class="cards">' +
    guides.map(g => '<li><a href="' + guideUrl(g.n) + '"><b>' + pad(g.n) + '　' + esc(g.title) + '</b></a><span>' + esc(g.lead) + '</span></li>').join('') + '</ul></section>' +
    groups.map(gr => '<section><h2>' + esc(gr) + '</h2><ul class="cards">' + refs.filter(r => r.group === gr).map(r => '<li><a href="' + refUrl(r.id) + '"><b>' + esc(r.title) + '</b></a><span>' + esc(r.summary) + '</span></li>').join('') + '</ul></section>').join('') +
    '<section id="labs"><h2>在线实验</h2><p>每个实验都有中文任务说明、需要修改的函数和预期结果，打开即可在浏览器里编辑并运行。</p>' +
    Object.entries(courseInfo).map(([id, info]) => '<h3>' + esc(info.label) + '</h3><ul class="cards">' + labs.filter(x => x.course.id === id).map(x => '<li><a href="' + x.url + '"><b>' + esc(x.lesson.title) + '</b></a><span>' + esc(clip(x.lesson.task || x.lesson.concept || '', 70)) + '</span></li>').join('') + '</ul>').join('') + '</section>'
  // Old hash links (guide.html#guide/3/2, #ref/eigen, #about) are forwarded to the new pages.
  const map = { guide: Object.fromEntries(guides.map(g => [g.n, guideUrl(g.n)])), ref: Object.fromEntries(refs.map(r => [r.id, refUrl(r.id)])) }
  const head = '<script>(function(){var m=' + JSON.stringify(map) + ',h=location.hash.slice(1).split("/"),u=h[0]==="guide"?m.guide[h[1]]:h[0]==="ref"?m.ref[h[1]]:h[0]==="about"?"' + base + 'about.html":0;if(u)location.replace(u+(h[2]&&/^\\d+$/.test(h[2])?"#s"+h[2]:""))})()</script>\n'
  emit(url, page({
    url, h1: '图形学教程：GAMES101 讲义导读与在线实验', kicker: '像素工坊　/　图形学教程', type: 'CollectionPage', head,
    title: '图形学教程：GAMES101 中文讲义导读与在线 C++ 实验 · 像素工坊',
    description: '免费的计算机图形学中文教程：22 篇 GAMES101 讲义导读，涵盖 MVP 变换、光栅化、着色、纹理、光线追踪、路径追踪与动画，配套可在浏览器直接编译运行的 C++ / GLSL 实验。',
    crumbs: [{ name: '像素工坊', url: base }, { name: '图形学教程', url }], body,
  }))
}

// ---------- routes for the workbench (goals.js / main.js) ----------
const routes = {
  guide: Object.fromEntries(guides.map(g => [g.n, guideUrl(g.n)])),
  ref: Object.fromEntries(refs.map(r => [r.id, refUrl(r.id)])),
  lab: Object.fromEntries(labs.map(x => [x.course.id + '/' + x.lesson.id, x.url])),
  hub: base + 'guide.html', about: base + 'about.html',
}

// ---------- write ----------
for (const sub of ['guide', 'ref', 'lab']) fs.rmSync(path.join(dir, sub), { recursive: true, force: true })
for (const [url, html] of out) {
  const file = path.join(dir, url.slice(base.length))
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html)
}
fs.writeFileSync(path.join(dir, 'app/routes.js'), '// Generated by scripts/build-cg-pages.mjs\nwindow.CG_ROUTES = ' + JSON.stringify(routes, null, 1) + ';\n')
const urls = [base, ...out.keys()]
fs.writeFileSync(path.join(root, 'src/cg-pages.json'), JSON.stringify(urls, null, 1) + '\n')
console.log('cg pages:', out.size, '(guides', guides.length, 'refs', refs.length, 'labs', labs.length + ')')
