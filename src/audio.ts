import type { RiverFlight } from './river-flight.ts'

const HARBOUR_MELODY = [
  [0, 62, 1.15], [1.5, 69, 0.7], [2.5, 71, 1.25], [4.2, 66, 1.2],
  [6.3, 64, 0.8], [7.3, 66, 0.85], [8.5, 69, 1.7], [11.2, 62, 1.8],
] as const
const HARBOUR_CHORDS = [
  [0, 50, 2.75], [0.32, 57, 2.3], [3.9, 54, 2.6], [4.2, 61, 2.1],
  [7.5, 55, 2.3], [7.9, 62, 2.3], [11, 50, 2.9], [11.4, 57, 2.8],
] as const
const RIVER_MELODY = [
  [0.6, 57, 1.3], [2.4, 64, 1.6], [5.2, 62, 1.2], [6.7, 69, 1.6],
  [10.1, 64, 1.25], [12.7, 57, 1.7], [15.1, 60, 1.25],
] as const
const KYOTO_OPENING = [
  [0, [45, 52, 57, 60, 64], 2.85], [0.26, [69], 1.2], [1.08, [72], 1.3],
  [1.92, [76], 1.45], [2.78, [41, 48, 53, 57, 60], 2.4], [2.95, [74], 1.05],
  [3.56, [72], 1.25], [4.17, [69], 2.65], [4.17, [45, 52, 57, 60, 64], 3.8],
  [7.9, [48, 55, 60, 64], 3.9], [11.4, [45, 52, 57, 60], 4.6],
] as const
const COAST_DRONE = [[1, 45], [5, 52], [10, 48], [15, 43]] as const
const DUNE_AIR = [[0.8, 52], [5.6, 57], [10.3, 59], [14.8, 52]] as const

export class FlightAudio {
  private context?: AudioContext
  private master?: GainNode
  private engine?: OscillatorNode
  private enginePower?: GainNode
  private propeller?: OscillatorNode
  private wind?: GainNode
  private windColor?: BiquadFilterNode
  private riverWater?: GainNode
  private riverRain?: GainNode
  private riverRainColor?: BiquadFilterNode
  private riverPan?: StereoPannerNode
  private enabled = true
  private harbourTime = -0.001
  private riverTime = -0.001
  private riverOpeningTime = -0.001
  private riverLamps = 0
  private riverLantern = false
  private riverBell = false
  private coastTime = -0.001
  private duneTime = -0.001
  private soundedHorn = false

  setEnabled(value: boolean) {
    this.enabled = value
    if (!value && this.context && this.master) {
      this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.12)
    }
  }

  async unlock() {
    if (!this.enabled) return
    try {
      if (!this.context) this.create()
      if (this.context?.state === 'suspended') await this.context.resume()
    } catch {
      // Audio restrictions do not affect flight.
    }
  }

  private create() {
    const audio = new AudioContext()
    this.context = audio
    const master = audio.createGain()
    master.gain.value = 0
    master.connect(audio.destination)
    this.master = master

    const engine = audio.createOscillator()
    const propeller = audio.createOscillator()
    const hum = audio.createGain()
    const secondary = audio.createGain()
    const enginePower = audio.createGain()
    this.enginePower = enginePower
    engine.type = 'triangle'
    propeller.type = 'sine'
    hum.gain.value = 0.14
    secondary.gain.value = 0.11
    engine.connect(hum).connect(enginePower).connect(master)
    propeller.connect(secondary).connect(enginePower)
    engine.start()
    propeller.start()
    this.engine = engine
    this.propeller = propeller

    const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate)
    const noise = buffer.getChannelData(0)
    let brown = 0
    for (let i = 0; i < noise.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * 0.045) / 1.045
      noise[i] = brown * 4
    }
    const air = audio.createBufferSource()
    air.buffer = buffer
    air.loop = true
    this.windColor = audio.createBiquadFilter()
    this.windColor.type = 'lowpass'
    this.wind = audio.createGain()
    air.connect(this.windColor).connect(this.wind).connect(master)
    this.riverWater = audio.createGain()
    this.riverRain = audio.createGain()
    this.riverWater.gain.value = 0
    this.riverRain.gain.value = 0
    this.riverPan = audio.createStereoPanner()
    const waterColor = audio.createBiquadFilter()
    waterColor.type = 'bandpass'
    waterColor.frequency.value = 590
    waterColor.Q.value = 0.42
    this.riverRainColor = audio.createBiquadFilter()
    this.riverRainColor.type = 'bandpass'
    this.riverRainColor.Q.value = 0.55
    air.connect(waterColor).connect(this.riverWater).connect(this.riverPan).connect(master)
    air.connect(this.riverRainColor).connect(this.riverRain).connect(master)
    air.start()
  }

  mix(speed: number, weather: number, flying: boolean, powered = true, kyoto?: { x: number; y: number }) {
    if (!this.context || !this.master) return
    const time = this.context.currentTime
    this.master.gain.setTargetAtTime(this.enabled && flying ? 0.32 : 0, time, 0.15)
    this.enginePower?.gain.setTargetAtTime(powered ? 1 : 0.04, time, 0.22)
    this.engine?.frequency.setTargetAtTime(38 + speed * 0.083, time, 0.19)
    this.propeller?.frequency.setTargetAtTime(20 + speed * 0.025, time, 0.19)
    this.wind?.gain.setTargetAtTime(0.13 + speed * 0.00085 + weather * 0.12, time, 0.23)
    this.windColor?.frequency.setTargetAtTime(355 + speed * 1.5 - weather * 290, time, 0.27)
    const bank = kyoto ? (kyoto.x - (1680 - Math.min(350, kyoto.y * 0.24))) / 1000 : 0
    const water = kyoto ? Math.max(0, 1 - Math.abs(bank) * 0.9) : 0
    this.riverWater?.gain.setTargetAtTime(water * (0.12 + Math.sin(time * 0.8) * 0.025), time, 0.26)
    this.riverPan?.pan.setTargetAtTime(Math.max(-0.72, Math.min(0.72, -bank)), time, 0.24)
    this.riverRain?.gain.setTargetAtTime(kyoto ? weather * (water < 0.5 ? 0.49 : 0.31) : 0, time, 0.22)
    this.riverRainColor?.frequency.setTargetAtTime(water < 0.5 ? 1250 : 2550, time, 0.25)
  }

  resetScore() {
    this.harbourTime = -0.001
    this.riverTime = -0.001
    this.riverOpeningTime = -0.001
    this.riverLamps = 0
    this.riverLantern = false
    this.riverBell = false
    this.coastTime = -0.001
    this.duneTime = -0.001
    this.soundedHorn = false
  }

  dunes(elapsed: number, lift: number, powered: boolean) {
    const from = this.duneTime
    this.duneTime = elapsed
    if (!this.enabled || this.context?.state !== 'running' || !this.master || powered) return
    const offset = Math.floor(elapsed / 19) * 19
    for (const [beat, note] of DUNE_AIR) {
      if (from < offset + beat && offset + beat <= elapsed) this.note(note, 3.3, 0.052 + lift * 0.07, 'sine')
    }
  }

  coast(elapsed: number, weather: number) {
    const from = this.coastTime
    this.coastTime = elapsed
    if (!this.enabled || this.context?.state !== 'running' || !this.master) return
    const offset = Math.floor(elapsed / 20) * 20
    for (const [beat, note] of COAST_DRONE) {
      if (from < offset + beat && offset + beat <= elapsed) this.note(note, 4.2, 0.05 + (1 - weather) * 0.055, 'sine')
    }
  }

  river(elapsed: number, flight: RiverFlight) {
    const from = this.riverTime
    const openingFrom = this.riverOpeningTime
    const newLamp = flight.alleyProgress > this.riverLamps
    const foundLantern = flight.foundLantern && !this.riverLantern
    const heardBell = flight.heardBell && !this.riverBell
    this.riverTime = elapsed
    this.riverOpeningTime = flight.revealTime ?? -0.001
    this.riverLamps = flight.alleyProgress
    this.riverLantern = flight.foundLantern
    this.riverBell = flight.heardBell
    if (!this.enabled || this.context?.state !== 'running' || !this.master) return

    if (newLamp) this.note(67 + flight.alleyProgress * 2, 0.68, 0.095, 'triangle')
    if (foundLantern) {
      this.note(72, 1.2, 0.11, 'sine')
      this.note(84, 0.45, 0.043, 'sine')
    }
    if (heardBell) {
      this.note(48, 4.7, 0.13, 'sine')
      this.note(67, 2.7, 0.07, 'triangle')
      this.note(76, 1.4, 0.032, 'sine')
    }

    if (flight.revealTime === undefined) {
      const offset = Math.floor(elapsed / 19) * 19
      for (const [beat, note, duration] of RIVER_MELODY) {
        if (from < offset + beat && offset + beat <= elapsed) this.note(note, duration, 0.095, 'triangle')
      }
      return
    }

    for (const [beat, chord, duration] of KYOTO_OPENING) {
      if (openingFrom < beat && beat <= flight.revealTime) {
        for (const pitch of chord) {
          this.note(pitch, duration, chord.length === 1 ? 0.16 : 0.055, 'sine')
          this.note(pitch, duration * 0.82, chord.length === 1 ? 0.056 : 0.027, 'triangle')
        }
      }
    }
  }

  riverCrossing(index: number) {
    if (this.enabled && this.context?.state === 'running' && this.master) {
      this.note(index === 1 ? 69 : 74, 1.25, 0.145, 'triangle')
    }
  }

  harbour(elapsed: number, docking: boolean) {
    const from = this.harbourTime
    this.harbourTime = elapsed
    if (!this.enabled || this.context?.state !== 'running' || !this.master) return
    const cycle = 16
    const offset = Math.floor(elapsed / cycle) * cycle
    for (const [beat, note, duration] of HARBOUR_MELODY) {
      if (from < offset + beat && offset + beat <= elapsed) this.note(note, duration, 0.11, 'sine')
    }
    for (const [beat, note, duration] of HARBOUR_CHORDS) {
      if (from < offset + beat && offset + beat <= elapsed) this.note(note, duration, 0.074, 'triangle')
    }
    if (docking && !this.soundedHorn) {
      this.soundedHorn = true
      this.note(42, 1.5, 0.16, 'triangle')
      this.note(54, 0.85, 0.062, 'sine')
    }
  }

  private note(midi: number, duration: number, gain: number, type: OscillatorType) {
    const audio = this.context!
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    const now = audio.currentTime
    oscillator.type = type
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    envelope.gain.setValueAtTime(0.0001, now)
    envelope.gain.exponentialRampToValueAtTime(gain, now + (type === 'sine' ? 0.11 : 0.035))
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    oscillator.connect(envelope).connect(this.master!)
    oscillator.start(now)
    oscillator.stop(now + duration + 0.02)
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
  }

  chime(home: boolean) {
    if (!this.enabled || !this.context || this.context.state !== 'running') return
    const audio = this.context
    const tone = audio.createGain()
    tone.connect(audio.destination)
    const frequencies = home ? [261.63, 392, 523.25] : [440, 659.25]
    let pending = frequencies.length
    frequencies.forEach((pitch, i) => {
      const oscillator = audio.createOscillator()
      const envelope = audio.createGain()
      const time = audio.currentTime + i * 0.15
      oscillator.frequency.value = pitch
      envelope.gain.setValueAtTime(0, time)
      envelope.gain.linearRampToValueAtTime(0.057, time + 0.09)
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + 1.28)
      oscillator.connect(envelope).connect(tone)
      oscillator.start(time)
      oscillator.stop(time + 1.29)
      oscillator.onended = () => {
        oscillator.disconnect()
        envelope.disconnect()
        if (--pending === 0) tone.disconnect()
      }
    })
  }
}
