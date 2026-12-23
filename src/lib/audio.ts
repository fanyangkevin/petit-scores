let ctx: AudioContext | null = null
let nodes: AudioScheduledSourceNode[] = []
let stopHook: (() => void) | null = null

let fluteWave: PeriodicWave | null = null
let guitarWave: PeriodicWave | null = null
let noiseBuffer: AudioBuffer | null = null

interface SampleBuffer {
  buffer: AudioBuffer
  root: number
}

// 低音区（C4 / D4）使用 E4 采样降调得到，保证与中高音区是同一支笛子的音色
const FLUTE_SAMPLES: { file: string; root: number }[] = [
  { file: 'flute-e4.mp3', root: 329.63 },
  { file: 'flute-a4.mp3', root: 440.0 },
]
let fluteSamples: SampleBuffer[] = []
let samplePromise: Promise<void> | null = null

/** 预加载真实笛子采样（VSCO-2 CE，CC0）；失败时退回合成音色 */
export function preloadAudioSamples(): Promise<void> {
  if (samplePromise) return samplePromise
  const audio = ensureAudio()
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

export function ensureAudio(): AudioContext {
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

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

export function registerStopHook(fn: () => void): void {
  stopHook = fn
}

export function stopAll(): void {
  nodes.forEach((node) => {
    try {
      node.stop()
    } catch {
      /* 已经停止的节点忽略 */
    }
  })
  nodes = []
  if (stopHook) {
    stopHook()
    stopHook = null
  }
}

function playFluteSample(freq: number, durMs: number, when: number, gainPeak: number): boolean {
  if (!fluteSamples.length) return false
  let best = fluteSamples[0]
  let bestDist = Math.abs(Math.log(freq / best.root))
  for (const sample of fluteSamples.slice(1)) {
    const dist = Math.abs(Math.log(freq / sample.root))
    if (dist < bestDist) {
      best = sample
      bestDist = dist
    }
  }
  const audio = ensureAudio()
  const t0 = audio.currentTime + when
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
  nodes.push(src)
  return true
}

export function playTone(
  freq: number,
  durMs: number,
  when = 0,
  gainPeak = 0.18,
  timbre: Timbre = 'flute',
): void {
  if (timbre === 'flute' && playFluteSample(freq, durMs, when, gainPeak)) return
  const audio = ensureAudio()
  const t0 = audio.currentTime + when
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
  nodes.push(osc)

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
    nodes.push(noise)

    // 长音加轻微颤音，接近游戏里竖笛的柔和延音
    if (dur >= 0.3) {
      const lfo = audio.createOscillator()
      const lfoGain = audio.createGain()
      lfo.frequency.value = 5.1
      lfoGain.gain.value = 5.5
      lfo.connect(lfoGain).connect(osc.detune)
      lfo.start(t0 + 0.1)
      lfo.stop(t0 + dur + 0.2)
      nodes.push(lfo)
    }
  }
}

export function playChord(freqs: number[], durMs: number, when = 0, gainPeak = 0.16): void {
  const each = gainPeak / Math.max(1, freqs.length * 0.72)
  freqs.forEach((freq, index) => playTone(freq, durMs, when + index * 0.004, each, 'guitar'))
}

export function playTick(when = 0, gainPeak = 0.014): void {
  const audio = ensureAudio()
  const t0 = audio.currentTime + when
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
  nodes.push(osc)
}
