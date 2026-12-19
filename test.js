const fft = require('./fft'),
  assert = require('node:assert/strict')
const t = Array.from({ length: 2048 }, (_, i) => i / 512)
const y = t.map(
  (x) => 10 + 2 * Math.sin(36 * Math.PI * x) + 0.4 * Math.sin(92 * Math.PI * x),
)
const { amp, peak, df } = fft(t, y)
assert.equal(peak * df, 18)
assert.ok(Math.abs(amp[peak] - 2) < 0.00001)
assert.ok(Math.abs(amp[46 / df] - 0.4) < 0.00001)
assert.equal(
  fft(
    t,
    t.map(() => 2),
  ).amp[1],
  0,
)
assert.throws(() => fft(t.with(30, 1), y))
assert.equal(fft(t.slice(1), y.slice(1)).amp.length, 1025)
console.log('Passed', peak * df, amp[peak], amp[46 / df])

const { suggest, parseCSV } = require('./analysis')
const times = Array.from({ length: 4096 }, (_, i) => i / 512)
const burst = times.map((x) =>
  x >= 1 && x < 5 ? Math.sin(36 * Math.PI * x) : 0,
)
assert.deepEqual(suggest(times, burst, fft), [1, 5 - 1 / 512])
assert.throws(() =>
  suggest(
    times,
    burst.map(() => 0),
    fft,
  ),
)
assert.throws(() =>
  suggest(
    times,
    burst.map((_, i) => (i === 1000 ? 100 : 0)),
    fft,
  ),
)
assert.throws(() => suggest(t.slice(0, 128), y.slice(0, 128), fft))
assert.throws(() => parseCSV('t,t\n0,1'))
assert.throws(() => parseCSV('t,a\n0,1,2'))
assert.deepEqual(parseCSV('\uFEFFt,a\r\n0,1\r\n1,2').rows, [
  [0, 1],
  [1, 2],
])
assert.ok(Number.isNaN(parseCSV('t,a\n0,').rows[0][1]))
assert.deepEqual(
  parseCSV('\uFEFF"t","beam, ""X"""\r\n"0","-1.25e-3"\r\n1, "2"'),
  { names: ['t', 'beam, "X"'], rows: [[0, -0.00125], [1, 2]], firstRow: 2 },
)
assert.equal(parseCSV('\n\nt,a\n0,1').firstRow, 4)
assert.throws(() => parseCSV('\nt,a\n0,1,2'), /第 3 行/)
assert.ok(Number.isNaN(parseCSV('t,a\n0,""').rows[0][1]))
assert.throws(() => parseCSV('t,"t"\n0,1'), /表头/)
for (const row of ['0,"1', '0,"1"x', '0,1"2'])
  assert.throws(() => parseCSV('t,a\n0,1\n' + row), /第 3 行.*引号/)
console.log('Window selection and CSV checks passed')

const { attenuation } = require('./analysis')
const before = fft(
  t,
  t.map((x) => 3 + 2 * Math.sin(36 * Math.PI * x)),
).rms
const after = fft(
  t,
  t.map((x) => -10 + Math.sin(36 * Math.PI * x)),
).rms
assert.ok(Math.abs(before - Math.SQRT2) < 1e-10)
assert.ok(Math.abs(attenuation(before, after).percent - 50) < 1e-10)
assert.ok(Math.abs(attenuation(before, after).db - 6.02059991328) < 1e-9)
assert.equal(attenuation(1, 2).percent, -100)
assert.equal(attenuation(1, 0).db, Infinity)
assert.equal(attenuation(0, 1), null)
assert.equal(
  fft(
    t,
    t.map(() => 0.1),
  ).rms,
  0,
)
console.log('AC RMS and attenuation passed')
