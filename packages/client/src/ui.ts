import { LAWLESS, CALLINGS, CALLING_LEVELS, callingOf, LAMPS, lampsLit, recallCost, adviceFor, ailing, biomeOf, BREW_IDS, BREWS, canBrew, legendOf, readiness, skillAt, TROUBLES, veiled, WARDENS, fit, BANK_GOLD, BANK_MAX, byChance, emptyBank, outAt, canCraft, craft, craftable, craftCost, MAT_IDS, MATS, STONES, stoneStat, WILD, WILD_BOSS, TERRORS, WILD_NAME, perform, baseOf, canUse, trainedIn, usedBy, keepsake, TIES, allocate, BASES, buy, canFree, DEBTORS, dropItem, freeCost, MOOD, PACK_MAX, SHIELD, stamMax, restock, settle, shopPrice, bankHaul, canAllocate, claimBounty, CLASSES, DUNGEONS, derive, ELEMENT_NAME, ENEMIES, equip, forge, forgeCost, GAME_TITLE, GUILDS, guildRank, ROSTER, joinGuild, newBounty, NPCS, RARITY, RARITY_COLOUR, refresh, respec, respecCost, sell, sellValue, SLOT_NAME, slotFor, SLOTS, solidAt, unequip, starterWeapon, canPay, paysInBlood, STASH_MAX, STAT_LABEL, TREE, TREE_NODES, xpFor } from '@underlight/shared'
import { canFill, fill, HOME_STEPS } from './screen.ts'
import type { Act, Skill, Mats, Stone, ClassId, DebtorId, GuildId, Item, Mods, Player, Rarity, Slot, StatKey, Stats, World } from '@underlight/shared'
import { bandOf, debtorSprite, EL_COLOUR, heroSprite } from './render.ts'
import { applyVolume, volume } from './sound.ts'
import { menuBack, pause, settings } from './menu.ts'
import { keepPrefs, prefs } from './prefs.ts'
import { lookOf } from './figures.ts'
import { alcove, icon, PORTRAIT, portrait } from './portrait.ts'

const root = document.getElementById('ui')!
import { Lights, ORB } from './garden.ts'
import { dressPage, extraPic, facts, skillPic } from './hud.ts'
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
export const modLine = (k: string, v: number) => `${v > 0 ? '+' : ''}${+v.toFixed(1)}${STAT_LABEL[k as StatKey].startsWith('%') ? '' : ' '}${STAT_LABEL[k as StatKey]}`
const list = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]!
const mods = (m: Mods) => Object.entries(m).map(([k, v]) => `<li>${modLine(k, v!)}</li>`).join('')
/** Who an item is for, and what it does differently. */
const MARKS = '<li><b>Item names</b> a tick in your class colour means your class can use it. A half mark is armour that gives you half its worth. Grey with a cross is for someone else.</li><li><b>If a friend goes down</b> stand beside them, press F or tap the message, and keep still for 3 seconds. A Wickpriest needs half that. They have 30 seconds, then 20, then 10. If nobody comes, they lose what they were carrying.</li><li><b>In a group</b> everyone finds their own loot, and nobody else can see or take yours. Drop an item to give it to a friend.</li>'
/** A picture of a thing as a CSS image, for the slots at the bottom. */
const pics = new Map<string, string>()
export const itemPic = (it: Item) => { const b = baseOf(it)!, k = b.name + it.rarity; let u = pics.get(k); if (!u) pics.set(k, u = `url(${icon(b.like ?? b.name, it.rarity, 52, 52).toDataURL()})`); return u }
const BITE = { chain: 'sometimes leap to two more enemies as lightning', burn: 'set enemies alight', chill: 'slow enemies', bleed: 'leave enemies bleeding', stagger: 'sometimes stun' }
/** What it can do that others cannot, and where it is at home. */
export const special = (it: Item) => { const l = legendOf(it), b = baseOf(it), k = l ? undefined : b?.knack; return `${k ? `<div class="legend knack"><small>Press ${it.slot === 'off' ? 2 : 1}. Returns after ${k.cd} seconds</small><b>${k.name}</b><p>${k.text}</p></div>` : ''}${b?.bite ? `<p class="home">Ordinary blows ${BITE[b.bite]}.</p>` : ''}${l ? `<div class="legend"><small>Press ${it.slot === 'off' ? 2 : 1}. Returns after ${l.skill.cd} seconds</small><b>${l.skill.name}</b><p>${l.skill.text}</p><p class="note">${l.lore}</p></div>` : ''}${it.home !== undefined ? `<p class="home">Made for ${biomeOf(it.home + 1).name}: 12% more damage and 8% less taken there. Up to three count.</p>` : ''}` }
/** What a floor asks of you, held up against what you have. */
export const needs = (p: Player['p'], depth: number) => { const a = adviceFor(depth); return `<ul class="need">${readiness(p, depth).map(q => `<li class="${q.ok ? 'ok' : ''}"><b>${q.want}</b><em>${q.ok ? 'Ready' : `You have ${q.have}`}</em></li>`).join('')}</ul>${a.trouble ? `<p><b>${TROUBLES[a.trouble].name}.</b> ${TROUBLES[a.trouble].text}</p>` : ''}<p class="note">${a.boss} holds the way down. Weak to ${list(a.weak.map(e => ELEMENT_NAME[e].toLowerCase()))}.</p>` }
const training = (cls: ClassId, it: Item) => { const ok = canUse(cls, it), hand = it.slot === 'weapon' || it.slot === 'off', b = baseOf(it), names = usedBy(it).map(c => CLASSES[c].name).join(', '); return `${b?.text ? `<p class="does">${b.text}</p>` : ''}${hand ? `<p class="for ${ok ? '' : 'bad'}">${ok ? 'For' : `A ${CLASSES[cls].name} cannot use this. For`} ${names}</p>` : trainedIn(cls, it) ? '' : `<p class="for bad">A ${CLASSES[cls].name} is not trained in ${b!.weight}: half armour</p>`}` }
const sackLine = (m: Mats) => { const q = MAT_IDS.filter(k => m[k]); return q.length ? `<span class="sack">${q.map(k => `<i style="--m:${MATS[k].colour}">${m[k]}<small> ${MATS[k].name}</small></i>`).join('')}</span>` : '' }
/** Materials owned. `all` adds what each is for. */
const matList = (m: Mats, all = false) => `<div class="mats ${all ? 'all' : ''}">${MAT_IDS.map(k => `<span style="--m:${MATS[k].colour}"><b>${m[k] ?? 0}</b> ${MATS[k].name}${all ? `<small>${MATS[k].about}</small>` : ''}</span>`).join('')}</div>`
const weightOf = (it: Item) => baseOf(it)?.weight
/** A canvas filled in by `paint`. `px` is how many screen pixels each drawn pixel takes. */
const art = (base: string, r: Rarity, w: number, h: number, px = 1, long = false) => `<canvas width="${w}" height="${h}" style="width:${w * px}px;height:${h * px}px" data-ic="${base}|${r}|${long ? 1 : 0}" aria-hidden="true"></canvas>`
const SLOT_ART: Record<Slot, [string, number, number]> = { weapon: ['Weapon', 54, 90], hands: ['Hands', 54, 44], boots: ['Boots', 54, 44], helm: ['Helm', 54, 46], body: ['Body', 54, 66], off: ['Off-hand', 54, 66], ring: ['Ring', 27, 27], ring2: ['Ring', 27, 27], charm: ['Charm', 27, 27] }
const GHOST: Record<Exclude<Slot, 'weapon'>, string> = { helm: 'Slit Helm', body: 'Gate Plate', hands: 'Anvil Mitts', charm: 'Bent Penny', off: 'Door Shield', boots: 'Drover Boots', ring: 'Lucky Loop', ring2: 'Lucky Loop' }
/** Everything a swap can change, in the order it is listed. */
const COMPARE: [keyof Stats & string, string, string][] = [['power', 'Power', ''], ['dmgPct', 'Damage', '%'], ['elePct', 'Elemental', '%'], ['crit', 'Critical chance', '%'], ['critMult', 'Critical damage', '%'], ['maxHp', 'Life', ''], ['armour', 'Armour', ''], ['regen', 'Life per second', ''], ['leech', 'Leech', '%'], ['maxFocus', 'Focus', ''], ['focusRegen', 'Focus per second', ''], ['luck', 'Luck', ''], ['speed', 'Move speed', '%'], ['cdr', 'Cooldown', '%'], ['area', 'Area', '%'], ['thorns', 'Reflect', '%']]
export type Panel = 'none' | 'gear' | 'web' | 'npc' | 'dead' | 'title' | 'help' | 'shaft' | 'debtor' | 'pause' | 'settings' | 'reach' | 'yard' | 'below'

export class UI {
  panel: Panel = 'title'; npc = 0; line = 0; sel = ''
  save: () => void; hud: HTMLElement; box: HTMLElement; toast: HTMLElement; mini: HTMLCanvasElement
  world!: World; me!: Player; r = { s: Date.now() | 0 }; seen: Uint8Array | null = null; seenMap: unknown = null
  /** Filled in by the game loop: how to travel, and which floor an open gate leads to. */ travel: (depth: number, wild?: boolean) => void = () => {}; /** Whether that gate leads to open country. */ gateWild = false; back: () => void = () => {}; gate = 0
  /** Played with thumbs: taps open details first, and wording drops the keys. */ touch = false; /** Playing alone, so menus can stop the world. */ solo = true; leave: () => void = () => {}; list = list
  /** Every change you can make underground goes through here, so a server can be asked instead. */ act: (a: Act) => boolean = a => perform(this.world, this.me, a)
  held: DebtorId = 'maren'; find = ''
  view = { x: 0, y: 0, z: 0 }; private hudKey = ''; private card: HTMLElement; private doll = ''; private trying: Item | null = null
  constructor(save: () => void) {
    this.save = save
    root.innerHTML = `<div class="hud" hidden></div><canvas class="mini" width="152" height="120" hidden></canvas><div class="toasts" aria-live="polite"></div><div class="panel" hidden></div><div class="card" role="tooltip" id="card" hidden></div>`
    this.hud = root.querySelector('.hud')!; this.toast = root.querySelector('.toasts')!; this.box = root.querySelector('.panel')!; this.mini = root.querySelector('.mini')!; this.card = root.querySelector('.card')!
    this.wire.className = 'wire'; this.wire.hidden = true; root.append(this.wire); dressPage(); const light = (w: number, h: number, id: string) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.dataset.sk = id; return c }; this.lights = new Lights(light(ORB.w, ORB.h, 'life'), light(ORB.w, ORB.h, 'focus'))
    addEventListener('pointermove', e => { const el = e.pointerType !== 'touch' && this.panel === 'none' ? (e.target as HTMLElement).closest?.<HTMLElement>('[data-sk]') : null, id = el?.dataset.sk ?? ''; if (id === this.told) return; this.told = id; if (el && id) this.tell(el, id); else if (this.panel === 'none') this.card.hidden = true })
  }
  private lights: Lights; private told = ''; private wire = document.createElement('div')
  /** What a skill does, shown when the mouse rests on it. */
  private tell(el: HTMLElement, id: string) {
    const p = this.me, s = +id >= 0 ? skillAt(p.p, +id) : undefined, more: Record<string, [string, string, string]> = { block: ['Raise shield', 'Hold to stop attacks from the front. Each one costs stamina, and running out breaks your guard. Raise it at the last moment to stun the attacker for free.', `${Math.ceil(p.stam)} of ${stamMax(p.p)} stamina`], dash: ['Dash', 'You are untouchable for a moment, and it breaks you out of roots.', ''], sip: ['Lampwort Draught', 'Drink to get back 45% of your life. Sister Halfway brews more from Lampwort.', `${p.p.brews.mend ?? 0} left`], life: ['Life', 'Your blood, held in the boughs of an old tree. A barrier closes round it like gold and is spent first. When it runs dry, you fall.', `${Math.ceil(p.hp)} of ${p.s.maxHp}${p.barrier >= 1 ? `, and ${Math.ceil(p.barrier)} of barrier` : ''}`], focus: paysInBlood(p) ? ['Gathered blood', 'Your skills cost life. What you spill gathers here.', `${Math.floor(p.blood)} of 100`] : ['Focus', 'Skills spend it, and it comes back by itself.', `${Math.floor(p.focus)} of ${p.s.maxFocus}`], xp: [`Level ${p.p.level}`, 'The vine opens a leaf for every twentieth of the way to the next level.', `${p.p.xp} of ${xpFor(p.p.level)} experience`], gate: ['Gate home', 'Stand still for 2.5 seconds without being hit. The gate stays open behind you.', ''] }
    const [name, text, note] = s ? [s.name, s.text, facts(s, p).join('. ')] : more[id]!
    this.card.style.setProperty('--q', s ? (s.element === 'random' ? '#f2d25c' : EL_COLOUR[s.element]) : '#9fd6f2'); const held = id === '0' ? baseOf(p.p.gear.weapon)?.text : ''
    this.card.innerHTML = `<header><b>${name}</b></header><p class="does">${text}</p>${held ? `<p class="for">${baseOf(p.p.gear.weapon)!.name}: ${held}</p>` : ''}${note ? `<footer>${note}</footer>` : ''}`; this.card.hidden = false
    const q = el.getBoundingClientRect(); this.card.style.left = `${Math.max(6, Math.min(innerWidth - this.card.offsetWidth - 6, q.left + q.width / 2 - this.card.offsetWidth / 2))}px`; this.card.style.top = `${Math.max(6, (el.closest('.stick') ?? el).getBoundingClientRect().top - this.card.offsetHeight - 6)}px`
  }
  say(text: string, tone = 'plain') { const d = document.createElement('div'); d.className = `toast ${tone}`; d.textContent = text; this.toast.append(d); while (this.toast.children.length > 4) this.toast.firstChild!.remove(); setTimeout(() => d.remove(), tone === 'dread' ? 5000 : 3200) }
  open(p: Panel) { this.panel = p; this.card.hidden = true; this.doll = ''; this.trying = null; this.box.hidden = p === 'none'; this.box.className = `panel p-${p}`; if (p === 'gear') this.gear(); if (p === 'web') this.web(); if (p === 'npc') this.talk(); if (p === 'help') this.help(); if (p === 'shaft') this.shaft(); if (p === 'reach') this.reach(); if (p === 'yard') this.yard(); if (p === 'below') this.below(); if (p === 'debtor') this.debtor(null); if (p === 'pause') pause(this, this.leave); if (p === 'settings') settings(this); this.box.scrollTop = 0 }
  /** The line that says who is here and how far away the server is. */
  net(text: string) { if (this.wire.textContent !== text) this.wire.textContent = text; this.wire.hidden = !text }
  close() { if (this.panel === 'title') menuBack(this); else if (this.panel === 'settings') this.open('pause'); else if (this.panel !== 'dead') this.open('none') }
  on(sel: string, f: (el: HTMLElement) => void) { this.box.querySelectorAll<HTMLElement>(sel).forEach(b => b.addEventListener('click', () => f(b))) }
  private paint() { this.box.querySelectorAll<HTMLCanvasElement>('[data-ic]').forEach(c => { const [b, r, l] = c.dataset.ic!.split('|'); c.getContext('2d')!.drawImage(icon(b!, +r! as Rarity, c.width, c.height, l === '1'), 0, 0) }) }
  private changed() { refresh(this.me); this.save() }

  frame(prompt: string) {
    const { me: p, world: w } = this, c = CLASSES[p.p.cls]
    this.hud.hidden = this.mini.hidden = this.panel === 'title'; if (this.panel !== 'title' && !this.touch) this.lights.draw(p, performance.now() / 1000)
    const boss = w.enemies.find(e => ENEMIES[e.kind].boss && e.state !== 'idle' && !veiled(w, e)), ail = ailing(w, p), brews = p.p.brews.mend ?? 0
    const key = [p.p.name, Math.ceil(p.barrier), Math.ceil(p.hp), p.s.maxHp, Math.floor(p.focus), p.s.maxFocus, p.p.xp, p.p.level, p.p.points, p.p.gold, p.purse, p.pack.length, JSON.stringify(p.sack), w.wild, w.depth, prompt, p.filter, this.gate, w.left ?? w.enemies.length, boss?.hp, p.p.bounty?.done, p.p.bounty?.enemy, p.cds.map(x => x.toFixed(1)), p.wick.toFixed(2), p.gutter > 0, p.dodgeCd.toFixed(1), Math.ceil(p.stam), p.guardDown.toFixed(1), p.block, p.recall.toFixed(1), Math.floor(p.blood / 5), brews, ail, p.sipCd.toFixed(1), p.p.gear.weapon?.id, p.p.gear.off?.id].join()
    if (key !== this.hudKey) {
      this.hudKey = key
      const cap = stamMax(p.p), tint = (s: Skill) => s.element === 'random' ? '#f2d25c' : EL_COLOUR[s.element], sk = (k: string, pic: string, e: string, cd: number, id: string, dry = false, on = false) => `<div class="sk ${dry ? 'dry' : ''} ${on ? 'on' : ''}" data-sk="${id}" style="--e:${e};--cd:${Math.max(0, Math.min(1, cd)) * 100}%;background-image:${pic.replace(/"/g, "'")}"><kbd>${k}</kbd></div>`
      const own = (i: number) => { const s = skillAt(p.p, i) ?? c.skills[i]!; return sk(['LMB', 'Q', 'E', 'R'][i]!, skillPic(p.p.cls, i, tint(s)), tint(s), s.kind === 'beam' ? (p.gutter > 0 ? 1 : 1 - p.wick) : i ? p.cds[i]! / s.cd : 0, String(i), !canPay(p, s)) }
      const relic = (i: 4 | 5) => { const s = skillAt(p.p, i), it = i === 4 ? p.p.gear.weapon : p.p.gear.off; return s && it ? sk(String(i - 3), itemPic(it), tint(s), p.cds[i]! / s.cd, String(i), !canPay(p, s)).replace('class="sk', 'class="sk relic') : '' }
      const sip = sk('3', extraPic('draught', '#7a2a3e'), '#e2607f', p.sipCd > 0 ? Math.min(1, p.sipCd / 6) : 0, 'sip', !brews).replace('</div>', `<span class="cnt">${brews}</span></div>`)
      this.hud.innerHTML = `<div class="vit"><div class="name">${esc(p.p.name)} <i>Lv ${p.p.level} ${c.name}</i></div>
        <div class="bar hp"><i style="width:${p.hp / p.s.maxHp * 100}%"></i><s style="width:${Math.min(100, p.barrier / p.s.maxHp * 100)}%"></s><b>${Math.ceil(p.hp)} / ${p.s.maxHp}${p.barrier >= 1 ? ` +${Math.ceil(p.barrier)}` : ''}</b></div>${paysInBlood(p) ? '<div class="blood">Skills cost life</div>' : `<div class="bar fo"><i style="width:${p.focus / p.s.maxFocus * 100}%"></i><b>${Math.floor(p.focus)}</b></div>`}<div class="bar xp"><i style="width:${p.p.xp / xpFor(p.p.level) * 100}%"></i></div>
        <div class="coin">${p.p.gold} gold${w.depth ? ` <em>+${p.purse} carried. Pack ${p.pack.length}/${PACK_MAX}</em>` : ''}</div></div>
        <div class="tally-bar">
          <div class="mine"><b>${esc(p.p.name)}</b><span>${c.name}</span><div class="purse"><span>${p.p.gold} gold</span>${w.depth ? `<span class="on">+${p.purse} carried</span><span class="on">Pack ${p.pack.length}/${PACK_MAX}</span>` : ''}</div></div>
          <div class="drop" data-at="0"><p><b>${Math.ceil(p.hp)}</b><small>of ${p.s.maxHp}</small>${p.barrier >= 1 ? ` <em>+${Math.ceil(p.barrier)}</em>` : ''}</p></div>
          <div class="slab"><div class="cuts" data-sk="xp">${Array.from({ length: 20 }, (_, i) => `<i style="--n:${Math.max(0, Math.min(1, p.p.xp / xpFor(p.p.level) * 20 - i))}"></i>`).join('')}</div><span class="seal" data-sk="xp">${p.p.level}</span>
            <div class="skills"><div>${relic(4)}${relic(5)}${sip}</div><div>${own(0)}${own(1)}${own(2)}${own(3)}</div><div>${cap ? `<span class="wax ${p.stam < cap * .3 ? 'low' : ''}" data-sk="block" style="--s:${p.stam / cap}"><i></i></span>${sk('RMB', extraPic('block', '#5f86a8'), '#9fd6f2', p.guardDown > 0 ? p.guardDown / SHIELD.broken : 0, 'block', p.guardDown > 0, p.block)}` : ''}${sk('Shift', extraPic('dash', '#2f7f78'), '#7df0d2', p.dodgeCd / .9, 'dash')}${sk('T', extraPic('gate', '#3a6a78'), '#7df0d2', p.recall ? 1 - p.recall / 2.5 : 0, 'gate', !w.depth, p.recall > 0)}</div></div></div>
          <div class="drop two" data-at="1"><p>${paysInBlood(p) ? `<b>${Math.floor(p.blood)}</b><small>blood</small>` : `<b>${Math.floor(p.focus)}</b><small>of ${p.s.maxFocus}</small>`}</p></div>
          <div class="keys"><button data-o="gear" style="background-image:${extraPic('gear')}" aria-label="Gear"><kbd>I</kbd><span>Gear</span></button><button data-o="web" class="${p.p.points > 0 ? 'lit' : ''}" style="background-image:${extraPic('tree')}" aria-label="Skill tree"><kbd>P</kbd><span>Tree</span>${p.p.points > 0 ? `<em>${p.p.points}</em>` : ''}</button><button data-o="help" style="background-image:${extraPic('help')}" aria-label="Help"><kbd>H</kbd><span>Help</span></button><button class="menu" data-o="pause" aria-label="Menu"><i></i><span>Menu</span></button><button class="fill" aria-label="Full screen"><i></i><span>Full</span></button></div></div>
        <div class="where"><b>${w.wild ? WILD_NAME : w.depth ? bandOf(w.depth).name : 'Lanternreach'}</b><span>${w.wild ? (outAt(p.x) < .25 ? 'Near the gate' : outAt(p.x) < .5 ? 'Open moor' : outAt(p.x) < .8 ? 'Far from any light' : 'The standing stones') : w.depth ? `Floor ${w.depth}, ${w.left ?? w.enemies.length} left` : 'City of the Great Light'}</span>${w.open && outAt(p.x) >= LAWLESS ? '<span class="ail">Lawless ground: strangers may attack</span>' : ''}${p.heat ? `<span class="ail">Wanted, ${p.heat} of 5: you lose far more if you fall</span>` : ''}${w.debtor ? '<span class="bty">Someone is being held here</span>' : ''}${ail ? `<span class="ail">${TROUBLES[ail].name}: ${BREWS[TROUBLES[ail].brew].name} would help</span>` : ''}${!w.depth && this.gate ? `<span class="bty">Gate open to ${this.gateWild ? 'the Reach' : `floor ${this.gate}`}</span>` : ''}${p.p.bounty ? `<span class="bty">${ENEMIES[p.p.bounty.enemy].name}: ${p.p.bounty.done}/${p.p.bounty.need}</span>` : ''}${w.wild ? sackLine(p.sack) : ''}${w.depth ? `<span class="hint"><kbd>L</kbd> Names: ${['all', 'Tempered and up', 'Storied and up'][p.filter]}</span>` : ''}</div>
        ${boss ? `<div class="boss"><b>${ENEMIES[boss.kind].name}</b><div class="bar"><i style="width:${Math.max(0, boss.hp / boss.maxHp * 100)}%"></i></div></div>` : ''}
        ${prompt ? `<div class="prompt"><kbd>F</kbd> ${esc(prompt)}</div>` : ''}`
      if (!this.touch) this.hud.querySelectorAll<HTMLElement>('[data-at]').forEach(e => e.prepend(e.dataset.at === '0' ? this.lights.left : this.lights.right))
    }
    this.map(); if (this.panel === 'gear') this.drawDoll()
  }
  private map() {
    const w = this.world, m = w.map, p = this.me, c = this.mini.getContext('2d')!
    if (this.seenMap !== m) { this.seenMap = m; this.seen = new Uint8Array(m.w * m.h) }
    const seen = this.seen!
    if (w.depth) for (let y = -7; y <= 7; y++) for (let x = -9; x <= 9; x++) { const a = Math.floor(p.x) + x, b = Math.floor(p.y) + y; if (a >= 0 && b >= 0 && a < m.w && b < m.h) seen[b * m.w + a] = 1 }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 152, 120); const s = Math.min(152 / m.w, 120 / m.h)
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { if (w.depth && !seen[y * m.w + x]) continue; const k = solidAt(m, x, y); if (w.depth && !w.wild ? k === 1 : k && m.ground[y * m.w + x] !== 3) continue; c.fillStyle = w.depth && !w.wild ? bandOf(w.depth).moss[0]! : (w.wild ? ['#4f6a58', '#9d9490', '#b8b2a5', '#33556c'] : ['#547748', '#a59d91', '#cfc4b0', '#458b92'])[m.ground[y * m.w + x]!] ?? '#86a354'; c.fillRect(x * s, y * s, s + .3, s + .3) }
    const dot = (x: number, y: number, col: string, r = 3) => { c.fillStyle = col; c.fillRect(x * s - r / 2, y * s - r / 2, r, r) }
    if (!w.depth || p.p.folk.pell === 'freed' || seen[Math.floor(m.exit[1]) * m.w + Math.floor(m.exit[0])]) dot(m.exit[0], m.exit[1], '#7df0d2', 4)
    for (const o of w.lodes) if (o.left > 0 && seen[Math.floor(o.y) * m.w + Math.floor(o.x)]) dot(o.x, o.y, MATS[o.kind].colour, 3)
    if (w.debtor && seen[Math.floor(m.cell[1]) * m.w + Math.floor(m.cell[0])]) dot(m.cell[0], m.cell[1], '#ffe08a', 5)
    for (const d of w.drops) if (d.item && d.item.rarity > 1 && fit(p.p.cls, d.item) !== 'no') dot(d.x, d.y, RARITY_COLOUR[d.item.rarity], 3)
    for (const e of w.enemies) if (Math.hypot(e.x - p.x, e.y - p.y) < 9 || e.warned || e.title) dot(e.x, e.y, e.overdue ? '#ff3b5c' : '#e08a6a', e.overdue ? 5 : 2)
    m.props.filter(q => q.kind === 'npc').forEach(q => dot(q.x, q.y, '#ffe08a')); for (const o of Object.values(w.players)) if (o.id !== p.id) dot(o.x, o.y, w.open && o.team !== p.team ? '#ff5a4a' : CLASSES[o.p.cls].colour, 5); dot(p.x, p.y, '#ffffff', 4)
  }

  private item(it: Item | undefined, where: string, slot?: Slot) {
    if (!it) return `<div class="it empty"><small>${slot}</small> Nothing</div>`
    const worn = this.me.p.gear[slotFor(this.me.p, it)], cmp = where !== 'worn' && worn && it.power ? it.power - worn.power : 0
    return `<div class="it" style="--q:${RARITY_COLOUR[it.rarity]}">${art(baseOf(it)?.name ?? '', it.rarity, 54, 54)}<div class="hd"><b>${esc(it.name)}${it.forged ? ` +${it.forged}` : ''}</b><small>${RARITY[it.rarity]} ${weightOf(it) ?? ''} ${SLOT_NAME[it.slot]}, item level ${it.ilvl}</small></div><ul>${it.power ? `<li>${it.power} power${cmp ? ` <em class="${cmp > 0 ? 'up' : 'dn'}">${cmp > 0 ? '+' : ''}${cmp.toFixed(1)}</em>` : ''}</li>` : ''}${mods(it.mods)}</ul>${special(it)}${training(this.me.p.cls, it)}
      ${where === 'shop' ? `<div class="acts"><button data-buy="${it.id}" ${this.me.p.gold < shopPrice(it) ? 'disabled' : ''}>Buy for ${shopPrice(it)}</button></div>` : where === 'worn' ? '' : `<div class="acts">${canUse(this.me.p.cls, it) ? `<button data-eq="${it.id}">Equip</button>` : ''}${where === 'vault' && this.panel === 'npc' ? `<button data-sell="${it.id}">${sellValue(it) ? `Sell for ${sellValue(it)}` : 'Throw away'}</button>` : ''}</div>`}</div>`
  }
  private bag() { return this.world.depth ? this.me.pack : this.me.p.stash }
  private drawDoll() {
    const f = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.floor(performance.now() / 420) % 4, p = this.me.p, l = lookOf(this.trying ? { cls: p.cls, gear: { ...p.gear, [slotFor(p, this.trying)]: this.trying } } : p), key = l.key + f
    if (key === this.doll) return
    this.doll = key; const c = this.box.querySelector<HTMLCanvasElement>('.doll')?.getContext('2d'); if (!c) return
    c.drawImage(alcove(l.cls, PORTRAIT.w, PORTRAIT.h), 0, 0); c.drawImage(portrait(l, f), 0, 0)
  }
  /** Details for one item, with the real totals you would have after the swap. */
  private showCard(el: HTMLElement, it: Item, isWorn: boolean, /** At the bank: what a click does. */ word = '') {
    const p = this.me.p, to = isWorn ? el.dataset.worn as Slot : slotFor(p, it), now = derive(p), then = derive({ ...p, gear: { ...p.gear, [to]: isWorn ? undefined : it } }), blood = paysInBlood(this.me), ok = canUse(p.cls, it)
    const diff = COMPARE.flatMap(([k, n, u]) => { const d = +((then[k] as number) - (now[k] as number)).toFixed(1); return d && !(blood && k.startsWith('focus') || blood && k === 'maxFocus') ? [`<div class="${d > 0 ? 'up' : 'dn'}"><dt>${n}</dt><dd>${d > 0 ? '+' : ''}${d}${u}</dd></div>`] : [] }).join('')
    const old = p.gear[to]
    this.card.style.setProperty('--q', RARITY_COLOUR[it.rarity])
    this.card.innerHTML = `<header><b>${esc(it.name)}${it.forged ? ` +${it.forged}` : ''}</b><small>${RARITY[it.rarity]} ${weightOf(it) ?? ''} ${SLOT_NAME[it.slot]}, item level ${it.ilvl}</small></header>${it.power ? `<p class="pow"><b>${it.power}</b> power</p>` : ''}<ul>${mods(it.mods)}</ul>${special(it)}${training(p.cls, it)}
      ${isWorn || !ok ? '' : `<h4>${old ? `Instead of ${esc(old.name)}` : 'If you put it on'}</h4><dl>${diff || '<div><dt>No change</dt></div>'}</dl>`}${word ? this.touch ? `<footer class="do"><button class="main" data-do>${word}</button></footer>` : `<footer>Click to ${word.toLowerCase()}.</footer>` : this.touch ? `<footer class="do">${isWorn ? '<button class="main" data-do>Take off</button>' : `${ok ? '<button class="main" data-do>Equip</button>' : ''}<button data-drop>Drop</button>`}</footer>` : `<footer>${isWorn ? 'Worn. Click to take off.' : ok ? 'Click to equip. Right-click to drop.' : 'Sell it to Pim, or right-click to drop.'}</footer>`}`
    this.card.hidden = false
    const q = el.getBoundingClientRect(), w = this.card.offsetWidth, h = this.card.offsetHeight
    // Keep clear of the character, who is trying the item on: below the item, else above, else beside it.
    const under = q.bottom + 6 + h < innerHeight - 6, over = q.top - 6 - h > 6, beside = isWorn || !(under || over), store = (el.closest('.store') ?? this.box.querySelector('.store'))!.getBoundingClientRect()
    const x = beside ? (q.right + 10 + w < innerWidth - 6 ? q.right + 10 : q.left - w - 10) : Math.max(store.left, Math.min(q.left, store.right - w)), y = beside ? q.top : under ? q.bottom + 6 : q.top - 6 - h
    this.card.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, x))}px`; this.card.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, y))}px`
  }
  gear() {
    const p = this.me.p, s = this.me.s, deep = this.world.depth > 0, bag = this.bag(), max = deep ? PACK_MAX : STASH_MAX, c = CLASSES[p.cls], blood = paysInBlood(this.me)
    const scroll = this.box.querySelector('.cells')?.scrollTop ?? 0, st = (n: string, v: string) => `<div><dt>${n}</dt><dd>${v}</dd></div>`, sign = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(0)}%`
    const slot = (k: Slot) => {
      const it = p.gear[k], [label, w, h] = SLOT_ART[k], long = k === 'weapon' || k === 'off'
      return it ? `<button class="slot s-${k} r${it.rarity}" data-worn="${k}" style="--q:${RARITY_COLOUR[it.rarity]}" aria-label="${label}: ${esc(it.name)}. Take off">${art(baseOf(it)?.name ?? '', it.rarity, w, h, 2, long)}</button>`
        : `<div class="slot empty s-${k}" data-slot="${k}">${art(k === 'weapon' ? c.weapon : k === 'off' ? c.trained.off[0]! : GHOST[k], 0, w, h, 2, long)}<span>${label}</span></div>`
    }
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${esc(p.name)} <small>Level ${p.level} ${c.name}</small></h2><div class="kit"><section>
        <div class="rig"><div class="side">${slot('weapon')}${slot('hands')}${slot('boots')}</div><div class="stage"><canvas class="doll" width="${PORTRAIT.w}" height="${PORTRAIT.h}" role="img" aria-label="${c.name} wearing the equipped gear"></canvas>${slot('ring')}${slot('ring2')}${slot('charm')}</div><div class="side">${slot('helm')}${slot('body')}${slot('off')}</div></div>
        <div class="stats"><div><h3>Offence</h3><dl>${st('Power', String(s.power))}${st('Damage', sign(s.dmgPct))}${st('Elemental', sign(s.elePct))}${st('Critical', `${s.crit.toFixed(1)}%`)}${st('Critical damage', sign(s.critMult))}</dl></div>
        <div><h3>Defence</h3><dl>${st('Life', String(s.maxHp))}${st('Armour', s.armour.toFixed(0))}${st('Life per second', s.regen.toFixed(1))}${st('Leech', `${s.leech.toFixed(1)}%`)}${st('Reflect', `${s.thorns}%`)}</dl></div>
        <div><h3>Other</h3><dl>${blood ? st('Skills cost', 'Life') : st('Focus', String(s.maxFocus))}${st('Luck', s.luck.toFixed(0))}${st('Move speed', sign(s.speed))}${st('Cooldown', `${s.cdr.toFixed(0)}%`)}${st('Overdue slain', `${p.overdueSlain}, lost to ${p.overdueLosses}`)}</dl></div></div></section>
      <section class="store"><h3>${deep ? 'Pack' : 'Vault'} <small>${bag.length}/${max}</small></h3><p class="note">${deep ? 'Lost if you die here. Open a gate home to bank it.' : 'Safe. Nothing below can touch it.'} ${this.touch ? 'Tap an item to compare, equip or drop it.' : 'Right-click to drop.'}</p>
        <div class="cells">${Array.from({ length: Math.max(max, bag.length) }, (_, i) => { const it = bag[i]; return it ? `<button class="cell r${it.rarity} ${canUse(p.cls, it) ? '' : 'no'}" data-eq="${it.id}" style="--q:${RARITY_COLOUR[it.rarity]}" aria-label="${esc(it.name)}. ${canUse(p.cls, it) ? 'Equip' : 'Your class cannot use this'}">${art(baseOf(it)?.name ?? '', it.rarity, 50, 50)}</button>` : '<div class="cell"></div>' }).join('')}</div>
        <p class="coins">${p.gold} gold${deep && this.me.purse ? `, carrying ${this.me.purse}` : ''}</p>${matList(deep ? this.me.sack : p.mats)}</section></div>`
    this.trying = null; this.paint(); this.doll = ''; this.drawDoll(); this.card.hidden = true; this.box.querySelector('.cells')!.scrollTop = scroll
    const hover = (sel: string, find: (e: HTMLElement) => Item | undefined, isWorn: boolean) => this.box.querySelectorAll<HTMLElement>(sel).forEach(e => {
      const match = (on: boolean) => { const it = find(e); if (it && !isWorn) this.box.querySelector(`.s-${slotFor(p, it)}`)?.classList.toggle('target', on) }
      const show = () => { const it = find(e); if (it) { this.showCard(e, it, isWorn); if (!isWorn && canUse(p.cls, it)) { this.trying = it; match(true) } } }, hide = () => { this.card.hidden = true; this.trying = null; match(false) }
      e.setAttribute('aria-describedby', 'card'); e.onpointerenter = q => { if (q.pointerType !== 'touch') show() }; e.onfocus = () => { if (e.matches(':focus-visible')) show() }; e.onpointerleave = q => { if (q.pointerType !== 'touch') hide() }; e.onblur = () => { if (!this.touch) hide() }
    })
    hover('[data-eq]', e => bag.find(i => i.id === e.dataset.eq), false); hover('[data-worn]', e => p.gear[e.dataset.worn as Slot], true)
    this.box.querySelector<HTMLElement>('.cells')!.onscroll = () => { this.card.hidden = true; this.trying = null }
    const wear = (id: string) => { if (!this.act({ do: 'equip', id })) { this.say(`A ${c.name} cannot use that.`, 'bad'); return } this.changed(); this.gear() }, drop = (id: string) => { if (this.act({ do: 'drop', id })) { this.save(); this.gear(); if (!deep) this.say('On the ground. It will be gone when you leave the city.') } }
    const shed = (k: Slot) => { if (this.act({ do: 'shed', slot: k })) { this.changed(); this.gear() } else this.say(deep ? 'Your pack is full.' : 'The vault is full.', 'bad') }
    /** By touch, the first tap shows the details and the choice is made on the card. */
    const offer = (el: HTMLElement, it: Item | undefined, isWorn: boolean) => {
      if (!it) return
      this.box.querySelectorAll('.target').forEach(q => q.classList.remove('target')); el.classList.add('target'); this.trying = isWorn || !canUse(p.cls, it) ? null : it; this.showCard(el, it, isWorn)
      const go = this.card.querySelector<HTMLElement>('[data-do]'); if (go) go.onclick = () => isWorn ? shed(el.dataset.worn as Slot) : wear(it.id)
      const d = this.card.querySelector<HTMLElement>('[data-drop]'); if (d) d.onclick = () => drop(it.id)
    }
    this.box.onclick = e => { if (this.touch && !(e.target as HTMLElement).closest('[data-eq],[data-worn]')) { this.card.hidden = true; this.trying = null; this.box.querySelectorAll('.target').forEach(q => q.classList.remove('target')) } }
    this.on('.x', () => this.close()); this.on('[data-eq]', b => { if (this.touch) offer(b, bag.find(i => i.id === b.dataset.eq), false); else wear(b.dataset.eq!) })
    this.box.querySelectorAll<HTMLElement>('[data-eq]').forEach(b => b.addEventListener('contextmenu', e => { e.preventDefault(); if (!this.touch) drop(b.dataset.eq!) }))
    this.on('[data-worn]', b => { if (this.touch) offer(b, p.gear[b.dataset.worn as Slot], true); else shed(b.dataset.worn as Slot) })
  }

  /** The three ways to be this class, and what each has done to your abilities so far. */
  private callings(): string {
    const p = this.me.p, mine = callingOf(p), can = !mine || (!this.world.depth && p.gold >= recallCost(p)), keys = ['', 'Q', 'E', 'R'], openIt = this.find === '' && !mine && p.level >= 8
    return `<details class="callings" ${openIt ? 'open' : ''}><summary><b>${mine ? mine.name : 'Your calling'}</b> <small>${mine ? mine.about : p.level < 8 ? 'Opens at level 8. Free, and it changes your abilities' : 'Choose one. It is free, and it changes your abilities'}</small></summary><div class="calls">${CALLINGS.filter(c => c.cls === p.cls).map(c => `<section class="${c === mine ? 'on' : ''}"><h3>${c.name}</h3><p>${c.about}</p><ol>${c.steps.map((s, i) => `<li class="${p.level >= CALLING_LEVELS[i]! ? 'open' : ''}"><small>Level ${CALLING_LEVELS[i]}${s.skill ? `, ${keys[s.skill]}` : ''}</small><b>${s.name}</b><span>${s.text}</span></li>`).join('')}</ol>${c === mine ? '<em>Chosen</em>' : `<button data-call="${c.id}" ${p.level >= 8 && can ? '' : 'disabled'}>${mine ? `Change to this, ${recallCost(p)} gold` : 'Choose'}</button>`}</section>`).join('')}</div>${mine && this.world.depth ? '<p class="note">Sister Halfway in town can help you change it.</p>' : ''}</details>`
  }
  web() {
    const p = this.me.p, v = this.view, FULL = 2240, start = TREE[CLASSES[p.cls].startNode]!
    if (!v.z) { v.z = this.touch ? 4.4 : 2.6; v.x = -start.x * .8; v.y = -start.y * .8 }
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>Skill tree <small>${p.points < 0 ? `You owe ${-p.points} point${p.points === -1 ? '' : 's'}` : `${p.points} point${p.points === 1 ? '' : 's'} to spend`}, ${p.nodes.length} of ${TREE_NODES.length} taken</small></h2><div class="find"><input type="search" placeholder="Find: luck, armour, Avalanche" aria-label="Find nodes" value="${esc(this.find)}"><button data-fit>Show all</button><button data-me>My start</button></div>${this.callings()}<svg viewBox="${-FULL / 2} ${-FULL / 2} ${FULL} ${FULL}" tabindex="0" aria-label="Passive skill web"><g class="v"></g></svg><div class="tip">One point each level. Select a node beside one you own. Own a whole ring and its middle, and the lamp lights: the middle counts half as much again. Drag to pan, ${this.touch ? 'pinch' : 'scroll'} to zoom.</div>`
    const g = this.box.querySelector<SVGGElement>('.v')!, svg = this.box.querySelector('svg')!, tip = this.box.querySelector<HTMLElement>('.tip')!, field = this.box.querySelector('input')!
    const own = new Set(p.nodes), lit = new Set(lampsLit(p.nodes)), cols = ['#6fa8c9', '#9fe3ff', '#e0635c', '#8fd694', '#e8743c', '#ff9b52', '#f2d25c', '#c58bff']
    const words = (n: typeof start) => n.text ?? Object.entries(n.mods).map(([k, x]) => modLine(k, x!)).join(', ')
    g.innerHTML = TREE_NODES.flatMap(n => n.links.filter(l => l > n.id).map(l => { const o = TREE[l]!; return `<line x1="${n.x}" y1="${n.y}" x2="${o.x}" y2="${o.y}" class="${own.has(n.id) && own.has(l) ? 'on' : own.has(n.id) || own.has(l) ? 'near' : ''}"/>` })).join('') +
      TREE_NODES.map(n => { const r = { small: 8, notable: 14, keystone: 21 }[n.kind]; return `<g data-n="${n.id}" class="n ${n.kind} ${own.has(n.id) ? 'own' : canAllocate(p, n.id) ? 'can' : ''}" style="--c:${cols[n.arm]}" transform="translate(${n.x} ${n.y})">${n.kind === 'small' ? `<circle r="${r}"/>` : `<rect x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" transform="rotate(45)"/>`}${n.kind === 'keystone' ? `<text y="42">${n.name}</text>` : ''}</g>` }).join('')
    for (const l of LAMPS) { const n = TREE[l.id]!, on = lit.has(l.id), k = l.ring.filter(q => own.has(q)).length + (own.has(l.id) ? 1 : 0); if (!k) continue; const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); e.setAttribute('cx', String(n.x)); e.setAttribute('cy', String(n.y)); e.setAttribute('r', on ? '62' : '30'); e.setAttribute('class', on ? 'lampon' : 'lampoff'); if (!on) { e.setAttribute('pathLength', '7'); e.setAttribute('stroke-dasharray', `${k} 7`) } g.prepend(e) }
    const apply = () => g.setAttribute('transform', `scale(${v.z}) translate(${v.x} ${v.y})`); apply()
    const search = () => { this.find = field.value; const q = field.value.trim().toLowerCase(); svg.classList.toggle('finding', !!q); g.querySelectorAll<SVGElement>('[data-n]').forEach(e => { const n = TREE[e.dataset.n!]!; e.classList.toggle('hit', !!q && `${n.name} ${words(n)}`.toLowerCase().includes(q)) }) }; field.oninput = search; search()
    let drag: [number, number] | null = null, moved = 0
    // fingers: one drags, two pinch, and a tap finds the nearest node and offers it
    const tips = new Map<number, [number, number]>()
    const zoom = (cx: number, cy: number, f: number) => { const q = svg.getBoundingClientRect(), k = FULL / Math.min(q.width, q.height), x = (cx - q.left - q.width / 2) * k, y = (cy - q.top - q.height / 2) * k, was = v.z; v.z = Math.max(.9, Math.min(6, v.z * f)); v.x += x / v.z - x / was; v.y += y / v.z - y / was; apply() }
    const offer = (cx: number, cy: number) => {
      const q = svg.getBoundingClientRect(), k = FULL / Math.min(q.width, q.height) / v.z, x = (cx - q.left - q.width / 2) * k - v.x, y = (cy - q.top - q.height / 2) * k - v.y, n = [...TREE_NODES].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]!
      g.querySelectorAll('.sel').forEach(e => e.classList.remove('sel')); if (Math.hypot(n.x - x, n.y - y) > 30 * k) return
      g.querySelector(`[data-n="${n.id}"]`)!.classList.add('sel'); const can = !own.has(n.id) && canAllocate(p, n.id)
      tip.innerHTML = `${can ? '<button class="main">Take</button>' : ''}<b style="color:${cols[n.arm]}">${n.name}</b> <small>${n.kind === 'small' ? '' : n.kind}</small> ${words(n)}${own.has(n.id) ? ' <small>Owned</small>' : can ? '' : ' <small>Not within reach yet</small>'}`
      const b = tip.querySelector('button'); if (b) b.onclick = () => { if (this.act({ do: 'learn', id: n.id })) { this.changed(); this.web() } }
    }
    svg.onpointercancel = e => { tips.delete(e.pointerId); drag = null }
    svg.onpointerdown = e => { if (e.pointerType === 'touch') { tips.set(e.pointerId, [e.clientX, e.clientY]); if (tips.size > 1) { drag = null; moved = 99; return } } drag = [e.clientX, e.clientY]; moved = 0 }
    svg.onpointermove = e => {
      if (tips.has(e.pointerId)) {
        const other = [...tips].find(([id]) => id !== e.pointerId)?.[1], was = tips.get(e.pointerId)!; tips.set(e.pointerId, [e.clientX, e.clientY])
        if (other) { zoom((e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2, Math.hypot(e.clientX - other[0], e.clientY - other[1]) / Math.max(20, Math.hypot(was[0] - other[0], was[1] - other[1]))); return }
      }
      if (drag) { const k = FULL / Math.min(svg.clientWidth, svg.clientHeight) / v.z, dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); v.x += dx * k; v.y += dy * k; drag = [e.clientX, e.clientY]; apply() }
      const id = (e.target as Element).closest<SVGElement>('[data-n]')?.dataset.n
      if (id && e.pointerType !== 'touch') { const n = TREE[id]!; tip.innerHTML = `<b style="color:${cols[n.arm]}">${n.name}</b> <small>${n.kind === 'small' ? '' : n.kind}</small> ${words(n)}${own.has(id) ? ' <small>Owned</small>' : canAllocate(p, id) ? ' <small>Click to take</small>' : ''}` }
    }
    svg.onpointerup = e => { tips.delete(e.pointerId); drag = null; if (e.pointerType === 'touch') { if (moved < 14) offer(e.clientX, e.clientY); return } if (moved > 6) return; const id = (e.target as Element).closest<SVGElement>('[data-n]')?.dataset.n; if (id && this.act({ do: 'learn', id })) { this.changed(); this.web() } }
    svg.onpointerleave = e => { tips.delete(e.pointerId); drag = null }
    svg.onwheel = e => { e.preventDefault(); const q = svg.getBoundingClientRect(), k = FULL / Math.min(q.width, q.height), mx = (e.clientX - q.left - q.width / 2) * k, my = (e.clientY - q.top - q.height / 2) * k, was = v.z; v.z = Math.max(.9, Math.min(6, v.z * (e.deltaY < 0 ? 1.12 : .89))); v.x += mx / v.z - mx / was; v.y += my / v.z - my / was; apply() }
    this.on('[data-call]', b => { const id = b.dataset.call!; if (this.act({ do: 'calling', id })) { this.changed(); this.web(); this.say(`You have answered: ${CALLINGS.find(c => c.id === id)!.name}.`, 'good') } })
    this.on('.x', () => this.close()); this.on('[data-fit]', () => { v.x = v.y = 0; v.z = 1; apply() }); this.on('[data-me]', () => { v.z = this.touch ? 4.4 : 2.6; v.x = -start.x * .8; v.y = -start.y * .8; apply() })
  }
  /** Where the shaft can take you: where you left off, or the top of any dungeon you have reached. */
  shaft() {
    const p = this.me.p, tops = DUNGEONS.length && Array.from({ length: Math.ceil(p.deepest / 3) }, (_, i) => i * 3 + 1).filter(d => d < p.floor)
    const row = (d: number, main: boolean) => `<button class="${main ? 'main' : ''}" data-d="${d}"><b>Floor ${d}</b> ${bandOf(d).name}${main && p.deepest ? '<small>where you left off</small>' : ''}</button>`
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>The Shaft</h2><p>${p.deepest ? 'Every time you go down, the floors have moved.' : 'Everyone starts at the top.'}</p><h3>Before floor ${p.floor}</h3>${needs(p, p.floor)}${this.gate ? `<div class="gate"><p>Your gate to ${this.gateWild ? 'the Reach' : `floor ${this.gate}`} is still open. It leads back to exactly where you were.</p><button class="main" data-back>Step through the gate</button><p class="note">Going down the shaft instead closes it.</p></div>` : ''}<div class="floors">${row(p.floor, !this.gate)}${(tops || []).map(d => row(d, false)).reverse().join('')}</div>
      ${p.grudge ? `<p class="dread">${esc(p.grudge.name)} is on floor ${p.grudge.depth}, wearing ${p.grudge.gear.length} of your things.${p.floor === p.grudge.depth ? '' : ` <button data-d="${p.grudge.depth}">Go after it</button>`}</p>` : ''}
      ${DUNGEONS.map((n, i) => ({ n, i, left: DEBTORS.filter(d => Math.floor((d.floor - 1) / 3) === i && !p.folk[d.id]).length })).filter(q => q.left && p.deepest > q.i * 3).map(q => `<p class="note">Still held in ${q.n.startsWith('The') ? q.n : 'the ' + q.n}, floors ${q.i * 3 + 1} to ${q.i * 3 + 3}: ${q.left}</p>`).join('')}`
    this.on('.x', () => this.close()); this.on('[data-d]', b => { this.close(); this.travel(+b.dataset.d!) }); this.on('[data-back]', () => { this.close(); this.back() })
  }
  /** The East Gate, and what is worth knowing before going through it. */
  reach() {
    const p = this.me.p, far = Math.max(4, p.deepest)
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>The East Gate</h2><p>Beyond it is ${WILD_NAME}: no walls, no floors, and no lamps. The ground is soft for the first mile. By the standing stones it is as bad as floor ${far}, and something large lives there.</p><p>Dig what you find and carry it home. Brannoch can make things from it.</p>${this.gate ? `<div class="gate"><p>Your gate to ${this.gateWild ? 'the Reach' : `floor ${this.gate}`} is still open. It leads back to exactly where you were.</p><button class="main" data-back>Step through the gate</button><p class="note">Walking out instead closes it.</p></div>` : ''}
      <h3>What is out there</h3>${matList(p.mats, true)}<p class="note">Fall, and you lose what you gathered and carried. What you wear, and your floor in the shaft, are safe.</p><div class="acts"><button class="${this.gate ? '' : 'main'}" data-go>Walk out</button></div>`
    this.on('.x', () => this.close()); this.on('[data-go]', () => { this.close(); this.travel(1, true) }); this.on('[data-back]', () => { this.close(); this.back() })
  }
  /** The smith's cart at a shared gate: the same bench, but the server does the making. */
  yard() {
    const y = this.box.scrollTop, q = this.box.querySelector('.what')?.scrollTop ?? 0, held = (document.activeElement as HTMLElement | null)?.getAttributeNames().find(k => k.startsWith('data-'))
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>The Smith's Cart</h2><p>Brannoch's nephew keeps it just inside the gate's light. What you make goes in your pack.</p>${this.bench()}${this.stove()}`; this.paint()
    this.on('.x', () => this.close()); this.on('[data-mk]', b => { this.make.name = b.dataset.mk!; this.yard() }); this.on('[data-st]', b => { this.make.stone = b.dataset.st as Stone; this.yard() }); this.on('[data-fine]', () => { this.make.fine = !this.make.fine; this.yard() })
    this.on('[data-brew]', b => { if (this.act({ do: 'brew', id: b.dataset.brew as 'mend' })) this.yard() })
    this.on('[data-craft]', b => { (b as HTMLButtonElement).disabled = true; this.act({ do: 'craft', id: this.make.name, stone: this.make.stone || null, fine: this.make.fine }) })
    this.box.scrollTop = y; const w = this.box.querySelector('.what'); if (w) w.scrollTop = q; if (held) this.box.querySelector<HTMLElement>(held === 'data-mk' ? `[data-mk="${this.make.name}"]` : held === 'data-st' ? `[data-st="${this.make.stone}"]` : `[${held}]`)?.focus({ preventScroll: true })
  }
  /** Sister Halfway's stove: what each floor asks for, made from what the Reach grows. */
  private stove(): string { const p = this.me.p; return `<h3>The stove</h3>${matList(p.mats)}<div class="brews">${BREW_IDS.map(id => { const b = BREWS[id]; return `<div class="brew" style="--m:${b.colour}"><b>${b.name}</b><span>${b.about}</span><span class="cost">${Object.entries(b.cost).map(([k, n]) => `<span class="${(p.mats[k as 'iron'] ?? 0) < n! ? 'short' : ''}" style="--m:${MATS[k as 'iron'].colour}">${n} ${MATS[k as 'iron'].name}</span>`).join(' ')}</span><button data-brew="${id}" ${canBrew(p, id) ? '' : 'disabled'}>${(p.brews[id] ?? 0) >= b.max ? 'You can carry no more' : `Brew ${b.makes}`} (have ${p.brews[id] ?? 0})</button></div>` }).join('')}</div>` }
  /** Before the stairs: what waits below, and whether you are ready for it. */
  descend: () => void = () => {}
  below() {
    const d = this.world.depth + 1; this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>Floor ${d} <small>${biomeOf(d).name}</small></h2><p>${biomeOf(d).about}</p><h3>What people take with them</h3>${needs(this.me.p, d)}<div class="acts"><button class="main" data-go>Go down</button><button data-stay>Not yet</button></div><p class="note">You can go down without any of it. Lampwort and Grave Salt grow in the Reach, and Sister Halfway brews them.</p>`
    this.on('.x', () => this.close()); this.on('[data-stay]', () => this.close()); this.on('[data-go]', () => { this.close(); this.descend() }); this.box.querySelector<HTMLElement>('[data-go]')?.focus()
  }
  private make = { name: '', stone: '' as Stone | '', fine: false }
  /** Brannoch's bench: pick a thing, pick what goes into it, see what it costs. */
  private bench(): string {
    const p = this.me.p, all = craftable(p), k = this.make, b = all.find(q => q.name === k.name) ?? all[0]!; k.name = b.name
    const cost = craftCost(b, k.stone || null, k.fine), deep = !!this.world.depth, bag = deep ? this.me.pack : p.stash, most = deep ? PACK_MAX : STASH_MAX, ok = canCraft(p, cost, bag, most), stat = (s: Stone) => STAT_LABEL[stoneStat(b.slot, s)].replace(/^% /, '')
    return `<h3>Make something new</h3>${matList(p.mats)}<div class="bench"><div class="what">${all.map(q => `<button data-mk="${q.name}" class="${q === b ? 'on' : ''}" aria-pressed="${q === b}">${art(q.name, 1, 40, 40)}<span>${q.name}<small>${SLOT_NAME[q.slot]}</small></span></button>`).join('')}</div>
      <div class="how"><b>${b.name}</b><p class="note">Item level ${Math.max(1, p.deepest * 2 - 1)}, Tempered at least. Go deeper in the shaft and he can make better.</p><div class="set"><button data-st="" class="${k.stone ? '' : 'on'}" aria-pressed="${!k.stone}">No stone</button>${STONES.map(s => `<button data-st="${s}" class="${k.stone === s ? 'on' : ''}" aria-pressed="${k.stone === s}" style="--m:${MATS[s].colour}">${MATS[s].name}<small>sure of ${stat(s)}</small></button>`).join('')}</div><button data-fine class="${k.fine ? 'on' : ''}" aria-pressed="${k.fine}">Work in three Relic Shards <small>Storied at least</small></button>
      <p class="cost">${MAT_IDS.filter(m => cost[m]).map(m => `<span class="${(p.mats[m] ?? 0) < cost[m]! ? 'short' : ''}" style="--m:${MATS[m].colour}">${cost[m]} ${MATS[m].name}</span>`).join('')}</p><button class="main" data-craft ${ok ? '' : 'disabled'}>${bag.length >= most ? deep ? 'Your pack is full' : 'The vault is full' : ok ? 'Make it' : 'Not enough material'}</button></div></div>`
  }
  /** The conversation with someone who is held below. `done` is set once it is settled. */
  debtor(done: 'freed' | 'taken' | null) {
    const d = DEBTORS.find(q => q.id === this.held)!, me = this.me, can = canFree(me, d.id), keep = keepsake(me.p), echo = d.echo && me.p.folk[d.echo.who] ? d.echo[me.p.folk[d.echo.who]!] : '', cost = d.id === 'orr' ? `${freeCost(me.p)} gold. You have ${me.p.gold + me.purse}.` : d.id === 'wenna' ? (keep ? `The orchard keeps your ${esc(me.p.gear[keep]!.name)}.` : 'You are not wearing anything it wants. A weapon does not count.') : d.cost
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><div class="who"><canvas width="60" height="56"></canvas><div><h2>${d.name} <small>${d.role}</small></h2>${done ? `<blockquote>${done === 'freed' ? d.freed : d.taken}</blockquote>` : [...d.story, ...(echo ? [echo] : [])].map(t => `<p>${t}</p>`).join('') + `<blockquote>${d.plea}</blockquote>`}</div></div>
      ${done ? `<p class="${done === 'freed' ? 'perk' : 'note'}">${done === 'freed' ? d.perk : d.gone}</p><button class="main" data-leave>Go on</button>` : `<div class="choice"><button data-free ${can ? '' : 'disabled'}><b>Pay, and let them go</b><span>${cost}</span></button><button data-take><b>Collect what they owe</b><span>${d.reward}</span></button></div><button data-leave>Not yet</button>`}`
    const c = this.box.querySelector('canvas')!.getContext('2d')!; if (done !== 'taken') { const s = debtorSprite(d.id, 2); c.drawImage(s, 30 - s.width / 2, 52 - s.ay) }
    this.on('.x', () => this.close()); this.on('[data-leave]', () => this.close())
    for (const [sel, free] of [['[data-free]', true], ['[data-take]', false]] as const) this.on(sel, () => { if (this.act({ do: 'settle', id: d.id, free })) { this.save(); this.debtor(free ? 'freed' : 'taken') } })
  }

  /** `again` redraws the same conversation where it was. */
  talk(again = false) {
    const top = again ? this.box.scrollTop : 0, down = again ? [...this.box.querySelectorAll('.what,.cells')].map(e => e.scrollTop) : []
    const p = this.me.p, n = this.npc < NPCS.length ? NPCS[this.npc]! : DEBTORS[this.npc - NPCS.length]!, fates = Object.values(p.folk), mood = fates.filter(f => f === 'taken').length > fates.filter(f => f === 'freed').length ? 'taken' : 'freed'
    let line = n.lines[this.line % n.lines.length]!
    if (this.npc < NPCS.length) { if (fates.length && this.line % 2 === 0) line = MOOD[mood][n.id]!; else if (!fates.length && n.id === 'sister') line = 'There are people held in the Ossuary. Not bones. People. Nobody goes back for them once they can go deeper.' }
    const tie = TIES[n.id], fate = tie && p.folk[tie.who]; if (fate && this.line % 3 !== 2) line = tie[fate]
    let body = ''
    if (n.actions.includes('guild')) body += `<h3>Guilds</h3><div class="guilds">${(Object.keys(GUILDS) as GuildId[]).map(k => { const g = GUILDS[k]; return `<div class="guild" style="--c:${g.colour}"><b>${g.name}</b><i>${g.motto}</i><p>${g.about}</p><p class="perk">${g.perk}</p>${p.guild === k ? `<span>Member, rank ${guildRank(p)} (${p.standing} standing)</span>` : `<button data-g="${k}">${p.guild ? 'Switch, standing resets' : 'Join'}</button>`}</div>` }).join('')}</div>`
    if (n.actions.includes('bounty')) { const b = p.bounty; body += `<h3>Bounty board</h3>${b ? `<p>Clear ${b.need} ${ENEMIES[b.enemy].name}s (${b.done}/${b.need}). Weak to ${ENEMIES[b.enemy].weak.map(e => ELEMENT_NAME[e].toLowerCase()).join(' and ')}. Pays ${b.gold} gold and ${b.xp} experience.</p>${b.done >= b.need ? '<button class="main" data-claim>Collect pay</button>' : ''}` : '<button data-bounty>Take a bounty</button>'}` }
    if (n.actions.includes('smith')) body += this.bench() + `<h3>Reforge worn gear</h3><p class="note">Each reforge improves an item by 8%, up to five times. You have ${p.gold} gold.</p>${SLOTS.filter(s => p.gear[s]).map(s => { const it = p.gear[s]!; return `<div class="line">${art(baseOf(it)?.name ?? '', it.rarity, 40, 40)}<span style="color:${RARITY_COLOUR[it.rarity]}">${esc(it.name)} +${it.forged}</span><button data-f="${s}" ${it.forged >= 5 || p.gold < forgeCost(it) ? 'disabled' : ''}>${it.forged >= 5 ? 'Finished' : `Reforge for ${forgeCost(it)}`}</button></div>` }).join('') || '<p>You have nothing on. The vault may have a spare.</p>'}`
    if (n.actions.includes('vault')) body += `<h3>Vault ${p.stash.length}/${STASH_MAX}</h3>${p.gear.weapon ? '' : '<button class="main" data-loan>Borrow a weapon</button>'}<div class="grid">${p.stash.map(i => this.item(i, 'vault')).join('') || '<p class="note">Empty for now.</p>'}</div>`
    if (n.actions.includes('respec')) body += `<h3>Unpick the skill tree</h3><p>Return every point you have spent. Costs ${respecCost(p)} gold.</p><button data-r ${p.nodes.length < 2 || p.gold < respecCost(p) ? 'disabled' : ''}>Unpick everything</button>`
    if (n.actions.includes('brew')) body += this.stove()
    if (n.actions.includes('bank')) body += this.strongbox()
    if (n.actions.includes('shop')) { if (this.solo) this.me.shelf ??= restock(p, this.r); const shelf = this.me.shelf ?? []; body += `<h3>For sale</h3><p class="note">You have ${p.gold} gold. ${this.solo ? 'New stock each time you come home.' : 'New stock every four hours.'}</p><div class="grid">${shelf.map(i => this.item(i, 'shop')).join('') || '<p class="note">All sold.</p>'}</div>` }
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>${n.name} <small>${n.role}</small></h2><blockquote>${line}</blockquote>${'perk' in n ? `<p class="perk">${n.perk}</p>` : ''}${body}`
    this.paint()
    const redo = () => this.talk(true), re = () => { this.changed(); redo() }
    /** Online, the server settles anything left to chance, and the panel redraws when it answers. */
    const ask = (a: Act, b?: HTMLElement) => { const ok = this.act(a); if (ok && !this.solo && byChance(a)) { if (b) (b as HTMLButtonElement).disabled = true } else re(); return ok }
    this.on('.x', () => this.close()); this.on('[data-g]', b => ask({ do: 'guild', id: b.dataset.g as GuildId })); this.on('[data-bounty]', b => ask({ do: 'bounty' }, b))
    this.on('[data-claim]', () => { if (ask({ do: 'claim' })) this.say('Paid in full.', 'good') }); this.on('[data-f]', b => ask({ do: 'forge', slot: b.dataset.f as Slot })); this.on('[data-r]', () => ask({ do: 'respec' }))
    this.on('[data-mk]', b => { this.make.name = b.dataset.mk!; redo() }); this.on('[data-st]', b => { this.make.stone = b.dataset.st as Stone; redo() }); this.on('[data-fine]', () => { this.make.fine = !this.make.fine; redo() })
    this.on('[data-craft]', b => ask({ do: 'craft', id: this.make.name, stone: this.make.stone || null, fine: this.make.fine }, b))
    this.on('[data-brew]', b => { if (ask({ do: 'brew', id: b.dataset.brew as 'mend' })) this.say(`${BREWS[b.dataset.brew as 'mend'].name} made.`, 'good') })
    if (!n.actions.includes('bank')) this.on('[data-eq]', b => ask({ do: 'equip', id: b.dataset.eq! })); this.on('[data-sell]', b => ask({ do: 'sell', id: b.dataset.sell! }))
    this.on('[data-buy]', b => { if (ask({ do: 'buy', id: b.dataset.buy! })) this.say('Sent to your vault.', 'good'); else this.say('The vault is full.', 'bad') })
    this.on('[data-loan]', () => ask({ do: 'loan' }))
    if (n.actions.includes('bank')) this.counter(ask)
    if (again) { this.card.hidden = true; this.box.scrollTop = top; this.box.querySelectorAll('.what,.cells').forEach((e, i) => { e.scrollTop = down[i] ?? 0 }) }
  }
  /** The vault beside the bank. A click sends a thing across. */
  private strongbox(): string {
    const p = this.me.p, b = this.me.bank ?? emptyBank(), mine = MAT_IDS.some(k => p.mats[k]), theirs = MAT_IDS.some(k => b.mats[k]), can = (ok: boolean) => ok ? '' : 'disabled'
    const cells = (list: Item[], max: number, way: string, word: string) => `<div class="cells">${Array.from({ length: Math.min(max, Math.max(14, Math.ceil((list.length + 1) / 7) * 7)) }, (_, i) => { const it = list[i]; return it ? `<button class="cell r${it.rarity} ${canUse(p.cls, it) ? '' : 'no'}" data-${way}="${it.id}" style="--q:${RARITY_COLOUR[it.rarity]}" aria-label="${esc(it.name)}. ${word}">${art(baseOf(it)?.name ?? '', it.rarity, 50, 50)}</button>` : '<div class="cell"></div>' }).join('')}</div>`
    return `<div class="boxes"><section class="store"><h3>Your vault <small>${p.stash.length}/${STASH_MAX}</small></h3><p class="note">For ${esc(p.name)} alone. ${this.touch ? 'Tap' : 'Click'} to put in the bank.</p>${cells(p.stash, STASH_MAX, 'in', 'Put in the bank')}</section>
      <section class="store"><h3>The bank <small>${b.items.length}/${BANK_MAX}</small></h3><p class="note">Shared by all your ${this.solo ? 'characters on this device' : 'online characters'}.</p>${cells(b.items, BANK_MAX, 'out', 'Take out')}</section></div>
      <h3>Gold</h3><p>You have <b>${p.gold}</b>. The bank holds <b>${b.gold}</b>.</p><div class="acts"><button data-gold="100" ${can(p.gold > 0)}>Put in 100</button><button data-gold="${BANK_GOLD}" ${can(p.gold > 0)}>Put in all</button><button data-gold="-100" ${can(b.gold > 0)}>Take out 100</button><button data-gold="${-BANK_GOLD}" ${can(b.gold > 0)}>Take out all</button></div>
      <h3>Materials</h3><div class="boxes"><section>${matList(p.mats)}<div class="acts"><button data-mats="1" ${can(mine)}>Put in all</button></div></section><section>${matList(b.mats)}<div class="acts"><button data-mats="" ${can(theirs)}>Take out all</button></div></section></div>`
  }
  private counter(ask: (a: Act) => boolean) {
    const { p } = this.me
    for (const [way, act, word, from, full] of [['in', 'store', 'Put in the bank', p.stash, 'The bank is full.'], ['out', 'fetch', 'Take out', this.me.bank?.items ?? [], 'Your vault is full.']] as const) this.box.querySelectorAll<HTMLElement>(`[data-${way}]`).forEach(e => {
      const id = e.dataset[way]!, it = from.find(q => q.id === id)!, go = () => { if (!ask({ do: act, id })) this.say(full, 'bad') }, show = () => this.showCard(e, it, false, word)
      e.onpointerenter = q => { if (q.pointerType !== 'touch') show() }; e.onpointerleave = q => { if (q.pointerType !== 'touch') this.card.hidden = true }; e.onfocus = () => { if (e.matches(':focus-visible')) show() }; e.onblur = () => { if (!this.touch) this.card.hidden = true }
      e.onclick = () => { if (!this.touch) { go(); return } this.box.querySelectorAll('.target').forEach(q => q.classList.remove('target')); e.classList.add('target'); show(); const b = this.card.querySelector<HTMLElement>('[data-do]'); if (b) b.onclick = go }
    })
    this.box.onclick = e => { if (this.touch && !(e.target as HTMLElement).closest('[data-in],[data-out]')) this.card.hidden = true }
    this.on('[data-gold]', b => ask({ do: 'gold', n: +b.dataset.gold! })); this.on('[data-mats]', b => ask({ do: 'mats', into: !!b.dataset.mats }))
  }
  help() {
    const keys = ['all', 'Tempered and up', 'Storied and up'], full = canFill()
    this.box.innerHTML = `<button class="x" aria-label="Close">Close</button><h2>How it works</h2>${this.touch ? `<ul class="help"><li><b>Left thumb</b> move. The stick appears wherever you put your thumb.</li><li><b>Attack</b> hold the big button. It picks the nearest enemy for you.</li><li><b>Skills</b> tap to use one on the nearest enemy, or drag and let go to aim it yourself. Dragging works on the attack too.</li><li><b>Block</b> appears if you carry a shield. Hold it to stop attacks from the front. It costs stamina.</li><li><b>Dash</b> goes the way you are moving. You are untouchable for a moment, and it breaks you out of roots.</li><li><b>Items</b> tap a name on the ground, or the button that appears when you are close.</li>${MARKS}<li><b>Gate home</b> stand still for 2.5 seconds without being hit. The gate stays open, so you can come back to the same spot.</li><li>Fall, and you start again one floor higher. Go home alive, and you keep your floor.</li></ul>
      <div class="opts"><button data-names>Item names: ${keys[this.me.filter]}</button>${full ? '<button data-full>Full screen</button>' : ''}</div>${HOME_STEPS}` : `<ul class="help"><li><kbd>W A S D</kbd> move, mouse aims</li><li><kbd>LMB</kbd> <kbd>Q</kbd> <kbd>E</kbd> <kbd>R</kbd> skills. Hold the attack: most classes build up to a bigger final blow</li><li><kbd>RMB</kbd> hold to raise a shield, if you carry one in your other hand. It stops attacks from the front and costs stamina. Raise it just in time and the attacker is stunned</li><li><kbd>1</kbd> <kbd>2</kbd> the powers of a special weapon or off-hand. <kbd>3</kbd> drink a draught</li><li><b>Bosses</b> hold the way down on every floor. Walk into the room and it shuts behind you. Friends can still come in, but anyone who falls waits outside until it is over.</li><li><kbd>Shift</kbd> dash. You are untouchable for a moment, and it breaks you out of roots</li><li><kbd>F</kbd> pick up, talk, take the stairs. Or click an item's name to pick it up.</li>${MARKS}<li><kbd>L</kbd> hide the names of common items</li><li><kbd>T</kbd> open a gate home. Stand still for 2.5 seconds without being hit. The gate stays open, so you can come back to the same spot.</li><li><kbd>I</kbd> gear. Right-click an item there to drop it.</li><li>Fall, and you start again one floor higher. Go home alive, and you keep your floor.</li></ul>`}
      <h3>Sound</h3><div class="sound"><label>Music <input type="range" min="0" max="1" step=".05" value="${volume.music}" data-vol="music"></label><label>Effects <input type="range" min="0" max="1" step=".05" value="${volume.effects}" data-vol="effects"></label><button data-mute aria-pressed="${volume.mute}"><kbd>M</kbd> ${volume.mute ? 'Sound is off' : 'Sound is on'}</button></div>
      <h3>Know your enemy</h3><table><tr><th>Enemy</th><th>Weak to</th><th>Resists</th><th>How it fights</th></tr>${DUNGEONS.map((name, i) => { const met = [...ROSTER[i]!, ...WARDENS.slice(i * 3, i * 3 + 3)].filter(k => ENEMIES[k].minDepth <= Math.max(1, this.me.p.deepest)); return `<tr><th colspan="4" class="den">${name} <small>floors ${i * 3 + 1} to ${i * 3 + 3}</small></th></tr>${met.map(k => ENEMIES[k]).map(e => `<tr><td title="${e.lore}">${e.boss ? `<b>${e.name}</b>` : e.name}</td><td>${e.weak.map(x => `<span style="color:${EL_COLOUR[x]}">${ELEMENT_NAME[x]}</span>`).join(', ')}</td><td>${e.resist.map(x => ELEMENT_NAME[x]).join(', ')}</td><td>${e.trick}</td></tr>`).join('') || '<tr><td colspan="4" class="note">You have not been this deep.</td></tr>'}` }).join('')}</table>
      <h3>${WILD_NAME}</h3><p>Leave by the East Gate, at the end of the city's east road. Stand by a seam, a fallen giant or a cairn and press ${this.touch ? 'the button that appears' : '<kbd>F</kbd>'} to dig. A step or a blow stops you. The further from the gate, the better the stones and the worse the company. Carry it home and Brannoch the smith can make gear from it.</p><table><tr><th>Creature</th><th>Weak to</th><th>Resists</th><th>How it fights</th></tr>${[...WILD, WILD_BOSS, ...TERRORS].map(k => ENEMIES[k]).map(e => `<tr><td title="${e.lore}">${e.boss ? `<b>${e.name}</b>` : e.name}</td><td>${e.weak.map(x => `<span style="color:${EL_COLOUR[x]}">${ELEMENT_NAME[x]}</span>`).join(', ')}</td><td>${e.resist.map(x => ELEMENT_NAME[x]).join(', ')}</td><td>${e.trick}</td></tr>`).join('')}</table>
      <h3 class="dread">Overdue</h3><p>Rarely, something below has grown far past its floor. It glows red and you will be warned. Die to it and you lose <b>everything you carry and everything you wear</b>. It stays on that floor with a name, wearing your things, until you go back and take them. Beat any Overdue for the best equipment in the game. Your level, skill tree and vault are always safe.</p>`
    this.box.querySelectorAll<HTMLInputElement>('[data-vol]').forEach(r => { r.oninput = () => { volume[r.dataset.vol as 'music' | 'effects'] = +r.value; applyVolume() } }); this.on('[data-mute]', () => { volume.mute = !volume.mute; applyVolume(); this.help() })
    this.on('[data-names]', () => { this.me.filter = prefs.names = (this.me.filter + 1) % 3; keepPrefs(); this.help() })
    this.on('[data-full]', () => { void fill().then(() => this.help()) })
    this.on('.x', () => this.close())
  }
  /** The last fall was to another player. */ robbed = false
  dead(overdue: boolean, lost: Item[], gold: number, by: string, mats: Mats, home: () => void) {
    this.panel = 'dead'; this.box.hidden = false; this.box.className = `panel p-dead ${overdue ? 'over' : ''}`
    this.box.innerHTML = `<h2>${overdue ? 'Collected' : 'You fell'}</h2><p>${overdue ? `${this.me.p.grudge ? `<b>${esc(this.me.p.grudge.name)}</b>, an Overdue ${by},` : `The Overdue ${by}`} took everything you had on you. It is still down there on floor ${this.world.depth}, wearing it.` : this.robbed ? `${esc(by)} beat you and took a share of what you had gathered. The rest is still on you, and so is everything you were wearing.` : `${by} ended the run. What you were carrying is gone. What you were wearing came home.`}</p><p class="note">${this.solo ? this.world.wild ? 'The Reach will have shifted by the time you go back. Your floor in the shaft has not changed.' : `You will go back in at floor ${this.me.p.floor}.` : 'You will get up where this floor began. Your saved character is not touched.'}</p><ul class="lost">${gold ? `<li>${gold} gold</li>` : ''}${MAT_IDS.filter(k => mats[k]).map(k => `<li style="color:${MATS[k].colour}">${mats[k]} ${MATS[k].name}</li>`).join('')}${lost.map(i => `<li style="color:${RARITY_COLOUR[i.rarity]}">${esc(i.name)}</li>`).join('') || (gold || Object.keys(mats).length ? '' : '<li>Nothing lost</li>')}</ul><button class="main">Wake in Lanternreach</button>`
    this.on('.main', home)
  }
}
export { bankHaul }
