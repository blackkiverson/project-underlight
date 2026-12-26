// Where all sound goes out, the one-off effects, and which piece of music should be playing.
import type { GameEvent } from '@underlight/shared'
import { Band, levels, play, stepOf } from './music.ts'
import type { Mode, Mood } from './music.ts'

const KEY = 'underlight.sound.v1'
export const volume = { music: .7, effects: .8, mute: false, ...(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as object } catch { return {} } })() }
let ac: AudioContext | null = null, master: GainNode, tunes: GainNode, muffle: BiquadFilterNode, fx: GainNode, rooms: Record<'town' | 'deep', ConvolverNode>
export function applyVolume() { try { localStorage.setItem(KEY, JSON.stringify(volume)) } catch { /* not saved, still applied */ } if (!ac) return; const t = ac.currentTime; master.gain.setTargetAtTime(volume.mute ? 0 : 1, t, .04); tunes.gain.setTargetAtTime(volume.music * 1.1, t, .04); fx.gain.setTargetAtTime(volume.effects * 1.25, t, .04) }
/** The echo of a place: noise dying away over `secs`. */
export function echo(c: BaseAudioContext, secs: number, dark: number) { const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * dark; d[i] = l * Math.pow(1 - i / n, 2.6) } } const v = c.createConvolver(); v.buffer = b; return v }
function start() {
  if (ac) { if (ac.state === 'suspended' && !document.hidden) void ac.resume(); return }
  ac = new AudioContext(); master = ac.createGain(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 5; master.connect(lim).connect(ac.destination)
  fx = ac.createGain(); fx.connect(master); tunes = ac.createGain(); muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 18000; tunes.connect(muffle).connect(master)
  rooms = { town: echo(ac, 1.1, .5), deep: echo(ac, 4.2, .28) }; rooms.town.connect(tunes); rooms.deep.connect(tunes); applyVolume(); void ac.resume()
}
// Browsers only allow sound after the first click or key.
addEventListener('pointerdown', start); addEventListener('keydown', start)
// Phones only count a finished tap, so ask again when the finger lifts.
for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => { start(); if (ac && ac.state !== 'running' && !document.hidden) void ac.resume() })
document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()) })

interface Playing { key: string; mode: Mode; band: Band; i: number; next: number }
let now: Playing | null = null, want: { mode: Mode; mood: Mood } | null = null, dim = false
/** What is playing, for checks. */ export const playing = () => (now ? { key: now.key, step: now.i, running: ac?.state } : null)
/** Called every frame with what is going on. Null means silence. */
export function score(next: { mode: Mode; mood: Mood } | null, quiet: boolean) {
  want = next; if (!ac) return
  if (quiet !== dim) { dim = quiet; muffle.frequency.setTargetAtTime(quiet ? 750 : 18000, ac.currentTime, .12) }
  const key = next ? next.mode + (next.mode === 'town' || next.mode === 'overdue' ? '' : next.mood.area) : ''
  if (key === (now?.key ?? '')) return
  const t = ac.currentTime, sudden = next?.mode === 'overdue' || next?.mode === 'boss' || !next
  if (now) { const old = now.band; old.out.gain.cancelScheduledValues(t); old.out.gain.setValueAtTime(old.out.gain.value, t); old.out.gain.linearRampToValueAtTime(0, t + (sudden ? .5 : 2.2)); setTimeout(() => { old.out.disconnect(); old.wet.disconnect() }, sudden ? 6000 : 8000); now = null }
  if (!next) return
  const band = new Band(ac, tunes, next.mode === 'town' ? rooms.town : rooms.deep), lv = levels(next.mode, next.mood.area); band.wet.gain.value = lv.room
  band.out.gain.setValueAtTime(0, t); band.out.gain.linearRampToValueAtTime(lv.gain, t + (sudden ? .25 : 2.5)); now = { key, mode: next.mode, band, i: 0, next: t + .12 }
}
setInterval(() => {
  if (!ac || !now || !want || ac.state !== 'running') return
  if (now.next < ac.currentTime - .3) now.next = ac.currentTime + .05 // woke from sleep: carry on, do not catch up
  while (now.next < ac.currentTime + .4) { play(now.band, now.mode, want.mood, now.i++, now.next); now.next += stepOf(now.mode, want.mood) }
}, 90)

function tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
  if (!ac) return
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(fx); o.start(t); o.stop(t + dur)
}
export function sound(e: GameEvent) {
  if (e.t === 'gutter') tone(320, 60, .4, 'sine', .08)
  else if (e.t === 'sealed') { tone(62, 30, 1.6, 'triangle', .3); tone(180, 40, .3, 'square', .06); tone(98, 96, 3.4, 'sine', .1, .3); tone(104, 103, 3.2, 'sine', .08, .5) }
  else if (e.t === 'risen' || e.t === 'landed') { tone(150, 34, 1.9, 'sawtooth', .16); tone(96, 28, 2.2, 'sawtooth', .13, .05); tone(44, 20, 2.4, 'triangle', .32) }
  else if (e.t === 'shadow') { tone(120, 45, 1.6, 'sine', .14); tone(900, 300, 1.2, 'sine', .02) }
  else if (e.t === 'phase') { tone(70, 140, .8, 'sawtooth', .1); tone(466, 440, 1.4, 'sine', .05) }
  else if (e.t === 'felled') [196, 294, 392, 494, 587].forEach((f, i) => tone(f, f, 2.4, 'sine', .07, i * .14))
  else if (e.t === 'legend') { tone(55, 55, 1.6, 'sawtooth', .13); [220, 330, 440, 660, 880].forEach((f, i) => tone(f, f * 1.01, 1.1, 'triangle', .055, i * .05)); tone(2400, 200, .5, 'sawtooth', .03) }
  else if (e.t === 'weave') { tone(140, 210, .5, 'sine', .08); if (e.gore) tone(300, 70, .5, 'sawtooth', .035) }
  else if (e.t === 'sip') [330, 392, 523].forEach((f, i) => tone(f, f * 1.1, .14, 'sine', .07, i * .09))
  else if (e.t === 'fx' && e.kind === 'bell') { [98, 196, 233, 294, 392].forEach((f, i) => tone(f, f * .995, 3 - i * .35, 'sine', .11 - i * .015)); tone(1200, 900, .2, 'triangle', .04) }
  else if (e.t === 'fx' && ['spear', 'cuts', 'bloom', 'collapse', 'gout'].includes(e.kind)) { tone(80, 24, 1, 'sawtooth', .12); tone(48, 20, 1.2, 'triangle', .24); tone(e.kind === 'cuts' ? 2600 : 520, 120, .4, 'sawtooth', .04) }
  else if (e.t === 'boom') tone(110, 34, .22, 'sawtooth', .045)
  else if (e.t === 'swing') tone(320, 120, .09, 'triangle', .05)
  else if (e.t === 'touch') tone(170, 60, .1, 'square', .04)
  else if (e.t === 'dmg' && e.told && !e.crit) return
  else if (e.t === 'dmg') e.mine ? tone(e.crit ? 260 : 170, 60, .1, 'square', .04) : tone(120, 45, .18, 'sawtooth', .07)
  else if (e.t === 'pickup') { tone(660, 680, .06, 'square', .03); tone(990, 1000, .08, 'square', .03, .06) }
  else if (e.t === 'chip') { tone(e.kind === 'wood' ? 210 : 880, e.kind === 'wood' ? 110 : 520, .06, 'square', .03); tone(130, 60, .07, 'triangle', .07) }
  else if (e.t === 'dug') [523, 698, 880].forEach((f, i) => tone(f, f, .16, 'triangle', .05, i * .06))
  else if (e.t === 'level') [392, 494, 587, 784].forEach((f, i) => tone(f, f, .22, 'triangle', .07, i * .09))
  else if (e.t === 'overdue') { tone(70, 38, 1.6, 'sawtooth', .13); tone(74, 36, 1.6, 'sawtooth', .13) }
  else if (e.t === 'dead') { tone(147, 145, 3, 'sine', .16); tone(174, 171, 2.6, 'sine', .08); tone(73, 40, 2.4, 'triangle', .16); if (e.overdue) tone(104, 98, 3.4, 'sine', .12, .5) }
  else if (e.t === 'snared') { tone(90, 50, .25, 'square', .05); tone(240, 90, .16, 'triangle', .06, .04) }
  else if (e.t === 'stalk') for (let i = 0; i < 3; i++) tone(1300 + i * 170, 700, .04, 'square', .012, i * .07)
  else if (e.t === 'ting') tone(1500, 1900, .07, 'triangle', .04)
  else if (e.t === 'fx' && e.style === 'mend') { tone(440, 660, .4, 'sine', .05); tone(554, 830, .4, 'sine', .03, .08) }
  else if (e.t === 'fx' && (e.kind === 'blood' || e.kind === 'tide')) { tone(150, 38, .32, 'sawtooth', .07); tone(420, 70, .16, 'triangle', .05) }
  else if (e.t === 'fx' && e.kind === 'seed') tone(240, 420, .08, 'square', .025)
  else if (e.t === 'fall') { if (e.style === 'comet') { tone(1500, 90, .95, 'sawtooth', .035); tone(60, 130, .95, 'triangle', .09) } else if (e.style === 'dawn') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .7, 'sine', .04, i * .1)); else tone(900, 160, .5, 'triangle', .05) }
  else if (e.t === 'block') e.perfect ? [1180, 1770, 2360].forEach((f, i) => tone(f, f * .98, .4, 'triangle', .05, i * .03)) : (tone(420, 190, .1, 'square', .05), tone(1300, 900, .12, 'triangle', .035))
  else if (e.t === 'broken') { tone(300, 50, .5, 'sawtooth', .09); tone(900, 200, .3, 'square', .04, .03) }
  else if (e.t === 'slam') { tone(95, 28, .4, 'triangle', .2); tone(210, 40, .2, 'sawtooth', .06) }
  else if (e.t === 'rift' && e.first) { tone(80, 34, .5, 'sawtooth', .08); tone(170, 60, .35, 'triangle', .08, .05) }
  else if (e.t === 'boil') tone(180, 520, .18, 'sine', .05)
  else if (e.t === 'fx' && e.style === 'blitz') { tone(2200, 300, .09, 'sawtooth', .035); tone(140, 60, .09, 'square', .03) }
  else if (e.t === 'fx' && e.kind === 'coin') tone(1400 + Math.random() * 500, 700, .16, 'triangle', .045)
  else if (e.t === 'fx' && (e.kind === 'comet' || e.kind === 'vault' || e.kind === 'palm')) { tone(70, 22, 1.3, 'sawtooth', .16); tone(48, 20, 1.6, 'triangle', .3); tone(320, 40, .5, 'square', .05) }
  else if (e.t === 'fx' && e.kind === 'dawn') { tone(392, 392, 1, 'sine', .07); tone(523, 523, 1.1, 'sine', .06); tone(784, 784, 1.2, 'sine', .04) }
  else if (e.t === 'parry') tone(900, 420, .12, 'square', .05)
  else if (e.t === 'down') { tone(196, 98, .9, 'triangle', .14); tone(147, 73, 1.4, 'sine', .14, .15) }
  else if (e.t === 'raised') { tone(330, 330, .3, 'triangle', .1); tone(440, 440, .3, 'triangle', .1, .12); tone(660, 660, .7, 'sine', .12, .24) }
  else if (e.t === 'nearmiss') tone(500, 1500, .3, 'triangle', .07)
}

/** Somebody has gone quiet: a small bell, sharper at the very end. */
export const nudge = (last: boolean) => { tone(last ? 990 : 660, last ? 980 : 655, .22, 'triangle', .09); if (!last) tone(880, 875, .3, 'triangle', .08, .18) }
