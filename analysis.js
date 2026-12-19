// Records occupy one line. Match at the current offset so broken quotes
// cannot silently shift subsequent channels into the wrong columns.
function csvFields(line, row) {
  if (!line.includes('"')) return line.split(',')
  const field = /(?:[ \t]*"((?:[^"]|"")*)"[ \t]*|([^",]*))(,|$)/y
  const result = []
  while (true) {
    const match = field.exec(line)
    if (!match) throw Error('第 ' + row + ' 行引号格式错误')
    const [, quoted, plain, separator] = match
    result.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'))
    if (!separator) return result
  }
}

function parseCSV(text) {
  const lines = text.trimEnd().replace(/^\uFEFF/, '').split(/\r?\n/)
  const header = Math.max(0, lines.findIndex((line) => line.trim()))
  const names = csvFields(lines[header], header + 1).map((s) => s.trim())
  if (
    names.length < 2 ||
    names.some((n) => !n) ||
    new Set(names).size !== names.length
  )
    throw Error('需要至少两个名称不同的表头')
  const firstRow = header + 2
  const rows = lines.slice(header + 1).map((line, i) => {
    const fields = csvFields(line, firstRow + i)
    if (fields.length !== names.length)
      throw Error('第 ' + (firstRow + i) + ' 行列数不符')
    return fields.map((s) => (s.trim() ? Number(s) : NaN))
  })
  return { names, rows, firstRow }
}

// Find a contiguous run of strong, narrow-band blocks with similar amplitude.
function suggest(t, y, fft) {
  const size = 2 ** Math.floor(Math.log2(t.length / 12))
  if (size < 32) throw Error('自动选窗至少需要 384 点')
  const blocks = []
  for (let i = 0; i + size <= t.length; i += size) {
    const v = y.slice(i, i + size),
      mean = v.reduce((s, x) => s + x, 0) / size
    const ac = v.map((x) => x - mean)
    const rms = Math.sqrt(ac.reduce((s, x) => s + x * x, 0) / size)
    const { amp, peak } = fft(t.slice(i, i + size), v)
    const power = (a) => a.reduce((s, x) => s + x * x, 0)
    const clean =
      peak >= 3 &&
      amp[peak] > 0 &&
      ac.every((x) => Math.abs(x) <= 3 * rms) &&
      power(amp.slice(peak - 1, peak + 2)) > 0.65 * power(amp)
    blocks.push({ rms, peak, clean })
  }
  const ref = Math.max(0, ...blocks.filter((b) => b.clean).map((b) => b.rms))
  for (let i = 0; i < blocks.length; i++) {
    const a = blocks[i]
    if (!a.clean || a.rms < 0.5 * ref) continue
    let j = i
    while (j < blocks.length) {
      const b = blocks[j]
      if (
        !b.clean ||
        Math.abs(b.peak - a.peak) > 1 ||
        Math.abs(b.rms / a.rms - 1) > 0.25
      )
        break
      j++
    }
    if (j - i >= 3) return [t[i * size], t[j * size - 1]]
  }
  throw Error('未找到连续稳定的强振动，请手动选窗')
}
function attenuation(before, after) {
  if (!(before > 0) || !(after >= 0) || !Number.isFinite(before + after))
    return null
  return {
    percent: 100 * (1 - after / before),
    db: 20 * Math.log10(before / after),
  }
}
if (typeof module !== 'undefined')
  module.exports = { parseCSV, suggest, attenuation }
