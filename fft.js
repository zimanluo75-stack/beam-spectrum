function spectrum(t, y) {
  const n = t.length,
    dt = (t[n - 1] - t[0]) / (n - 1)
  if (
    n < 16 ||
    n !== y.length ||
    !t.every(Number.isFinite) ||
    !y.every(Number.isFinite) ||
    !(dt > 0) ||
    t.some((v, i) => i && Math.abs((v - t[i - 1]) / dt - 1) > 0.01)
  )
    throw Error('至少需要 16 个有效点，时间递增且采样间隔偏差不超过 1%')
  const N = 2 ** Math.ceil(Math.log2(n)),
    a = new Float64Array(N),
    b = new Float64Array(N)
  // Center relative to the first sample to keep constant decimals exactly zero.
  const mean = y[0] + y.reduce((s, v) => s + (v - y[0]), 0) / n
  const rms = Math.sqrt(y.reduce((s, v) => s + (v - mean) ** 2, 0) / n)
  let sum = 0
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))
    sum += w
    a[i] = (y[i] - mean) * w
  }
  for (let i = 1, j = 0; i < N; i++) {
    let k = N >> 1
    for (; j & k; k >>= 1) j ^= k
    j ^= k
    if (i < j) [a[i], a[j]] = [a[j], a[i]]
  }
  for (let m = 2; m <= N; m *= 2) {
    for (let j = 0; j < m / 2; j++) {
      const c = Math.cos((-2 * Math.PI * j) / m),
        s = Math.sin((-2 * Math.PI * j) / m)
      for (let i = j; i < N; i += m) {
        const k = i + m / 2,
          u = a[k] * c - b[k] * s,
          v = a[k] * s + b[k] * c
        a[k] = a[i] - u
        b[k] = b[i] - v
        a[i] += u
        b[i] += v
      }
    }
  }
  const amp = Array.from(
    { length: N / 2 + 1 },
    (_, i) => (Math.hypot(a[i], b[i]) * (i && i < N / 2 ? 2 : 1)) / sum,
  )
  const peak = amp.reduce((best, v, i) => (i && v > amp[best] ? i : best), 1)
  return { rms, amp, df: 1 / (dt * N), peak }
}
if (typeof module !== 'undefined') module.exports = spectrum
