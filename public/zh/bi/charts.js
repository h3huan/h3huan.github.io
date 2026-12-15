'use strict'
const liveCharts = new Map()
function disposePlots(root = document) {
  for (let [el, plot] of liveCharts)
    if (root.contains(el) || !el.isConnected) {
      plot.dispose()
      liveCharts.delete(el)
    }
}
let resizeTimer
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(
    () => liveCharts.forEach((plot) => plot.resize()),
    100,
  )
})
function chartData(c, s, empty = 0) {
  const time = hasTimeAxis(c) ? summarizeTime(s.rows, c, s.axisRange) : null
  const groups = time ? time.groups : summarize(s.rows, c, empty),
    labels = groups.map((g) => biCategory(g.name))
  const rows = time ? time.rows : s.rows
  if (time) empty = null
  const colors = [
    c.color,
    ...palette.filter((p) => p.toLowerCase() !== c.color.toLowerCase()),
  ]
  let series = [
    {
      name: c.agg === 'count' ? biText('记录数') : c.y,
      values: groups.map((g) => g.value),
      color: c.color,
    },
  ]
  if (c.series && rows.length) {
    let keys = [
      ...new Set(rows.map((r) => String(r[c.series] ?? '') || '(空)')),
    ]
    series = keys.slice(0, 12).map((k, i) => ({
      name: biCategory(k),
      color: colors[i % colors.length],
      values: groups.map((g) =>
        metric(
          g.items.filter((r) => (String(r[c.series] ?? '') || '(空)') === k),
          c,
          empty,
        ),
      ),
    }))
    if (keys.length > 12)
      series.push({
        name: biText('其余分组'),
        color: '#939AAF',
        values: groups.map((g) =>
          metric(
            g.items.filter(
              (r) =>
                !keys
                  .slice(0, 12)
                  .includes(String(r[c.series] ?? '') || '(空)'),
            ),
            c,
            empty,
          ),
        ),
      })
  } else if (c.compare && s.prev.length && s.span) {
    const shifted = s.prev.flatMap((r) => {
      const value = calendarTime(r[c.x])
      if (!Number.isFinite(value)) return []
      const day = new Date(value + s.span)
      return [{ [c.y]: r[c.y], [c.x]: c.grain ? day.toISOString() : iso(day) }]
    })
    const older = new Map(
      summarize(shifted, { ...c, limit: 10000 }, empty).map((g) => [
        g.name,
        g.value,
      ]),
    )
    series[0].name = biText('本期')
    series.push({
      name: biText('上期'),
      color: '#A5B4D3',
      dashed: true,
      values: groups.map((g) => older.get(g.name) ?? null),
    })
  }
  return { groups, labels, colors, series, error: time?.error }
}
function axisTooltip(items, series, format) {
  const lines = []
  for (const item of items) {
    const entry = series[item.seriesIndex]
    const value = entry?.values[item.dataIndex]
    if (!Number.isFinite(value)) continue
    lines.push(`${item.marker || ''}${entry.name}  ${fmt(value, format)}`)
  }
  return lines.length ? [items[0].axisValueLabel, ...lines].join('\n') : ''
}
function drawTable(el, c, rows) {
  let raw = c.type === 'raw',
    cols = raw
      ? c.columns.length
        ? c.columns
        : Object.keys(rows[0])
      : [
          c.x,
          c.agg === 'count' ? biText('记录数') : c.y,
          ...(c.extra || []).map((e) => e.title),
        ]
  let data = raw
    ? rows.slice(0, 300).map((r) => cols.map((k) => r[k]))
    : summarize(rows, c).map((g) => [
        biCategory(g.name),
        fmt(g.value, c.format),
        ...(c.extra || []).map((e) => fmt(metric(g.items, e), e.format)),
      ])
  el.innerHTML = `<div class="gridScroll"><table class="${raw ? '' : 'ranking'}"><thead><tr><th>${raw ? biText('序号') : biText('排名')}</th>${cols.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${data.map((r, i) => `<tr><td><span class="rank">${i + 1}</span></td>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>${raw && rows.length > 300 ? `<div class="note">${esc(biText('预览前 300 行，导出 CSV 可查看所有行'))}</div>` : ''}</div>`
}
function draw(el, c, s, interactive = false) {
  const continuous = hasTimeAxis(c)
  if (!s.rows.length && !continuous) {
    el.innerHTML = `<div class="empty">${esc(biText('暂无符合条件的数据'))}</div>`
    return
  }
  if (c.type === 'raw' || c.type === 'table') {
    drawTable(el, c, s.rows)
    return
  }
  let spark = c.type === 'kpi'
  if (spark) {
    let v = metric(s.rows, c),
      p = metric(s.prev, c),
      diff = p ? ((v - p) / Math.abs(p)) * 100 : null
    el.innerHTML = `<div class="kvalue" title="${esc(fmt(v, c.format))}">${esc(fmt(v, c.format))}</div><div class="change">${diff != null ? `<span class="delta ${diff < 0 ? 'down' : ''}">${icon(diff < 0 ? 'arrow-down-right' : 'arrow-up-right', 14)}${Math.abs(diff).toFixed(1)}%</span> ${esc(biText('较上期'))}` : `<span>${numFmt.format(s.rows.length)} ${esc(biText('条记录'))}</span>`}</div><div class="spark"></div>`
    if (!c.x) return
    el = el.querySelector('.spark')
    c = {
      ...c,
      grain: 'day',
      sort: 'x',
      limit: 160,
      type: 'area',
      compare: false,
    }
  }
  const pie = ['donut', 'pie'].includes(c.type),
    funnel = c.type === 'funnel',
    h = c.type === 'hbar',
    scatter = c.type === 'scatter'
  const d = chartData(c, s, pie || funnel ? 0 : null),
    { groups, labels, colors, series } = d
  if (d.error || !groups.length) {
    el.innerHTML = `<div class="empty">${esc(d.error || biText('没有可用于生成时间轴的日期'))}</div>`
    return
  }
  const line = ['line', 'area'].includes(c.type)
  const click = (i) => {
    if (interactive && !spark && !scatter && !c.grain && groups[i])
      crossFilter(c.x, groups[i].name)
  }
  if (
    (pie || funnel) &&
    (!series[0].values.some((v) => v > 0) ||
      series[0].values.some((v) => v < 0))
  ) {
    el.innerHTML = `<div class="empty">${esc(biText('请使用非负且合计大于零的指标'))}</div>`
    return
  }
  if (
    !continuous &&
    !scatter &&
    series.every((u) => u.values.every((v) => v == null))
  ) {
    el.innerHTML = `<div class="empty">${esc(biText('暂无符合条件的数值'))}</div>`
    return
  }
  if (pie) {
    let total = groups.reduce((a, b) => a + b.value, 0)
    el.innerHTML = `<div class="ringWrap"><div class="ring"></div>${c.type === 'donut' ? `<div class="centerText"><span>${esc(c.agg === 'count' ? biText('记录数') : c.y)}</span><b>${(c.format === 'money' ? '¥' : '') + (c.format === 'percent' ? fmt(total, c.format) : compact(total))}</b></div>` : ''}</div><div class="pLegend">${groups.map((g, i) => `<button data-slice="${i}" title="${esc(biCategory(g.name) + ' · ' + fmt(g.value, c.format))}"><i style="background:${colors[i % colors.length]}"></i><span>${esc(biCategory(g.name))}</span><b>${((g.value / total) * 100).toFixed(1)}%</b></button>`).join('')}</div>`
    el.querySelectorAll('[data-slice]').forEach(
      (btn) => (btn.onclick = () => click(+btn.dataset.slice)),
    )
    el = el.querySelector('.ring')
  } else if (series.length > 1) {
    el.innerHTML = `<div class="legend">${series.map((u) => `<span><i class="${u.dashed ? 'dash' : ''}" style="--tone:${u.color}"></i>${esc(u.name)}</span>`).join('')}</div><div class="multi"></div>`
    el = el.lastElementChild
  }
  if (scatter) {
    d.points = s.rows
      .filter(
        (r) =>
          Number.isFinite(numeric(r[c.x])) && Number.isFinite(numeric(r[c.y])),
      )
      .map((r) => [numeric(r[c.x]), numeric(r[c.y])])
    if (!d.points.length) {
      el.innerHTML = `<div class="empty">${esc(biText('散点图需要两列数值'))}</div>`
      return
    }
  }
  const clock = continuous && ['minute', 'hour'].includes(c.grain)
  const short = (k) =>
    clock
      ? String(k).slice(5)
      : String(k).replace(/^\d{4}-(\d\d)-(\d\d)$/, '$1/$2')
  const tick = (v) => (c.format === 'percent' ? fmt(v, 'percent') : compact(v))
  if (!window.echarts) {
    fallback(el, c, d, spark, click, short, tick)
    loadChartEngine()
    return
  }
  const plot = echarts.init(el, null, { renderer: 'svg' })
  liveCharts.set(el, plot)
  const font = 'Inter, "Microsoft YaHei", sans-serif',
    base = { color: '#7F899E', fontSize: 12, fontFamily: font }
  const cat = {
    type: 'category',
    data: labels,
    boundaryGap: !line,
    axisTick: { show: false },
    axisLine: { show: false },
    inverse: h,
    axisLabel: {
      ...base,
      formatter: short,
      margin: 13,
      hideOverlap: true,
      width: clock ? 100 : h ? 95 : 78,
      overflow: 'truncate',
    },
  }
  const val = {
    type: 'value',
    axisLabel: { ...base, formatter: tick, margin: 13 },
    axisLine: { show: false },
    splitNumber: 4,
    splitLine: { lineStyle: { color: '#E9ECF4', type: 'dashed' } },
    scale: spark,
  }
  let opt = {
    animationDuration: 420,
    color: colors,
    textStyle: { fontFamily: font },
    tooltip: {
      show: !spark,
      trigger: pie || scatter || funnel ? 'item' : 'axis',
      renderMode: 'richText',
      confine: true,
      backgroundColor: '#222942',
      borderWidth: 0,
      padding: 12,
      textStyle: { color: '#fff', fontSize: 13 },
      formatter:
        pie || scatter || funnel
          ? undefined
          : (items) => axisTooltip(items, series, c.format),
      valueFormatter: (v) =>
        typeof v === 'number' ? fmt(v, c.format) : String(v),
    },
    series: [],
  }
  if (pie || funnel)
    opt.series = [
      {
        type: funnel ? 'funnel' : 'pie',
        radius: c.type === 'donut' ? ['60%', '87%'] : ['0%', '87%'],
        left: funnel ? '12%' : 0,
        right: funnel ? '12%' : 0,
        top: funnel ? 8 : 0,
        bottom: funnel ? 8 : 0,
        gap: 3,
        label: { show: funnel, position: 'inside', formatter: '{b}  {c}' },
        itemStyle: { borderWidth: 3, borderColor: '#fff', borderRadius: 5 },
        data: groups.map((g) => ({ name: biCategory(g.name), value: g.value })),
      },
    ]
  else {
    opt.grid = spark
      ? { top: 4, left: 1, right: 1, bottom: 2, outerBoundsMode: 'none' }
      : { top: 14, left: 5, right: h ? 78 : 18, bottom: 5, containLabel: true }
    opt.xAxis = spark
      ? { ...cat, show: false }
      : h || scatter
        ? { ...val, show: !h }
        : cat
    opt.yAxis = spark ? { ...val, show: false } : h ? cat : val
    opt.series = series.map((u) => ({
      name: u.name,
      type: line ? 'line' : scatter ? 'scatter' : 'bar',
      data: scatter ? d.points : u.values,
      stack: c.type === 'stack' ? 'total' : undefined,
      showSymbol: false,
      smooth: 0.34,
      symbol: 'circle',
      symbolSize: 7,
      lineStyle: {
        width: spark ? 2 : u.dashed ? 2.1 : 3,
        color: u.color,
        type: u.dashed ? 'dashed' : 'solid',
      },
      areaStyle:
        c.type === 'area' && !u.dashed
          ? {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: u.color + (spark ? '55' : '52') },
                { offset: 1, color: u.color + '03' },
              ]),
            }
          : undefined,
      itemStyle: {
        color: u.color,
        borderRadius: line ? 0 : h ? [0, 5, 5, 0] : [5, 5, 0, 0],
      },
      barMaxWidth: h ? 14 : 42,
      label: {
        show: h,
        position: 'right',
        color: '#536078',
        fontSize: 12,
        distance: 10,
        formatter: (p) => tick(p.value),
      },
    }))
  }
  try {
    plot.setOption(opt)
    plot.on('click', (p) => click(p.dataIndex))
  } catch (e) {
    plot.dispose()
    liveCharts.delete(el)
    el.innerHTML = ''
    fallback(el, c, d, spark, click, short, tick)
  }
}
function fallback(el, c, d, spark, click, short, tick) {
  const { groups, labels, colors, series, points } = d
  const W = Math.max(60, el.clientWidth),
    H = Math.max(36, el.clientHeight),
    n = labels.length
  const svg = [],
    id = uid(),
    pie = ['pie', 'donut'].includes(c.type),
    line = ['line', 'area'].includes(c.type),
    h = c.type === 'hbar'
  const txt = (x, y, t, a = 'middle', fill = '#7F899E') =>
    `<text x="${x}" y="${y}" font-size="12" fill="${fill}" text-anchor="${a}">${esc(t)}</text>`
  const tip = (i, u = series[0]) =>
    `<title>${esc(labels[i] + ' · ' + u.name + ' ' + fmt(u.values[i], c.format))}</title>`
  const rounded = (a, b, w, t, col, i, inner = '') =>
    `<rect x="${a}" y="${b}" width="${Math.max(0, w)}" height="${Math.max(0, t)}" rx="4" fill="${col}" data-i="${i}">${inner}</rect>`
  const sums = groups.map((g, i) =>
    series.reduce((t, u) => t + (u.values[i] || 0), 0),
  )
  const vals = points
    ? points.map((p) => p[1])
    : c.type === 'stack'
      ? sums
      : series.flatMap((u) => u.values).filter((x) => x != null)
  const max = vals.length
      ? vals.reduce((a, b) => Math.max(a, b), -Infinity)
      : 0,
    min = vals.length ? vals.reduce((a, b) => Math.min(a, b), Infinity) : 0
  if (pie) {
    let r = Math.min(W, H) * 0.435,
      ir = c.type === 'pie' ? 0 : r * 0.69,
      ang = -Math.PI / 2
    let at = (t, k) =>
      [W / 2 + k * Math.cos(t), H / 2 + k * Math.sin(t)].join(' ')
    const total = vals.reduce((a, b) => a + b, 0)
    vals.forEach((v, i) => {
      if (v <= 0) return
      let a = ang,
        b = (ang += (2 * Math.PI * v) / total)
      b -= 0.00001
      const big = b - a > Math.PI ? 1 : 0
      svg.push(
        `<path data-i="${i}" d="M${at(a, r)} A${r} ${r} 0 ${big} 1 ${at(b, r)} L${at(b, ir)} A${ir} ${ir} 0 ${big} 0 ${at(a, ir)}Z" fill="${colors[i % colors.length]}" stroke="white" stroke-linejoin="round" stroke-width="3">${tip(i)}</path>`,
      )
    })
  } else if (h || c.type === 'funnel') {
    groups.forEach((g, i) => {
      const v = g.value,
        t = H / n,
        y = (i + 0.5) * t,
        bh = Math.min(t * 0.52, 14),
        sx = Math.min(W * 0.3, 80)
      if (v == null) {
        svg.push(txt(sx - 14, y + 4, biCategory(g.name).slice(0, 6), 'end', '#566077'))
        return
      }
      const w =
        (Math.abs(v) / Math.max(1, Math.abs(max), Math.abs(min))) *
        (W - sx - 82)
      if (h)
        svg.push(
          txt(sx - 14, y + 4, biCategory(g.name).slice(0, 6), 'end', '#566077'),
          rounded(
            sx,
            y - bh / 2,
            w,
            bh,
            v < 0 ? '#E87596' : c.color,
            i,
            tip(i),
          ),
          txt(sx + w + 10, y + 4, tick(v), 'start', '#536078'),
        )
      else
        svg.push(
          rounded(
            W / 2 - (w + 120) / 2,
            y - t * 0.46,
            w + 120,
            t * 0.92,
            colors[i % colors.length],
            i,
            tip(i),
          ),
          txt(W / 2, y + 4, biCategory(g.name) + ' ' + tick(v), 'middle', '#fff'),
        )
    })
  } else {
    const a = spark ? 1 : 56,
      b = spark ? W - 1 : W - 22,
      top = spark ? 4 : 16,
      bot = spark ? H - 2 : H - 30
    let low = spark ? min - (max - min) * 0.22 : Math.min(min, 0),
      high = spark ? max : Math.max(max, 0)
    let raw = (high - low || 1) / 4,
      base = 10 ** Math.floor(Math.log10(raw)),
      step =
        [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((v) => v >= raw / base) *
          base || base * 10
    if (!spark) {
      low = Math.floor(low / step) * step
      high = Math.ceil(high / step) * step
      if (low === high) high += step
    }
    const x = (i) =>
        line
          ? n === 1
            ? (a + b) / 2
            : a + ((b - a) * i) / (n - 1)
          : a + ((b - a) * (i + 0.5)) / n,
      y = (v) => bot - ((bot - top) * (v - low)) / (high - low || 1)
    if (!spark) {
      for (let v = low; v <= high + step / 100; v += step)
        svg.push(
          `<path d="M${a} ${y(v)}H${b}" stroke="#E6EAF3" stroke-dasharray="4 4"/>`,
          txt(a - 12, y(v) + 4, tick(v), 'end'),
        )
      if (!points) {
        let skip = Math.max(1, Math.ceil(n / Math.max(2, (b - a) / 66)))
        labels.forEach((l, i) => {
          if (i % skip === 0) svg.push(txt(x(i), H - 6, short(l).slice(0, 13)))
        })
      }
    }
    if (points) {
      const x0 = points.reduce((m, p) => Math.min(m, p[0]), Infinity),
        x1 = points.reduce((m, p) => Math.max(m, p[0]), -Infinity)
      svg.push(txt(a, H - 6, compact(x0)), txt(b, H - 6, compact(x1)))
      points
        .slice(0, 15000)
        .forEach(([v, w]) =>
          svg.push(
            `<circle cx="${a + ((b - a) * (v - x0)) / (x1 - x0 || 1)}" cy="${y(w)}" r="3.5" fill="${c.color}" opacity=".65"><title>${v}, ${w}</title></circle>`,
          ),
        )
    } else
      series.forEach((u, j) => {
        if (line) {
          const segments = []
          let segment
          u.values.forEach((v, i) => {
            if (v == null) return
            let p = x(i),
              q = y(v),
              prev = u.values[i - 1]
            if (prev == null) {
              segment = { start: i, end: i, path: `M${p},${q}` }
              segments.push(segment)
            } else {
              let dx = (p - x(i - 1)) * 0.4
              segment.path += `C${x(i - 1) + dx},${y(prev)} ${p - dx},${q} ${p},${q}`
              segment.end = i
            }
          })
          if (!segments.length) return
          const path = segments.map((part) => part.path).join(' ')
          if (c.type === 'area' && !u.dashed) {
            const area = segments
              .map(
                (part) =>
                  `${part.path}L${x(part.end)} ${bot}L${x(part.start)} ${bot}Z`,
              )
              .join(' ')
            svg.push(
              `<defs><linearGradient id="g${id}${j}" x2="0" y2="1"><stop stop-color="${u.color}" stop-opacity=".30"/><stop offset="1" stop-color="${u.color}" stop-opacity=".01"/></linearGradient></defs><path d="${area}" fill="url(#g${id}${j})"/>`,
            )
          }
          svg.push(
            `<path d="${path}" fill="none" stroke="${u.color}" stroke-width="${spark ? 2 : u.dashed ? 2.2 : 3}" stroke-linecap="round" ${u.dashed ? 'stroke-dasharray="6 6"' : ''}/>`,
          )
          if (!spark)
            u.values.forEach((v, i) => {
              if (v != null)
                svg.push(
                  `<circle data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="${n === 1 ? 4 : 7}" fill="${u.color}" opacity="${n === 1 ? 1 : 0}">${tip(i, u)}</circle>`,
                )
            })
        } else {
          let stack = c.type === 'stack',
            cnt = stack ? 1 : series.length,
            w = Math.min(52, ((b - a) / n) * 0.69) / cnt
          u.values.forEach((v, i) => {
            if (v == null) return
            const base = stack
              ? series.slice(0, j).reduce((a, t) => a + (t.values[i] ?? 0), 0)
              : 0
            svg.push(
              rounded(
                x(i) - (w * cnt) / 2 + (stack ? 0 : j * w),
                Math.min(y(base), y(v + base)),
                w,
                Math.abs(y(base) - y(v + base)),
                u.color,
                i,
                tip(i, u),
              ),
            )
          })
        }
      })
  }
  el.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${svg.join('')}</svg>`
  el.querySelector('svg').onclick = (e) => {
    if (e.target.hasAttribute('data-i')) click(+e.target.dataset.i)
  }
  let observer = new ResizeObserver(() => {
    if (
      el.isConnected &&
      (Math.abs(el.clientWidth - W) > 1 || Math.abs(el.clientHeight - H) > 1)
    ) {
      observer.disconnect()
      fallback(el, c, d, spark, click, short, tick)
    }
  })
  observer.observe(el)
  liveCharts.set(el, { dispose: () => observer.disconnect(), resize: () => {} })
}
