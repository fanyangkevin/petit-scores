let ctx: AudioContext | null = null
const nodes = new Set<AudioScheduledSourceNode>()
let stopHook: (() => void) | null = null

let fluteWave: PeriodicWave | null = null
let guitarWave: PeriodicWave | null = null
let noiseBuffer: AudioBuffer | null = null

interface SampleBuffer {
  buffer: AudioBuffer
  root: number
}

// 竖笛七音（C4–B4）各自独立采样，运行时 playbackRate 恒为 1，不再现场降调。
// E4 / A4 为原生 CC0 真实笛子采样；C4 / D4 / F4 由 E4、G4 / B4 由 A4 经
// Rubber Band 保留共振峰移调（-F -3 引擎）得到，避免低音区降调后发闷、失去笛子音色。
const FLUTE_SAMPLES: { file: string; root: number }[] = [
  { file: 'flute-c4.mp3', root: 261.63 },
  { file: 'flute-d4.mp3', root: 293.66 },
  { file: 'flute-e4.mp3', root: 329.63 },
  { file: 'flute-f4.mp3', root: 349.23 },
  { file: 'flute-g4.mp3', root: 392.0 },
  { file: 'flute-a4.mp3', root: 440.0 },
  { file: 'flute-b4.mp3', root: 493.88 },
]
let fluteSamples: SampleBuffer[] = []
let samplePromise: Promise<void> | null = null

/** 创建 / 获取 AudioContext，但不主动 resume（可在无用户手势时用于解码采样） */
function getContext(): AudioContext {
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
  }
  return ctx
}

/** 确保 AudioContext 存在并尝试恢复运行；在用户手势中调用效果最好 */
export function ensureAudio(): AudioContext {
  const audio = getContext()
  if (audio.state === 'suspended') void audio.resume()
  return audio
}

/** 首次用户手势时解锁音频（移动端浏览器要求在用户手势内 resume） */
export function unlockAudio(): void {
  ensureAudio()
}

/** 当前音频时钟（秒），用于绝对时间调度与音画同步 */
export function audioTime(): number {
  return ensureAudio().currentTime
}

/** 预加载真实笛子采样（VSCO-2 CE，CC0）；失败时退回合成音色 */
export function preloadAudioSamples(): Promise<void> {
  if (samplePromise) return samplePromise
  const audio = getContext()
  const base = import.meta.env.BASE_URL || '/'
  samplePromise = Promise.all(
    FLUTE_SAMPLES.map(async (item) => {
      const res = await fetch(base + 'audio/' + item.file)
      if (!res.ok) throw new Error('sample load failed: ' + item.file)
      const data = await res.arrayBuffer()
      const buffer = await audio.decodeAudioData(data)
      return { buffer, root: item.root }
    }),
  )
    .then((list) => {
      fluteSamples = list
    })
    .catch(() => {
      fluteSamples = []
    })
  return samplePromise
}

export type Timbre = 'flute' | 'guitar'

function getFluteWave(audio: AudioContext): PeriodicWave {
  if (!fluteWave) {
    const real = new Float32Array([0, 0, 0, 0, 0, 0, 0])
    // 竖笛音色：基音为主，少量二、三次谐波，避免方波 / 三角波的 8-bit 感
    const imag = new Float32Array([0, 1, 0.22, 0.09, 0.045, 0.02, 0.01])
    fluteWave = audio.createPeriodicWave(real, imag)
  }
  return fluteWave
}

function getGuitarWave(audio: AudioContext): PeriodicWave {
  if (!guitarWave) {
    const real = new Float32Array([0, 0, 0, 0, 0, 0, 0])
    const imag = new Float32Array([0, 1, 0.5, 0.28, 0.16, 0.09, 0.05])
    guitarWave = audio.createPeriodicWave(real, imag)
  }
  return guitarWave
}

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    const length = Math.max(1, Math.floor(audio.sampleRate * 0.25))
    const buffer = audio.createBuffer(1, length, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1
    }
    noiseBuffer = buffer
  }
  return noiseBuffer
}

/** 记录发声节点，结束后自动移出集合，避免长时间试音累积已结束的节点 */
function track<T extends AudioScheduledSourceNode>(node: T): T {
  nodes.add(node)
  node.addEventListener('ended', () => nodes.delete(node), { once: true })
  return node
}

export function registerStopHook(fn: () => void): void {
  stopHook = fn
}

export function stopAll(): void {
  for (const node of nodes) {
    try {
      node.stop()
    } catch {
      /* 已经停止的节点忽略 */
    }
  }
  nodes.clear()
  if (stopHook) {
    const hook = stopHook
    stopHook = null
    hook()
  }
}

function scheduleFluteSample(
  audio: AudioContext,
  freq: number,
  durMs: number,
  t0: number,
  gainPeak: number,
): boolean {
  if (!fluteSamples.length) return false
  let best = fluteSamples[0]
  let bestDist = Math.abs(Math.log(freq / best.root))
  for (let i = 1; i < fluteSamples.length; i += 1) {
    const sample = fluteSamples[i]
    const dist = Math.abs(Math.log(freq / sample.root))
    if (dist < bestDist) {
      best = sample
      bestDist = dist
    }
  }
  const dur = Math.max(durMs / 1000, 0.06)
  const rate = freq / best.root
  const src = audio.createBufferSource()
  src.buffer = best.buffer
  src.playbackRate.value = rate
  const gain = audio.createGain()
  const end = t0 + dur
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.linearRampToValueAtTime(gainPeak * 1.35, t0 + 0.02)
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.1)
  gain.gain.setValueAtTime(gainPeak, Math.max(t0 + 0.1, end - 0.02))
  gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.16)
  src.connect(gain).connect(audio.destination)
  src.start(t0)
  src.stop(Math.min(end + 0.2, t0 + best.buffer.duration / rate))
  track(src)
  return true
}

function scheduleSynthTone(
  audio: AudioContext,
  freq: number,
  durMs: number,
  t0: number,
  gainPeak: number,
  timbre: Timbre,
): void {
  const dur = Math.max(durMs / 1000, 0.06)

  const osc = audio.createOscillator()
  osc.setPeriodicWave(timbre === 'guitar' ? getGuitarWave(audio) : getFluteWave(audio))
  osc.frequency.value = freq

  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = timbre === 'guitar' ? 2600 : 3200
  filter.Q.value = 0.6

  const gain = audio.createGain()
  if (timbre === 'guitar') {
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008)
    gain.gain.exponentialRampToValueAtTime(gainPeak * 0.45, t0 + Math.min(0.35, dur * 0.5))
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.96 + 0.08)
  } else {
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.045)
    gain.gain.linearRampToValueAtTime(gainPeak * 0.86, t0 + 0.14)
    gain.gain.exponentialRampToValueAtTime(gainPeak * 0.62, Math.max(t0 + 0.16, t0 + dur * 0.85))
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.1)
  }

  osc.connect(filter).connect(gain).connect(audio.destination)
  osc.start(t0)
  osc.stop(t0 + dur + (timbre === 'guitar' ? 0.2 : 0.24))
  track(osc)

  if (timbre === 'flute') {
    // 气息噪声：让起音有竖笛的吹气感，不改变音高
    const noise = audio.createBufferSource()
    noise.buffer = getNoiseBuffer(audio)
    const band = audio.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 2400
    band.Q.value = 0.7
    const noiseGain = audio.createGain()
    const noiseDur = Math.min(0.11, Math.max(0.045, dur * 0.4))
    noiseGain.gain.setValueAtTime(0.0001, t0)
    noiseGain.gain.linearRampToValueAtTime(gainPeak * 0.22, t0 + 0.015)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t0 + noiseDur)
    noise.connect(band).connect(noiseGain).connect(audio.destination)
    noise.start(t0)
    noise.stop(t0 + noiseDur + 0.02)
    track(noise)

    // 长音加轻微颤音，接近游戏里竖笛的柔和延音
    if (dur >= 0.3) {
      const lfo = audio.createOscillator()
      const lfoGain = audio.createGain()
      lfo.frequency.value = 5.1
      lfoGain.gain.value = 5.5
      lfo.connect(lfoGain).connect(osc.detune)
      lfo.start(t0 + 0.1)
      lfo.stop(t0 + dur + 0.2)
      track(lfo)
    }
  }
}

/** 在音频时钟的绝对时间 whenAbs 发声 */
export function playToneAt(
  freq: number,
  durMs: number,
  whenAbs: number,
  gainPeak = 0.18,
  timbre: Timbre = 'flute',
): void {
  const audio = ensureAudio()
  const t0 = Math.max(whenAbs, audio.currentTime)
  if (timbre === 'flute' && scheduleFluteSample(audio, freq, durMs, t0, gainPeak)) return
  scheduleSynthTone(audio, freq, durMs, t0, gainPeak, timbre)
}

export function playTone(
  freq: number,
  durMs: number,
  when = 0,
  gainPeak = 0.18,
  timbre: Timbre = 'flute',
): void {
  const audio = ensureAudio()
  playToneAt(freq, durMs, audio.currentTime + when, gainPeak, timbre)
}

export function playChordAt(
  freqs: number[],
  durMs: number,
  whenAbs: number,
  gainPeak = 0.16,
): void {
  const each = gainPeak / Math.max(1, freqs.length * 0.72)
  freqs.forEach((freq, index) => playToneAt(freq, durMs, whenAbs + index * 0.004, each, 'guitar'))
}

export function playChord(freqs: number[], durMs: number, when = 0, gainPeak = 0.16): void {
  const audio = ensureAudio()
  playChordAt(freqs, durMs, audio.currentTime + when, gainPeak)
}

export function playTickAt(whenAbs: number, gainPeak = 0.014): void {
  const audio = ensureAudio()
  const t0 = Math.max(whenAbs, audio.currentTime)
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.value = 880
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045)
  osc.connect(gain).connect(audio.destination)
  osc.start(t0)
  osc.stop(t0 + 0.06)
  track(osc)
}

export function playTick(when = 0, gainPeak = 0.014): void {
  playTickAt(ensureAudio().currentTime + when, gainPeak)
}
