const $ = (id) => document.getElementById(id)
const colors = ['#00786c', '#bb5019', '#614cb6', '#2161ae']
const fmt = (x) => String(+x.toPrecision(6))
let data,
  t = [],
  y = [],
  hasRange = false,
  current = null,
  pinned = [],
  drag = null
const left = 72,
  right = 22

function chart(id, series, x0, x1, min, max, shade) {
  const canvas = $(id),
    w = canvas.clientWidth,
    h = canvas.clientHeight
  const ratio = window.devicePixelRatio || 1
  canvas.width = w * ratio
  canvas.height = h * ratio
  const ctx = canvas.getContext('2d')
  ctx.scale(ratio, ratio)
  if (!series.length) return
  const X = (x) => left + ((x - x0) / (x1 - x0)) * (w - left - right)
  const Y = (y) => 12 + ((max - y) / (max - min)) * (h - 42)
  ctx.font = '12px system-ui'
  ctx.fillStyle = '#526a7d'
  ctx.textAlign = 'right'
  for (let i = 0; i <= 4; i++) {
    const value = min + ((max - min) * i) / 4
    ctx.fillText(fmt(value), left - 8, Y(value) + 4, left - 10)
    ctx.fillStyle = '#dae5eb'
    ctx.fillRect(left, Y(value), w - left - right, 1)
    ctx.fillStyle = '#526a7d'
  }
  const ticks = Math.max(2, Math.floor((w - left - right) / 110))
  for (let i = 0; i <= ticks; i++) {
    const v = x0 + ((x1 - x0) * i) / ticks
    ctx.textAlign = i === ticks ? 'right' : 'center'
    ctx.fillText(fmt(v), X(v), h - 7, 85)
  }
  if (shade) {
    ctx.fillStyle = '#0098821a'
    ctx.fillRect(X(shade[0]), 12, X(shade[1]) - X(shade[0]), h - 42)
  }
  series.forEach(({ values, x, first = 0 }, k) => {
    ctx.strokeStyle = colors[k]
    ctx.lineWidth = 1.6
    ctx.beginPath()
    for (let i = first; i < values.length; i++)
      ctx.lineTo(X(x(i)), Y(values[i]))
    ctx.stroke()
    if (id === 'plot' && k === 0 && current && values[current.peak] > 0) {
      const hz = x(current.peak),
        px = X(hz),
        py = Y(values[current.peak])
      ctx.fillStyle = colors[0]
      ctx.beginPath()
      ctx.arc(px, py, 4, 0, 2 * Math.PI)
      ctx.fill()
      const sign = px > w / 2 ? -1 : 1
      ctx.textAlign = sign === 1 ? 'left' : 'right'
      ctx.fillText(
        fmt(hz) + ' Hz',
        px + sign * 9,
        Math.max(12, py - 6),
        Math.max(20, (w - left - right) / 2 - 8),
      )
    }
  })
}
function drawWave(shade) {
  if (!t.length) return chart('wave', [])
  let lo = Infinity,
    hi = -Infinity
  for (const v of y) {
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  const pad = (hi - lo) * 0.06 || 1
  chart(
    'wave',
    [{ values: y, x: (i) => t[i] }],
    t[0],
    t.at(-1),
    lo - pad,
    hi + pad,
    shade,
  )
}
function same(g) {
  return (
    current &&
    g.source === current.source &&
    g.timeColumn === current.timeColumn &&
    g.signalColumn === current.signalColumn &&
    g.start === current.start &&
    g.end === current.end
  )
}
function groups() {
  return current ? [current, ...pinned.filter((g) => !same(g))] : pinned
}
function compareGroups() {
  const options = pinned.filter((g) => !same(g))
  $('compare').hidden = !current || !options.length
  $('change').textContent = ''
  if ($('compare').hidden) return
  const select = $('baseline')
  const previous = select.value
  select.replaceChildren(
    ...options.map(
      (g, i) =>
        new Option(
          '第 ' + (i + 2) + ' 组 · ' + g.name + ' · ' +
            fmt(g.start) + '–' + fmt(g.end) + ' s',
          g.id,
        ),
    ),
  )
  if (options.some((g) => String(g.id) === previous)) select.value = previous
  const ref = options[select.selectedIndex]
  const delta = attenuation(ref.rms, current.rms)
  const note =
    Math.abs(ref.fs / current.fs - 1) > 0.01 ? ' · 采样率不同，请核对带宽' : ''
  $('change').textContent = delta
    ? '当前相对基准衰减 ' +
      fmt(delta.percent) +
      '% · ' +
      (current.rms === 0 ? '∞' : fmt(delta.db)) +
      ' dB' +
      note
    : '基准 RMS 为零或数值无效，无法计算'
}
let nextId = 0
$('baseline').onchange = compareGroups
function render() {
  compareGroups()
  drawWave(current && [current.start, current.end])
  const all = groups()
  chart(
    'plot',
    all.map((g) => ({ values: g.amp, x: (i) => i * g.df, first: 1 })),
    0,
    Math.max(...all.map((g) => g.df * (g.amp.length - 1))),
    0,
    Math.max(...all.map((g) => g.amp[g.peak])) * 1.1 || 1,
  )
  $('groups').replaceChildren()
  all.forEach((g, i) => {
    const row = document.createElement('article'),
      label = document.createElement('strong')
    label.style.color = colors[i]
    label.textContent =
      (current ? '第 ' + (i + 1) + ' 组' + (i ? '' : '（当前）') : '已保留') +
      ' · ' + g.name
    const peak = g.amp[g.peak]
      ? fmt(g.peak * g.df) + ' Hz　幅值 ' + fmt(g.amp[g.peak])
      : '无交流分量'
    row.append(
      label,
      fmt(g.start) + ' – ' + fmt(g.end) + ' s　' + peak + '　RMS ' + fmt(g.rms),
    )
    if (g !== current || pinned.some(same)) {
      const remove = document.createElement('button')
      remove.textContent = g === current ? '取消保留' : '移除'
      remove.onclick = () => {
        pinned = pinned.filter((p) => (g === current ? !same(p) : p !== g))
        render()
      }
      row.append(remove)
    }
    $('groups').append(row)
  })
  $('result').textContent = current
    ? current.n +
      ' 点 · 采样率 ' +
      fmt(current.fs) +
      ' Hz · 频点间隔 ' +
      fmt(current.df) +
      ' Hz'
    : ''
  $('save').disabled = !current
  $('pin').disabled = !current || pinned.length >= 3 || pinned.some(same)
  for (const id of ['start', 'end', 'run', 'auto', 'full'])
    $(id).disabled = !t.length
}
function fail(e) {
  current = null
  $('status').textContent = e.message
  render()
}
function run(note = '') {
  try {
    const a = $('start').valueAsNumber,
      b = $('end').valueAsNumber
    if (!(a < b)) throw Error('请输入起点和终点，终点须大于起点')
    const i = t.findIndex((x) => x >= a),
      j = t.findLastIndex((x) => x <= b)
    if (i < 0 || j - i < 15) throw Error('选区至少需要 16 个采样点')
    const spec = spectrum(t.slice(i, j + 1), y.slice(i, j + 1))
    current = {
      ...spec,
      source: data.id,
      timeColumn: $('time').value,
      signalColumn: $('signal').value,
      name: `${data.name} / ${data.names[$('signal').value]}（时间 ${data.names[$('time').value]}）`,
      start: t[i],
      end: t[j],
      n: j - i + 1,
      fs: (j - i) / (t[j] - t[i]),
    }
    $('status').textContent =
      note || '浅绿色为分析区间。保留对比前请确认各信号单位一致。'
    render()
  } catch (e) {
    fail(e)
  }
}
function selectRange(a, b, note) {
  $('start').value = a
  $('end').value = b
  run(note)
}
function columns(resetRange) {
  t = []
  y = []
  drag = null
  if (resetRange) {
    hasRange = false
    $('start').value = $('end').value = ''
  }
  try {
    const i = +$('time').value,
      j = +$('signal').value
    if (i === j) throw Error('时间和信号请选择不同的列')
    if (data.rows.length < 16) throw Error('至少需要 16 个采样点')
    const times = [],
      values = []
    for (const [k, row] of data.rows.entries()) {
      if (!Number.isFinite(row[i]) || !Number.isFinite(row[j])) {
        const column = Number.isFinite(row[i]) ? j : i
        throw Error(`第 ${data.firstRow + k} 行「${data.names[column]}」缺少有效数值`)
      }
      if (k && row[i] <= times[k - 1])
        throw Error('第 ' + (data.firstRow + k) + ' 行时间未严格递增，请检查时间列')
      times.push(row[i])
      values.push(row[j])
    }
    t = times
    y = values
    if (hasRange) run('已沿用原分析区间。点击「全段」可重新选取全部数据。')
    else {
      hasRange = true
      selectRange(t[0], t.at(-1))
    }
  } catch (e) {
    fail(e)
  }
}
function load(name, text) {
  try {
    data = { ...parseCSV(text), id: Symbol(), name }
    $('name').textContent = name
    for (const id of ['time', 'signal'])
      $(id).replaceChildren(...data.names.map((v, i) => new Option(v, i)))
    $('signal').selectedIndex = Math.max(1, data.names.indexOf('beam_a'))
    columns(true)
  } catch (e) {
    $('status').textContent = '未加载 ' + name + '，仍显示原数据。' + e.message
  }
}
$('open').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (file) load(file.name, await file.text())
  e.target.value = ''
}
$('run').onclick = () => run()
$('full').onclick = () => selectRange(t[0], t.at(-1))
$('auto').onclick = () => {
  try {
    selectRange(
      ...suggest(t, y, spectrum),
      '建议区间，请核对冲击、衰减和保护状态后再采用。',
    )
  } catch (e) {
    $('status').textContent = e.message + '。选区未改变。'
  }
}
$('time').onchange = () => columns(true)
$('signal').onchange = () => columns(false)
for (const id of ['start', 'end'])
  $(id).oninput = () => fail(Error('参数已变更，请重新计算'))
$('pin').onclick = () => {
  pinned.push({ ...current, id: ++nextId })
  current = { ...current }
  render()
}
$('save').onclick = () => {
  const lines = ['group,start_s,end_s,frequency_Hz,amplitude']
  groups().forEach((g, k) =>
    g.amp.forEach((v, i) =>
      lines.push([k + 1, g.start, g.end, i * g.df, v].join(',')),
    ),
  )
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([lines.join('\n')], { type: 'text/csv' }),
  )
  a.download = 'spectrum.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const wave = $('wave')
function timeAt(e) {
  const f =
    (e.clientX - wave.getBoundingClientRect().left - left) /
    (wave.clientWidth - left - right)
  return t[0] + Math.max(0, Math.min(1, f)) * (t.at(-1) - t[0])
}
wave.onpointerdown = (e) => {
  if (!t.length) return
  wave.setPointerCapture(e.pointerId)
  drag = timeAt(e)
}
wave.onpointermove = (e) => {
  if (drag !== null) drawWave([drag, timeAt(e)])
}
wave.onpointercancel = () => {
  drag = null
  render()
}
wave.onpointerup = (e) => {
  if (drag === null) return
  const a = drag,
    b = timeAt(e)
  drag = null
  if (a !== b) selectRange(Math.min(a, b), Math.max(a, b))
  else render()
}
window.onresize = render
$('demo').onclick = () =>
  load(
    'demo.csv',
    't,beam_a\n' +
      Array.from({ length: 4096 }, (_, i) => {
        const x = i / 512,
          scale = x >= 1 && x < 5 ? 1 : 0.05
        return [
          x,
          scale *
            (2 * Math.sin(2 * Math.PI * 18 * x) +
              0.4 * Math.sin(2 * Math.PI * 46 * x)),
        ]
      }).join('\n'),
  )
$('demo').click()
$('auto').click()
