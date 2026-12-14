# Beam Spectrum | 振动频谱分析

Open index.html in a modern browser with fft.js beside it. No installation, network connection or upload is required. The built-in synthetic example has an 18 Hz tone of amplitude 2 and a 46 Hz tone of amplitude 0.4.

打开 index.html，选择 CSV、时间列和信号列，按需填写起止秒数，点击计算频谱。导出的幅值与输入信号单位一致。

## Input
Plain comma-separated numeric data with one header row and no quoted fields. Select at least 16 rows. Time must increase in seconds with intervals within 1% of their mean. Example excerpt:

    time_s,beam_a
    0,0
    0.002,0.52
    0.004,0.91

## Method and limits
Subtract the mean, apply a symmetric Hann window, zero-pad to the next power of two and compute a radix-2 FFT. Divide magnitudes by the window sum and double interior bins. The chart and peak search exclude DC. CSV includes DC. Peak amplitude is not RMS. Off-bin tones can be underestimated. Zero padding does not improve physical resolution. Inspect stationarity before interpreting a peak.

## Tests
Run node test.js with Node 22 or later. Tests use synthetic data only.
