// The soundtrack. Composed for this game and played live by small synthesised instruments, so it can follow what is happening.
// One tune runs through everything: the town plays it whole, the dungeons only remember pieces of it.
export type Mode = 'town' | 'wild' | 'dungeon' | 'boss' | 'overdue'
export interface Mood { /** Which dungeon. */ area: number; /** 0 quiet to 1 surrounded. For an Overdue, how close it is. */ heat: number; /** People freed minus people taken. */ kind: number; /** Title screen: one lute, nobody else. */ solo: boolean }

const hash = (a: number, b: number) => { let n = Math.imul(a * 374761 + b * 668265 + 1013, 1274126177); n ^= n >>> 15; n = Math.imul(n, 2246822519); return ((n ^ (n >>> 13)) >>> 0) / 4294967296 }
const DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11], FORGE = [0, 1, 4, 5, 7, 8, 10]
/** A scale degree as a frequency. Degree 0 is D4. */
const hz = (scale: number[], deg: number, oct = 0) => { const n = scale.length, o = Math.floor(deg / n); return semi(scale[deg - o * n]! + (o + oct) * 12) }
const semi = (n: number) => 293.665 * Math.pow(2, n / 12)

// The Lanternreach tune, in 6/8. Numbers are scale degrees, a dot holds the note, a dash is a breath.
const tune = (s: string) => s.trim().split(/\s+/).map(x => (x === '.' ? null : x === '-' ? NaN : +x))
const A = tune(`4 . 5 7 . 5   4 . 2 4 . .   3 . 4 5 . 4   2 . 1 0 . .
                4 . 5 7 . 8   9 . 8 7 . 5   4 . 3 2 . 1   0 . . 0 . -`), B = tune(`7 . 8 9 . 8   7 . 5 4 . .   5 . 7 8 . 7   5 . 4 5 . .
                9 . 8 7 . 5   4 . 5 3 . 2   1 . 2 4 . 1   0 . . . . -`)
const CA = [0, 0, 3, 0, 0, 3, 4, 0], CB = [0, 3, 1, 3, 0, 3, 4, 0]
/** How long a note rings before the next one, in steps. */
const held = (t: (number | null)[], i: number) => { let n = 1; while (i + n < t.length && t[i + n] === null) n++; return n }

export class Band {
  ac: BaseAudioContext; out: GainNode; wet: GainNode; private noise: AudioBuffer; private strings = new Map<number, AudioBuffer>()
  constructor(ac: BaseAudioContext, dest: AudioNode, room: AudioNode) {
    this.ac = ac; this.out = ac.createGain(); this.wet = ac.createGain(); this.out.connect(dest); this.out.connect(this.wet).connect(room)
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  private env(t: number, a: number, dur: number, r: number, v: number, to: AudioNode = this.out) { const g = this.ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, Math.max(t + a, t + dur)); g.gain.exponentialRampToValueAtTime(.0001, Math.max(t + a, t + dur) + r); g.connect(to); return g }
  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, cents = 0) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o }
  private filt(type: BiquadFilterType, f: number, q: number, to: AudioNode) { const b = this.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b }
  private hiss(t: number, dur: number, to: AudioNode) { const s = this.ac.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(to); s.start(t, Math.random()); s.stop(t + dur) }
  /** A plucked string. */
  pluck(t: number, f: number, v: number, soft = .5) {
    const key = Math.round(f * 10); let b = this.strings.get(key)
    if (!b) { const sr = this.ac.sampleRate, n = Math.floor(sr * 1.7), p = Math.max(2, Math.round(sr / f)); b = this.ac.createBuffer(1, n, sr); const d = b.getChannelData(0), ring = new Float32Array(p); let last = 0; for (let i = 0; i < p; i++) { last = last * soft + (Math.random() * 2 - 1) * (1 - soft); ring[i] = last } for (let i = 0, j = 0; i < n; i++) { const k = (j + 1) % p; d[i] = ring[j]! * 1.6 * Math.min(1, (n - i) / 3000); ring[j] = (ring[j]! + ring[k]!) * .4985; j = k } this.strings.set(key, b) }
    const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(this.out); s.start(t)
  }
  flute(t: number, f: number, dur: number, v: number) {
    const g = this.env(t, .05, dur * .85, .12, v), end = t + dur + .3, a = this.osc('sine', f, t, end, g), h = this.ac.createGain(); h.gain.value = .22; h.connect(g); const b = this.osc('triangle', f * 2, t, end, h)
    const lfo = this.ac.createOscillator(), d = this.ac.createGain(); lfo.frequency.value = 5.1; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(f * .009, t + Math.min(.5, dur)); lfo.connect(d); d.connect(a.frequency); d.connect(b.frequency); lfo.start(t); lfo.stop(end)
    const n = this.ac.createGain(); n.gain.value = .12; n.connect(g); this.hiss(t, dur + .2, this.filt('bandpass', f * 2.2, 3, n))
  }
  fiddle(t: number, f: number, dur: number, v: number, dark = 1900) { const g = this.env(t, .09, dur * .9, .16, v), p = this.filt('lowpass', dark, .8, g), end = t + dur + .4; for (const c of [-5, 6]) { const o = this.osc('sawtooth', f, t, end, p, c), l = this.ac.createOscillator(), d = this.ac.createGain(); l.frequency.value = 5.6; d.gain.value = f * .006; l.connect(d).connect(o.frequency); l.start(t); l.stop(end) } }
  drone(t: number, f: number, dur: number, v: number, cut = 420) { const g = this.env(t, dur * .3, dur * .7, dur * .4, v), p = this.filt('lowpass', cut, .6, g); for (const [m, c] of [[1, -7], [1, 6], [1.5, 2]] as const) this.osc('sawtooth', f * m, t, t + dur * 1.2, p, c) }
  /** Voices without words. */
  choir(t: number, fs: number[], dur: number, v: number, open = 1) { const g = this.env(t, dur * .35, dur * .6, dur * .45, v), m = this.ac.createGain(); m.gain.value = .5; for (const [f, q, a] of [[620 * open, 5, 1], [1080 * open, 7, .5], [2500, 8, .16]] as const) { const x = this.ac.createGain(); x.gain.value = a; x.connect(g); m.connect(this.filt('bandpass', f, q, x)) } for (const f of fs) for (const c of [-11, 9]) this.osc('sawtooth', f, t, t + dur * 1.1, m, c + Math.random() * 4) }
  /** Struck metal: `parts` decides whether it is a bell, a music box or an anvil. */
  struck(t: number, f: number, v: number, dur: number, parts: readonly (readonly [number, number])[]) { for (const [m, a] of parts) { const g = this.env(t, .003, 0, dur / Math.sqrt(m), v * a); this.osc('sine', f * m, t, t + dur + .1, g) } }
  bell(t: number, f: number, v: number, dur = 3) { this.struck(t, f, v, dur, [[.5, .5], [1, 1], [1.19, .5], [2, .5], [2.74, .3], [4.1, .15]]) }
  box(t: number, f: number, v: number, off = 0) { this.struck(t, f * Math.pow(2, off / 1200), v, 1.5, [[1, 1], [3.01, .22], [6.2, .07]]) }
  anvil(t: number, f: number, v: number) { this.struck(t, f, v, .9, [[1, .8], [1.47, .7], [2.09, .6], [2.56, .5], [3.9, .4], [5.3, .3]]) }
  drum(t: number, f: number, v: number, dur = .35, skin = .3) { const g = this.env(t, .002, 0, dur, v), o = this.osc('sine', f * 2.1, t, t + dur + .1, g); o.frequency.exponentialRampToValueAtTime(f, t + .07); if (skin) this.hiss(t, .09, this.filt('lowpass', 900, .5, this.env(t, .001, 0, .07, v * skin))) }
  tick(t: number, f: number, v: number) { this.hiss(t, .05, this.filt('bandpass', f, 9, this.env(t, .001, 0, .035, v))) }
  horn(t: number, f: number, dur: number, v: number, cut = 700) { const g = this.env(t, .04, dur * .7, dur * .4, v), p = this.filt('lowpass', cut, 1.4, g); p.frequency.setValueAtTime(cut * .4, t); p.frequency.linearRampToValueAtTime(cut, t + .12); for (const [m, c] of [[1, -8], [1, 8], [.5, 0]] as const) this.osc('sawtooth', f * m, t, t + dur * 1.2, p, c) }
  /** A crowd of strings that cannot agree on a note, sliding. */
  swarm(t: number, f: number, dur: number, v: number, slide = 1.06) { const g = this.env(t, dur * .5, dur * .75, dur * .25, v), p = this.filt('bandpass', f * 2.4, .7, g); for (let i = 0; i < 6; i++) { const q = f * Math.pow(2, (i - 2.5) * .55 / 12), o = this.osc('sawtooth', q, t, t + dur * 1.05, p); o.frequency.linearRampToValueAtTime(q * (1 + (slide - 1) * (.6 + i * .16)), t + dur) } }
  /** Air drawn backwards. */
  breath(t: number, dur: number, v: number, f = 900) { const g = this.ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * .92); g.gain.linearRampToValueAtTime(.0001, t + dur); g.connect(this.out); const p = this.filt('bandpass', f, 1.6, g); p.frequency.setValueAtTime(f * .4, t); p.frequency.exponentialRampToValueAtTime(f * 1.8, t + dur); this.hiss(t, dur, p) }
}

/** Seconds per step. */
export const stepOf = (mode: Mode, m: Mood) => mode === 'town' ? (m.kind < 0 ? .315 : m.solo ? .29 : .262) : mode === 'wild' ? .3 : mode === 'boss' ? .158 : mode === 'overdue' ? .17 : [.3, .215, .19, .33, .34, .31, .36][m.area]!

/** How loud each piece sits and how much of the room is heard, so no place jumps out at you. */
export const levels = (mode: Mode, area: number) => ({ gain: mode === 'town' ? 1.35 : mode === 'wild' ? 1 : mode === 'boss' ? .95 : mode === 'overdue' ? .72 : [.95, .85, .8, 1.1, 1, 1, 1.05][area]!, room: mode === 'town' ? .5 : mode === 'boss' ? .5 : .85 })

/** Play one step. `i` counts up from the moment the piece starts. */
export function play(b: Band, mode: Mode, m: Mood, i: number, t: number) {
  if (mode === 'town') town(b, m, i, t); else if (mode === 'wild') reach(b, m, i, t); else if (mode === 'boss') boss(b, m, i, t); else if (mode === 'overdue') overdue(b, m, i, t); else [ossuary, counting, kiln, orchard, winter, soft, choir][m.area]!(b, m, i, t)
}

/** Lute, whistle, fiddle and a frame drum. Kinder choices bring more players; crueller ones send them home. */
function town(b: Band, m: Mood, i: number, t: number) {
  const st = stepOf('town', m), sad = m.kind < 0, S = sad ? MINOR : DORIAN, form = 'iAABAjBAB', part = Math.floor(i / 48) % form.length, sec = form[part]!, k = i % 48, bar = Math.floor(k / 6), s = k % 6, T = sec === 'B' ? B : A, chord = (sec === 'B' ? CB : CA)[bar]!
  const lute = m.solo ? .2 : .15, v = hash(i, 1) * .03
  if (s === 0) b.pluck(t, hz(S, chord, -2), lute + .05, .7)
  if (s === 3) b.pluck(t, hz(S, chord + 4, -2), lute, .7)
  if (s === 1 || s === 4 || (s === 2 && bar % 2)) for (const [n, q] of [0, 2, 4].entries()) b.pluck(t + n * .012, hz(S, chord + q, -1), lute * .42 + v, .55)
  if (sec === 'i' || sec === 'j') { if (hash(part, i) > .55 && !sad) b.pluck(t, hz(S, chord + [0, 2, 4, 7][Math.floor(hash(i, 5) * 4)]!, 0), .09, .3) } else {
    const n = T[k]
    if (typeof n === 'number' && !Number.isNaN(n)) {
      const dur = held(T, k) * st, f = hz(S, n, 0)
      if (m.solo) b.pluck(t, f, .24, .25)
      else if (part % 2) { b.flute(t, f * (sad ? 1 : 2), dur, sad ? .1 : .075); if (dur > st * 1.5 && !sad && hash(i, 8) > .6) b.flute(t - .05, hz(S, n + 1, 1), .05, .04) }
      else { b.fiddle(t, f, dur, sad ? .05 : .055); if (!sad) b.pluck(t, f * 2, .05, .2) }
      if (m.kind >= 2) b.fiddle(t, hz(S, n - 2, 0), dur, .028, 1300)
      if (m.kind >= 4 && k % 3 === 0) b.box(t, f * 4, .018)
    }
  }
  if (!m.solo && !sad) { if (s === 0) b.drum(t, 78, .2, .3); if (s === 3) b.drum(t, 104, .1, .2); if ((s === 2 || s === 5) && m.kind >= 0) b.tick(t, 5200, .05 + v) }
  if (k % 24 === 0 && !m.solo) b.drone(t, hz(S, 0, -2), st * 24, .035, 520)
}

/** Water, bone and a very large room. */
function ossuary(b: Band, m: Mood, i: number, t: number) {
  const S = PHRYGIAN, k = i % 64, st = .3
  if (k % 32 === 0) { b.drone(t, hz(S, 0, -3), st * 32, .07, 260); b.choir(t + st * 6, k ? [hz(S, 0, -1), hz(S, 1, -1), hz(S, 4, -1)] : [hz(S, 0, -1), hz(S, 2, -1), hz(S, 4, -1)], st * 20, .16) }
  if (hash(i, 11) > .84) b.box(t + hash(i, 12) * .2, hz(S, Math.floor(hash(i, 13) * 8), 2), .028)
  if (k === 0 || k === 40) b.bell(t, hz(S, k ? 1 : 0, -1), .11, 5)
  if (Math.floor(i / 64) % 2 && k % 6 === 0 && k < 48) { const n = A[(k / 6) * 3 % 48]; if (typeof n === 'number' && n === n) b.flute(t, hz(S, n, -1), st * 5.4, .055) }
  if (m.heat > .15) { const h = m.heat; if ([0, 6, 8].includes(i % 16)) b.drum(t, 52, .34 * h + .1, .5, .15); if (i % 2 === 0) b.pluck(t, hz(S, [0, 0, 1, 0, 0, 3, 1, 0][(i / 2) % 8]!, -2), .16 * h, .75); if (h > .6 && i % 4 === 2) b.tick(t, 2300, .14 * h) }
}
/** Five beats, never quite enough, and a clock that knows it. */
function counting(b: Band, m: Mood, i: number, t: number) {
  const S = HARMONIC, k = i % 80, s = i % 10, bar = Math.floor(k / 10), st = .215, root = [0, 0, 5, 4, 0, 3, 1, 4][bar]!
  b.tick(t, i % 2 ? 3100 : 2300, s === 0 ? .2 : .09)
  if (s === 0 || s === 6) b.pluck(t, hz(S, root, -2), .22, .75)
  const pat = [0, null, 2, 4, null, 7, 6, null, 4, 2][s]; if (pat != null && hash(i, 21) > .12) b.box(t, hz(S, root + pat, 1), .06, hash(i, 22) * 34 - 17)
  if (k === 0) { b.drone(t, hz(S, 0, -3), st * 80, .07, 300); b.swarm(t + st * 40, hz(S, 4, -1), st * 36, .03, 1.02) }
  if (k % 40 === 30) b.choir(t, [hz(S, 0, -1), hz(S, 2, -1), hz(S, 6, -1)], st * 10, .12, .86)
  if (m.heat > .15) { const h = m.heat; if (s === 0 || s === 3 || s === 6) b.drum(t, 60, .3 * h + .08, .3); b.pluck(t, hz(S, root + [0, 4, 7, 4, 2][i % 5]!, -1), .11 * h, .5); if (h > .6 && s === 8) b.horn(t, hz(S, root, -2), st * 2, .09 * h) }
}
/** A machine that was asked to keep going. */
function kiln(b: Band, m: Mood, i: number, t: number) {
  const S = FORGE, k = i % 128, s = i % 16, st = .19, h = m.heat
  if (s === 0 || s === 6 || s === 11) b.anvil(t, s ? 610 : 455, s ? .035 : .055)
  if (s === 0 || s === 8) b.drum(t, 44, .34 + h * .1, .7, .2); if (s === 14) b.drum(t, 58, .16, .4)
  if (k % 64 === 0) b.drone(t, hz(S, 0, -3), st * 64, .07, 340)
  if (k % 32 === 0) { const n = [0, 1, 3, 1][k / 32]!; b.horn(t, hz(S, n, -2), st * 12, .1, 520); b.horn(t, hz(S, n + 4, -2), st * 12, .06, 520) }
  if (k % 64 === 44) b.breath(t, st * 18, .16, 500)
  if (k > 63 && s % 4 === 0) { const n = B[(k - 64) / 4 * 3]; if (typeof n === 'number' && n === n) b.choir(t, [hz(S, n, -1)], st * 5, .12, .8) }
  if (h > .15) { if ([2, 3, 5, 10, 13].includes(s)) b.drum(t, 86, .2 * h, .16, .5); if (s % 2 === 0) b.pluck(t, hz(S, [0, 0, 1, 0, 2, 1, 0, 4][s / 2]!, -2), .19 * h, .7); if (h > .6 && s === 4) b.anvil(t, 820, .04 * h) }
}
/** The town's own tune, on a music box, as if hummed by something that learned it through a wall. */
function orchard(b: Band, m: Mood, i: number, t: number) {
  const S = Math.floor(i / 48) % 3 === 2 ? PHRYGIAN : MINOR, k = i % 48, turn = Math.floor(i / 48) % 4, st = .33, n = A[k]
  if (turn !== 3 && typeof n === 'number' && n === n && hash(i, 31) > .1) { const wrong = hash(i, 32) > .84 ? -1 : 0; b.box(t + hash(i, 33) * .05, hz(S, n, 1) * Math.pow(2, wrong / 12), .1, Math.sin(i * .21) * 26); if (turn === 1) b.choir(t + .08, [hz(S, n, 0)], held(A, k) * st * 1.3, .075, 1.1) }
  if (k % 24 === 0) { b.drone(t, hz(S, 0, -2), st * 24, .055, 300); b.choir(t, k ? [hz(S, 0, -1), hz(S, 2, -1) * 1.015] : [hz(S, 0, -1), hz(S, 4, -1)], st * 20, .13) }
  if (k === 34) b.breath(t, st * 14, .1, 1300); if (turn === 3 && hash(i, 34) > .8) b.fiddle(t, hz(S, 7 + Math.floor(hash(i, 35) * 3), 1), st * 3, .016, 3000)
  if (m.heat > .15) { const h = m.heat; if (i % 6 === 0) b.drum(t, 48, .4 * h + .08, .5, .1); if (i % 6 === 1) b.drum(t, 44, .24 * h, .4, .1); if (i % 3 === 0) b.pluck(t, hz(S, [0, 1, 0, 4][(i / 3) % 4]!, -2), .17 * h, .75); if (i % 12 === 0) b.swarm(t, hz(S, 0, 0), st * 12, .035 * h, 1.03) }
}
/** The Long Winter: glass bells over almost nothing, the town's tune slowed until it hardly moves, and a low voice under the ice. */
function winter(b: Band, m: Mood, i: number, t: number) {
  const S = Math.floor(i / 64) % 2 ? PHRYGIAN : MINOR, k = i % 64, st = .34, h = m.heat, root = [0, 5, 3, 1][Math.floor(k / 16)]!
  if (k % 32 === 0) { b.drone(t, hz(S, root, -3), st * 32, .07, 240); b.breath(t + st * 6, st * 22, .08, 2100) }
  if (k % 16 === 0) b.choir(t, [hz(S, root, 0), hz(S, root + 4, 0)], st * 13, .085, .7)
  if (k % 4 === 0) { const n = A[(k / 4 * 3) % 48]; if (typeof n === 'number' && n === n) { b.bell(t, hz(S, n, 1), .034, 4); b.box(t + st * 1.5, hz(S, n, 2), .016, 9) } }
  if (hash(i, 61) > .93) b.bell(t, hz(S, 7 + Math.floor(hash(i, 62) * 6), 1), .018, 5); if (hash(i, 63) > .985) b.tick(t, 4200, .12)
  if (h > .15) { const s = i % 8; if (s === 0 || s === 3) b.drum(t, s ? 50 : 42, (s ? .24 : .42) * h + .06, .55, .1); if (s % 2 === 0) b.pluck(t, hz(S, root + [0, 1, 0, 4][s / 2]!, -2), .16 * h, .7); if (h > .6 && s === 0) b.fiddle(t, hz(S, root + 7, 0), st * 7, .035 * h, 2600) }
}
/** Deep, slow and wet: plucked bubbles over a bass that breathes, and a flute that has lost its way in the dunes. */
function soft(b: Band, m: Mood, i: number, t: number) {
  const S = Math.floor(i / 96) % 2 ? HARMONIC : DORIAN, k = i % 96, st = .31, h = m.heat, root = [0, 3, 1, 4, 0, 5][Math.floor(k / 16)]!
  if (k % 48 === 0) { b.drone(t, hz(S, 0, -3), st * 48, .08, 200); b.breath(t + st * 10, st * 20, .06, 500) }
  if (k % 16 === 0) { b.pluck(t, hz(S, root, -2), .2, .85); b.choir(t, [hz(S, root, -1), hz(S, root + 4, -1)], st * 12, .05, .5) }
  if ([3, 6, 7, 11, 14].includes(k % 16)) b.box(t, hz(S, root + [2, 4, 7, 9, 5][[3, 6, 7, 11, 14].indexOf(k % 16)]!, k % 32 > 15 ? 1 : 0), .04, 12)
  const call = [[8, 7, 3], [11, 8, 2], [13, 6, 9], [56, 9, 2], [58, 8, 2], [60, 7, 2], [62, 4, 10]].find(q => q[0] === k); if (call) b.flute(t, hz(S, call[1]!, 0), st * call[2]!, .05)
  if (hash(i, 71) > .92) b.box(t, hz(S, 7 + Math.floor(hash(i, 72) * 7), 1), .03, 20)
  if (h > .15) { const s = i % 8; if (s === 0 || s === 5) b.drum(t, s ? 78 : 52, (s ? .2 : .38) * h + .05, .4, .2); if (s % 2) b.drum(t, 130, .1 * h, .12, .5); b.pluck(t, hz(S, root + [0, 4, 0, 5][i % 4]!, -2), .13 * h, .7) }
}
/** Court is in session. An organ of voices that climbs and does not arrive, with bells over it. */
function choir(b: Band, m: Mood, i: number, t: number) {
  const S = Math.floor(i / 128) % 2 ? HARMONIC : MINOR, k = i % 64, st = .36, h = m.heat, root = [0, 2, 3, 4][Math.floor(k / 16)]!
  if (k % 32 === 0) b.drone(t, hz(S, 0, -3), st * 32, .06, 420)
  if (k % 8 === 0) b.choir(t, [hz(S, root, -1), hz(S, root + 2, 0), hz(S, root + 4, 0), hz(S, root + 7 + (k % 16 ? 1 : 0), 0)], st * 8.5, .1, .9)
  if (k % 16 === 0) { b.horn(t, hz(S, root, -2), st * 10, .05, 700); b.bell(t, hz(S, root + 7, 1), .035, 6) }
  if (k % 16 === 10 || k % 16 === 13) b.bell(t, hz(S, root + (k % 16 === 10 ? 9 : 11), 1), .022, 5)
  if (hash(i, 81) > .95) b.breath(t, st * 6, .05, 3200)
  if (h > .15) { const s = i % 8; if (s === 0 || s === 3) b.drum(t, s ? 60 : 44, (s ? .22 : .42) * h + .05, .5, .1); if (s % 2 === 0) b.pluck(t, hz(S, root + [0, 2, 4, 7][s / 2]!, -1), .14 * h, .6); if (h > .6 && s === 0) b.fiddle(t, hz(S, root + 9, 0), st * 7, .035 * h, 3000) }
}
/** Wind over open ground, a pipe a long way off, and a walking pulse that turns into a chase. */
function reach(b: Band, m: Mood, i: number, t: number) {
  const S = DORIAN, st = .3, k = i % 96, s = i % 12, bar = Math.floor(k / 12), root = [0, 0, 5, 3, 0, 6, 3, 4][bar]!, h = m.heat
  if (k % 48 === 0) { b.drone(t, hz(S, 0, -3), st * 48, .06, 320); b.breath(t + st * 8, st * 26, .07, 700) }
  if (s === 0) { b.pluck(t, hz(S, root, -2), .17, .75); b.pluck(t + .03, hz(S, root + 4, -2), .09, .7) } if (s === 5 || s === 9) b.pluck(t, hz(S, root + (s === 5 ? 2 : 7), -1), .08, .5)
  const call = [[0, 7, 4], [4, 8, 2], [6, 6, 6], [30, 4, 4], [34, 5, 2], [36, 2, 8], [60, 9, 3], [63, 8, 3], [66, 6, 8], [84, 1, 4], [88, 0, 7]].find(q => q[0] === k); if (call && Math.floor(i / 96) % 3 !== 2) { b.flute(t, hz(S, call[1]!, 0), st * call[2]!, .075); b.flute(t + .34, hz(S, call[1]!, 0), st * call[2]! * .8, .02) }
  if (hash(i, 51) > .95) b.box(t, hz(S, 7 + Math.floor(hash(i, 52) * 5), 1), .022)
  if (h > .15) { if (s % 3 === 0) b.drum(t, s ? 74 : 54, (s ? .16 : .34) * h + .05, .3, .3); if (s === 4 || s === 10) b.drum(t, 96, .13 * h, .16, .4); b.pluck(t, hz(S, root + [0, 4, 7][i % 3]!, -2), .12 * h, .7); if (h > .6 && s === 0) b.fiddle(t, hz(S, root + 7, -1), st * 10, .05 * h, 1500) }
}
function boss(b: Band, m: Mood, i: number, t: number) {
  const S = [PHRYGIAN, HARMONIC, FORGE, PHRYGIAN, MINOR, HARMONIC, MINOR][m.area]!, k = i % 128, s = i % 16, bar = Math.floor(k / 16), st = .158, root = [0, 0, 1, 0, 3, 1, 5, 4][bar]!
  if (s === 0 || s === 3 || s === 6 || s === 10) b.drum(t, 50, s ? .26 : .4, .42); if (s === 4 || s === 12) b.drum(t, 118, .2, .2, .7); if (s > 12 && bar % 2) b.drum(t, 80 + s * 3, .2, .18)
  b.pluck(t, hz(S, root + [0, 0, 7, 0, 4, 0, 2, 1][i % 8]!, -2), .17, .7)
  if (s === 0) { b.horn(t, hz(S, root, -2), st * 10, .11, 800); b.choir(t, [hz(S, root, -1), hz(S, root + 2, -1), hz(S, root + 4, -1)], st * 14, .15) }
  if (k >= 64 && i % 4 === 0) { const n = B[((k - 64) / 4 * 3) % 48]; if (typeof n === 'number' && n === n) { b.fiddle(t, hz(S, n, 0), st * 3.6, .06, 2400); b.horn(t, hz(S, n, -1), st * 3, .05, 1100) } }
  if (m.area === 0 && s === 8) b.bell(t, hz(S, root, 0), .05, 2); if (m.area === 1) b.tick(t, i % 2 ? 3100 : 2300, .1); if (m.area === 2 && (s === 4 || s === 12)) b.anvil(t, 520, .05); if (m.area === 4 && s % 8 === 4) b.bell(t, hz(S, root + 4, 1), .04, 2.5); if (m.area === 3 && i % 6 === 0) b.box(t, hz(S, A[(i / 2) % 48] || 4, 1), .06, 22)
}
/** No tune. A heart, a rising crowd of strings, and an interval that never resolves. Closer means faster and louder. */
function overdue(b: Band, m: Mood, i: number, t: number) {
  const h = m.heat, k = i % 64, st = .17, beat = h > .75 ? 4 : h > .4 ? 6 : 8
  if (i % beat === 0) b.drum(t, 40, .5, .5, .1); if (i % beat === 1) b.drum(t, 36, .32, .4, .1)
  if (k % 32 === 0) { b.swarm(t, semi(-12 + (k ? 1 : 0)), st * 33, .1 + h * .05, 1.26); b.drone(t, semi(-36), st * 33, .08, 240) }
  if (k % 32 === 0 || (h > .5 && k % 16 === 10)) { b.horn(t, semi(-24), st * 6, .14, 620); b.horn(t, semi(-18), st * 6, .11, 620) }
  if (k % 32 === 20) b.breath(t, st * 12, .2, 1500)
  if (hash(i, 41) > (h > .5 ? .86 : .94)) b.swarm(t, semi(20 + Math.floor(hash(i, 42) * 5)), .5, .035, .86)
  if (h > .4 && i % 2 === 0) b.pluck(t, semi([-24, -24, -23, -24, -18, -24, -23, -17][(i / 2) % 8]!), .2 * h, .75)
  if (h > .75 && i % 2) b.tick(t, 1800, .16)
}
