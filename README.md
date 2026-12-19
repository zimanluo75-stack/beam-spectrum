# Beam Spectrum · 离线振动频谱分析

Compare vibration recordings locally in a modern browser. No server, account, or build step is required. The interface is in Chinese.

![Synthetic two-tone example with a selected time window](preview.png)

## 快速开始

1. 下载并解压 [项目 ZIP](https://github.com/zimanluo75-stack/beam-spectrum/archive/refs/heads/main.zip)，保持文件在同一目录，打开 index.html。
2. 内置示例以 512 Hz 采样。1 到 5 秒之间有两种振动，分别为 18 Hz（幅值 2）和 46 Hz（幅值 0.4）。点击「全段」并与「自动选窗」对照，观察低幅值背景对频谱的影响。
3. 点击「打开 CSV」，选择时间列（秒）和信号列。拖动时域波形可直接计算选区，也可填写起止时间并点击「重新计算」。两端采样点均计入。
4. 点击「保留当前组」后，切换同一文件的信号列可沿用起止时间。打开新文件或更换时间列会重置为全段。最多可将当前组与另外三组叠加。刷新会清空保留组。
5. 图例、基准下拉框与导出 CSV 使用相同的组号，第一组是当前结果。切换或移除组后会重新编号。每组保留自己的频率轴，按 group 和 frequency_Hz 读取。文件名、时间列名与信号名未写入导出文件，请另行记录。

请使用单位一致的信号。窗长不同会影响频率分辨率，比较峰值时尽量保持相近的分析时长。

## Input

Open index.html, load a CSV, select time and signal, then drag across the waveform. Pin a spectrum with 保留当前组 before switching files. Export with 导出频谱 CSV.

Use unique headers and at least 16 finite samples. Fields may be enclosed in double quotes. Inside a quoted field, write a literal double quote twice. Each record must fit on one line. Time in seconds must increase strictly. The FFT accepts sampling intervals within 1% of their mean. Example excerpt follows.

    time_s,beam_a
    0,0
    0.002,0.52
    0.004,0.91

支持用双引号包住数值或含逗号的表头，例如 `"时间","加速度, X"`。每条记录占一行。时间列或信号列有空值、非数值时，页面会提示首个出错的行号和列名。未选中的列可以留空，但每行列数须与表头一致。

## 自动选窗的边界

至少需要 384 点。算法将记录分成 12 至 23 个等长完整块，忽略末尾不足一块的部分。每块长度取不超过总点数除以 12 的最大 2 的幂。

- 候选块主峰至少位于第 3 个非零频点，峰值及相邻两点占总谱幅值平方和的 65% 以上，去均值后绝对峰值不超过 3 倍 RMS。
- 从前往后寻找至少 3 个连续候选块。首块 RMS 至少达到所有候选块最大 RMS 的一半。后续各块相对首块的 RMS 偏差不超过 25%，主峰位置相差不超过一个频点。
- 选窗只参考当前信号。低频、多模态、变速和短时振动可能漏选。算法无法识别设备保护状态。请结合原始波形和试验记录复核，必要时手动覆盖建议。

## Spectrum and tests

Subtract the mean, apply a symmetric Hann window, zero-pad to the next power of two and compute a radix-2 FFT. Divide magnitudes by the window sum and double interior bins. The chart and peak search exclude DC. CSV includes DC. Amplitude is peak, not RMS. Off-bin peaks may be underestimated. Zero padding does not improve physical resolution.

Run **node test.js** with Node 22 or later. Checks cover synthetic tones, DC, invalid sampling, CSV input and window selection. No experimental measurements are included.

## License

[MIT](LICENSE)

## 抑振前后对比

先为抑振前的数据选窗并点击「保留当前组」，再载入抑振后的数据或选取另一段时间。在「抑振前」下拉框中选择基准组，当前组代表抑振后。图中的圆点标注当前组的非零频率主峰。

- 每组 RMS 使用选区内去均值后的全部样本计算，不加 Hann 窗。频谱上的单个峰值不能替代这个指标。
- 衰减率 = (1 − 后 RMS / 前 RMS) × 100%，衰减量 = 20 log₁₀(前 RMS / 后 RMS) dB。振幅减半对应 50% 和约 6.02 dB。负值表示增强。
- 基准为零时比值无定义。基准非零、当前为零时显示 100% 和 ∞ dB，表示所选数字信号没有交流分量。
- 比较前请确认测点、信号单位、传感器增益、测量带宽与激励条件一致。软件无法自动判断工况是否可比。

For an optional browser regression test, install Python Playwright and Chromium (python -m pip install playwright, then python -m playwright install chromium). Run python browser_test.py from the repository root. Set BROWSER_CHANNEL to msedge to use an installed Edge browser.
