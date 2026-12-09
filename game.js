// URINAL KING 本体。盤面の規則は sim.js、絵は art.js、ステージ表は stages.js
import * as S from './sim.js?v=4'
import { STAGES } from './stages.js?v=4'
import { drawPerson, drawUrinal, drawBackground, lookFor } from './art.js?v=4'

const $ = id => document.getElementById(id)
const PARS = [1, 3, 4, 5, 7, 5, 6, 2, 4, 3]
const TIME_SCALE = 1.6          // stages.js の秒数に掛ける（ゆっくり進める）
const SITE = 'https://tom3games.com/play/urinal-king/'
const SAVE_KEY = 'urinalKing1'
const DEV = /[?&]dev=1/.test(location.search)
const TOUCH = matchMedia('(pointer:coarse)').matches

// ---------------- 保存と言語 ----------------
let save = { stars: new Array(STAGES.length).fill(0), lang: null, muted: false }
try { const j = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (j) save = { ...save, ...j } } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) } catch (e) {} }
let lang = save.lang || (/^ja/i.test(navigator.language || '') ? 'ja' : 'en')
const q = /[?&]lang=(ja|en)/.exec(location.search); if (q) lang = q[1]
let T = window.TXT[lang]

// ---------------- 音 ----------------
const snd = n => 'snd/' + n + '.mp3'
Snd.def({
  amb: snd('amb'), flush: snd('flush'), doorIn: snd('door_in'), doorOut: snd('door_out'),
  step: [snd('step1'), snd('step2'), snd('step3')], squeak: [snd('squeak1'), snd('squeak2')], slap: [snd('slap1'), snd('slap2')],
  cough: snd('cough'), sneeze: snd('sneeze'), win: snd('win'), lose: snd('lose'), ding: snd('ding'),
  gig: [snd('gigA'), snd('gigB'), snd('gigC')], fufu: [1, 2, 3, 4, 5].map(i => snd('fufu' + i)), haha: [1, 2, 3, 4, 5].map(i => snd('haha' + i)), grn: [snd('grn_01'), snd('grn_02'), snd('grn_03')],
})
Snd.setMute(!!save.muted)
const SND_FILES = [...new Set(Object.values(Snd.files).flat())]

// ---------------- 状態 ----------------
const cv = $('cv'), ctx = cv.getContext('2d')
const G = { state: 'load', stage: 0, sim: null, sel: null, gt: 0, paused: false, hist: [], busy: 0, epoch: 0, speed: 1, hintStep: 0, clear: null, fx: [], timers: [], amb: 2, t: 0, stars: 0 }
const V = {}            // id -> 見た目
let L = null            // レイアウト
let bgCache = null, bgKey = ''
const CANCEL = { cancel: true }

const sleep = s => new Promise((res, rej) => { G.timers.push({ t: s, res, rej, ep: G.epoch }) })
function run(fn) { const ep = G.epoch; G.busy++; return fn().catch(e => { if (e !== CANCEL) { console.error(e); window.__errs && window.__errs.push('run: ' + (e && e.message)) } }).finally(() => { if (ep === G.epoch) { G.busy--; if (!G.busy) G.speed = 1 } }) }

// ---------------- レイアウト ----------------
function layout() {
  const W = innerWidth, H = innerHeight
  const playing = G.state === 'play' || G.state === 'res' || G.state === 'clear'
  const n = playing && G.sim ? G.sim.n : 6
  let top, bottom
  if (playing) { top = $('hud').getBoundingClientRect().bottom + 20; bottom = $('ctl').getBoundingClientRect().top - 8 }
  else { top = $('sign').getBoundingClientRect().bottom + 6; bottom = $('bottomT').getBoundingClientRect().top - 4 }
  if (G.state === 'res') bottom = H * 0.9
  top = Math.max(0, top); bottom = Math.max(top + 120, bottom)
  const avail = bottom - top, fy = bottom - Math.max(26, avail * 0.1)
  const sw = (W - 28) / n, u = Math.min(sw * 0.88, (fy - top - 14) / 4.45)
  L = { W, H, n, sw, x0: 14, u, fy, top, bottom }
}
const cx = i => L.x0 + (i + 0.5) * L.sw

// ---------------- 人の見た目 ----------------
function mkV(p) {
  const look = lookFor(p.type, p.id)
  return { id: p.id, type: p.type, look, slot: p.pos, x: 0, yoff: 0, scale: 1, t: Math.random() * 10, an: null, walk: null, phase: 0, shiv: 0, nextShiv: 2 + Math.random() * 6, face: 0 }
}
function syncVisuals() {
  const ids = new Set(G.sim.people.map(p => p.id))
  for (const id in V) if (!ids.has(+id)) delete V[id]
  for (const p of G.sim.people) { if (!V[p.id]) V[p.id] = mkV(p); const v = V[p.id]; v.slot = p.pos; v.x = cx(p.pos); v.yoff = 0; v.an = null; v.walk = null; v.scale = 1 }
}
const Hof = v => 3.9 * L.u * v.look.hs
const ARM_DEF = { player: 'front', timid: 'front', normal: 'front', cocky: 'akimbo', hot: 'fist', phone: 'phone', muscle: 'front', king: 'front' }
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x)

function poseOf(v) {
  const H = Hof(v), a = v.an, def = ARM_DEF[v.type], P = { arms: [def, def], bob: Math.sin(v.t * 1.7 + v.id) * 0.0016 * H, lean: 0, turn: 0, tilt: 0, shake: 0, blush: 0, grin: 0, hunch: 0, sy: 1, walk: 0, cape: 0 }
  if (v.type === 'phone') { P.hunch = 0.012; P.tilt = 0.06 }
  if (v.type === 'timid') P.hunch = 0.012
  if (v.shiv > 0) { P.shake = Math.sin(v.t * 70) * 0.004 * H; P.bob -= 0.004 * H }
  if (v.walk) { P.walk = v.phase; P.bob = -Math.abs(Math.sin(v.phase)) * 0.012 * H; P.arms = def === 'fist' ? ['fist', 'fist'] : ['front', 'front'] }
  if (!a) return P
  const k = a.k, e = ease(a.t / (a.dur || 1)), d = a.dir || 0, tt = a.t
  if (k === 'lean') { P.lean = d * 0.2 * e; P.turn = d * 0.95 * e; P.tilt = d * 0.1 * e }
  else if (k === 'laugh') {
    P.turn = d * 0.95; P.grin = 1
    if (!a.big) {
      P.lean = d * 0.17 + Math.sin(tt * 26) * 0.012; P.tilt = d * 0.1 + Math.sin(tt * 18) * 0.05; P.shake = Math.sin(tt * 60) * 0.0035 * H
      if (a.var === 0) P.arms = d < 0 ? ['mouth', def] : [def, 'mouth']
      else { P.bob = -Math.abs(Math.sin(tt * 14)) * 0.012 * H; P.arms = ['front', 'front'] }
    } else {
      P.lean = -d * 0.2 * Math.min(1, tt * 6) + Math.sin(tt * 30) * 0.03; P.tilt = -d * 0.28; P.shake = Math.sin(tt * 75) * 0.006 * H; P.bob = -Math.abs(Math.sin(tt * 16)) * 0.02 * H
      P.arms = a.var === 0 ? (d < 0 ? ['point', 'front'] : ['front', 'point']) : a.var === 1 ? ['up', 'up'] : ['mouth', 'mouth']
    }
  } else if (k === 'react') {
    const ty = v.type, tw = -d  // d は NPC から見てプレイヤーのいる向き
    P.blush = 0.6 * e
    if (ty === 'timid') { P.hunch = 0.05; P.sy = 1 - 0.05 * e; P.shake = Math.sin(tt * 55) * 0.0045 * H; P.arms = ['shield', 'shield']; P.blush = 0.9 * e; P.turn = tw * 0.6 }
    else if (ty === 'normal') { P.turn = tw * 0.95 * e; P.tilt = tw * 0.1; P.blush = 0.5 * e; P.lean = -tw * 0.05; P.arms = ['front', 'front'] }
    else if (ty === 'cocky') { P.tilt = -0.1 * e; P.lean = -tw * 0.04; P.blush = 0.2 * e; P.bob = -0.006 * H * e }
    else if (ty === 'hot') { P.blush = 1; P.shake = Math.sin(tt * 40) * 0.005 * H; P.arms = ['fist', 'fist']; P.turn = tw * 0.9 * e; P.lean = tw * 0.08 * e }
    else if (ty === 'phone') { P.tilt = -0.1 * e; P.blush = 0 }
    else if (ty === 'muscle') { P.arms = ['flex', 'flex']; P.sy = 1 + 0.025 * e; P.shake = Math.sin(tt * 35) * 0.003 * H; P.blush = 0.3 * e }
    else if (ty === 'king') { P.arms = ['up', 'up']; P.cape = e; P.tilt = -0.14 * e; P.blush = 0 }
    if (a.stuck) { P.shake = Math.sin(tt * 45) * 0.006 * H }
  } else if (k === 'relief') { P.tilt = -0.12 * e; P.hunch = -0.012 * e; P.bob = Math.sin(tt * 3 + v.id) * 0.004 * H; P.arms = [def === 'phone' ? 'front' : def, def === 'phone' ? 'front' : def] }
  else if (k === 'warn') { P.shake = Math.sin(v.t * 60) * 0.004 * H }
  return P
}

// ---------------- 演出（効果） ----------------
const FXT = {
  ja: { weak: ['クスッ', 'ぷぷっ', 'ニヤ…'], big: ['ブハッ!', 'ガハハ!', 'ギャハハ!'], timid: 'ひっ!', normal: 'えっ?', cocky: 'ふっ', hot: 'ムカッ!', phone: '…', muscle: 'ムキッ', king: 'ほう', stuck: 'ぐぬぬ', phoneIgn: '(無視)' },
  en: { weak: ['heh', 'pfft', 'hehe'], big: ['HA!', 'BWAHA!', 'HAHAHA!'], timid: 'eek!', normal: 'huh?', cocky: 'heh', hot: 'GRR!', phone: '...', muscle: 'FLEX', king: 'hm?', stuck: 'argh', phoneIgn: '' },
}
function headPos(v) { const H = Hof(v); return { x: v.x + (v.look && 0), y: L.fy + v.yoff - 0.93 * H * (v.scale || 1) } }
function popText(v, txt, col = '#fff', size = 17, up = 0.0) {
  if (!txt) return; const h = headPos(v)
  G.fx.push({ k: 'text', x: h.x, y: h.y - 0.06 * Hof(v) - up, vy: -34, life: 0.95, t: 0, txt, col, size: Math.min(size, L.sw * 0.55 + 6) })
}
function emit(k, v, n = 1) {
  const h = headPos(v), H = Hof(v)
  for (let i = 0; i < n; i++) {
    if (k === 'sweat') G.fx.push({ k, x: h.x + (Math.random() < 0.5 ? -1 : 1) * 0.08 * H, y: h.y, vx: (Math.random() - 0.5) * 20, vy: -30, life: 0.7, t: 0 })
    if (k === 'steam') G.fx.push({ k, x: h.x + (Math.random() - 0.5) * 0.1 * H, y: h.y - 0.05 * H, vy: -45, life: 0.8, t: 0 })
    if (k === 'tear') G.fx.push({ k, x: h.x + (Math.random() < 0.5 ? -1 : 1) * 0.09 * H, y: h.y, vx: (Math.random() - 0.5) * 70, vy: -60, life: 0.7, t: 0 })
    if (k === 'dust') G.fx.push({ k, x: v.x + (Math.random() - 0.5) * 0.2 * H, y: L.fy + v.yoff, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 12, life: 0.45, t: 0 })
    if (k === 'star') G.fx.push({ k, x: h.x + (Math.random() - 0.5) * 0.4 * H, y: h.y + Math.random() * 0.2 * H, vy: -20, life: 0.9, t: 0 })
  }
}
function drawFx() {
  for (const f of G.fx) {
    const p = f.t / f.life, a = 1 - p * p
    ctx.globalAlpha = Math.max(0, a)
    if (f.k === 'text') { const sc = 0.7 + 0.5 * Math.min(1, f.t * 9); ctx.save(); ctx.translate(f.x, f.y); ctx.scale(sc, sc); ctx.font = `900 ${f.size}px "Hiragino Sans",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#143a6b'; ctx.strokeText(f.txt, 0, 0); ctx.fillStyle = f.col; ctx.fillText(f.txt, 0, 0); ctx.restore() }
    else if (f.k === 'sweat' || f.k === 'tear') { ctx.fillStyle = '#8fd4ff'; ctx.beginPath(); ctx.ellipse(f.x, f.y, 2.2, 3.4, 0, 0, 6.3); ctx.fill() }
    else if (f.k === 'steam') { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(f.x, f.y, 3 + p * 6, 0, 6.3); ctx.fill() }
    else if (f.k === 'dust') { ctx.fillStyle = 'rgba(240,235,220,.8)'; ctx.beginPath(); ctx.arc(f.x, f.y, 2 + p * 4, 0, 6.3); ctx.fill() }
    else if (f.k === 'star') { ctx.fillStyle = '#fff6b0'; ctx.beginPath(); const r = 3 + (1 - p) * 3; for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, rr = i % 2 ? r * 0.4 : r; ctx.lineTo(f.x + Math.cos(an) * rr, f.y + Math.sin(an) * rr) } ctx.closePath(); ctx.fill() }
    else if (f.k === 'marks') { // 笑いの放射線（後ろ姿でも笑っていると分かる）
      ctx.strokeStyle = f.col; ctx.lineWidth = 2.5; ctx.lineCap = 'round'
      for (let i = -2; i <= 2; i++) { const an = -Math.PI / 2 + i * 0.5 + f.side * 0.3, r0 = f.r * (0.9 + p * 0.5), r1 = r0 + f.r * 0.45; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(an) * r0, f.y + Math.sin(an) * r0); ctx.lineTo(f.x + Math.cos(an) * r1, f.y + Math.sin(an) * r1); ctx.stroke() }
    }
  }
  ctx.globalAlpha = 1
}
function addMarks(v, big) { const h = headPos(v); G.fx.push({ k: 'marks', x: h.x, y: h.y, r: Hof(v) * 0.1, side: 0, life: big ? 1.0 : 0.7, t: 0, col: big ? '#ffd34d' : '#fff' }) }

// ---------------- 音の小道具 ----------------
const stepSfx = v => Snd.play('step', { vol: 0.28, jitter: 0.1 })
// ニヤッ＝ふふ程度の短い含み笑い。爆笑＝3つの型（いきなり爆笑／ふふ…からの爆笑／爆笑にくすくすが重なる）を毎回ランダムに
function laughSfx(big) {
  const r = Math.random, rt = () => 0.92 + r() * 0.14
  if (!big) { Snd.play('fufu', { vol: 0.45 + r() * 0.2, rate: rt() }); return }
  const k = r()
  if (k < 0.34) Snd.play('haha', { vol: 0.95, rate: rt() })
  else if (k < 0.67) { Snd.play('fufu', { vol: 0.5, rate: rt() }); Snd.play('haha', { vol: 0.95, rate: rt(), delay: 0.42 }) }
  else { Snd.play('haha', { vol: 0.9, rate: rt() }); Snd.play('gig', { vol: 0.4, rate: 0.9, delay: 0.3 }) }
}
function reactSfx(v, big) {
  const t = v.type
  if (t === 'timid') Snd.play('squeak', { vol: 0.7, rate: 1.1 })
  else if (t === 'hot') { Snd.play('slap', { vol: 0.8, rate: 0.8 }); Snd.play('grn', { vol: 0.7, rate: 0.7, delay: 0.1 }) }
  else if (t === 'muscle') { Snd.play('grn', { vol: 0.8, rate: 0.55 }) }
  else if (t === 'cocky') Snd.play('grn', { vol: 0.55, rate: 0.75 })
  else if (t === 'king') Snd.play('ding', { vol: 0.35, rate: 0.7 })
  else if (t === 'phone') { /* 無視 */ }
  else Snd.play('grn', { vol: 0.6, rate: 1.0 })
}

// ---------------- 歩く ----------------
async function walkTo(v, slot, opt = {}) {
  const x0 = v.x, x1 = cx(slot), dist = Math.abs(x1 - x0), dur = Math.max(0.42, dist / (L.u * (opt.fast ? 6.5 : 4.8)))
  const y0 = opt.fromY || 0, y1 = opt.toY || 0
  v.walk = { x0, x1, y0, y1, t: 0, dur, arc: opt.noArc ? 0 : 0.55 }
  v.slot = slot; let nextStep = 0
  const my = G.epoch
  while (v.walk && v.walk.t < v.walk.dur) { await sleep(1 / 30); if (v.walk && v.walk.t >= nextStep) { stepSfx(v); nextStep += 0.24 } }
  v.walk = null; v.x = x1; v.yoff = y1; v.phase = 0
}

// ---------------- 覗き込み ----------------
async function playPeek(me, tv, lv, to) {
  const big = lv === 'big', d = Math.sign(tv.x - me.x) || 1
  me.an = { k: 'lean', dir: d, t: 0, dur: 0.26 }; await sleep(0.28)
  const vr = Math.floor(Math.random() * (big ? 3 : 2))
  me.an = { k: 'laugh', dir: d, big, var: vr, t: 0, dur: 99 }
  laughSfx(big); addMarks(me, big); popText(me, FXT[lang][big ? 'big' : 'weak'][Math.floor(Math.random() * 3)], big ? '#ffd34d' : '#fff', big ? 22 : 17)
  if (big) emit('tear', me, 3)
  await sleep(0.3)
  tv.an = { k: 'react', dir: -d, t: 0, dur: 0.35, stuck: to == null }
  reactSfx(tv, big)
  const tx = FXT[lang][tv.type] || ''
  if (to == null && tv.type !== 'phone') popText(tv, FXT[lang].stuck, '#ffb4a8', 16)
  else popText(tv, tx, '#fff', 16)
  if (tv.type === 'timid' || tv.type === 'normal') emit('sweat', tv, 2)
  if (tv.type === 'hot') { emit('steam', tv, 4); await sleep(0.2); emit('steam', tv, 3) }
  await sleep(big ? 0.55 : 0.4)
  if (me.an) me.an = null
  if (to != null) {
    tv.an = tv.type === 'hot' ? { k: 'react', dir: -d, t: 0.4, dur: 0.4 } : null
    if (tv.type === 'hot') { emit('dust', tv, 3) }
    await walkTo(tv, to, { fast: tv.type === 'hot' || tv.type === 'timid' })
    tv.an = null
    if (tv.type === 'hot') emit('dust', tv, 4)
  } else { await sleep(0.3); tv.an = null }
}

async function doPeek(id, lv) {
  if (G.busy || G.state !== 'play') return
  G.hist.push({ sim: S.clone(G.sim), gt: G.gt }); updUndo()
  G.sel = null; hideHint()
  const me = V[0], tv = V[id], r = S.peek(G.sim, id, lv)
  await run(async () => { await playPeek(me, tv, lv, r.to) ; })
  afterAction()
}
async function doWalk(slot) {
  if (G.busy || G.state !== 'play') return
  G.hist.push({ sim: S.clone(G.sim), gt: G.gt }); updUndo()
  G.sel = null
  if (!S.walk(G.sim, slot)) { G.hist.pop(); updUndo(); return }
  if (G.hintStep === 2) hideHint()
  await run(async () => { await walkTo(V[0], slot) })
  afterAction()
}
function afterAction() { updCtl(); if (G.state === 'play' && !G.busy && S.solved(G.sim)) clearSeq() }

// ---------------- 入退場（時間で起こる） ----------------
async function doEvent() {
  const e = S.nextEvent(G.sim); if (!e) return
  if (e.kind === 'exit') {
    const v = V[e.id]; S.fire(G.sim); G.sel = G.sel === e.id ? null : G.sel
    await run(async () => {
      if (v) {
        v.an = { k: 'warn', t: 0, dur: 99 }; popText(v, lang === 'ja' ? 'ふぅ' : 'ahh', '#fff', 16); await sleep(0.7); v.an = null
        Snd.play('flush', { vol: 0.5, dest: 'muf' }); Snd.play('doorOut', { vol: 0.5, delay: 0.4 })
        v.walk = { x0: v.x, x1: v.x, y0: 0, y1: L.H - L.fy + Hof(v) * 0.5, t: 0, dur: 1.0, arc: 0 }; let ns = 0
        while (v.walk && v.walk.t < v.walk.dur) { await sleep(1 / 30); if (v.walk && v.walk.t >= ns) { stepSfx(v); ns += 0.26 } }
        v.walk = null
      }
      delete V[e.id]
    })
  } else {
    const r = S.fire(G.sim), p = S.byId(G.sim, e.id); const v = V[e.id] = mkV(p); v.x = cx(r.slot); v.yoff = L.H - L.fy + Hof(v) * 0.5; v.slot = r.slot
    await run(async () => {
      Snd.play('doorIn', { vol: 0.6 }); Snd.play('ding', { vol: 0.25 })
      await sleep(0.25)
      await walkTo(v, r.slot, { fromY: v.yoff, toY: 0, noArc: true })
      if (e.pol === 'ky') popText(v, FXT[lang].king === 'ほう' ? 'どっこいしょ' : 'oof', '#ffb4a8', 15)
    })
  }
  afterAction()
}

// ---------------- クリア ----------------
async function clearSeq() {
  const sim = G.sim; G.state = 'clear'; G.sel = null; updCtl()
  await run(async () => {
    await sleep(0.45)
    for (const id in V) { V[id].an = { k: 'relief', t: 0, dur: 0.5 } }
    Snd.duck(0.3, 2.2); Snd.play('flush', { vol: 1 }); Snd.play('win', { vol: 0.8, delay: 0.3 })
    const t = $('toast'); t.textContent = T.toast; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on')
    for (let i = 0; i < 10; i++) for (const id in V) if (Math.random() < 0.3) emit('star', V[id], 1)
    await sleep(1.7)
    t.classList.remove('on')
    const act = sim.peeks + sim.moves, par = PARS[G.stage]
    const stars = act <= par + 1 ? 3 : act <= par + 4 ? 2 : 1
    G.stars = stars; save.stars[G.stage] = Math.max(save.stars[G.stage] || 0, stars); persist()
    showResult(stars, act)
  })
}

// ---------------- 画面 ----------------
function show(id, on) { $(id).hidden = !on }
function setState(s) { G.state = s; show('vTitle', s === 'title'); show('vPlay', s === 'play' || s === 'clear'); show('vRes', s === 'res'); layoutSoon() }
let layoutNeed = true; const layoutSoon = () => { layoutNeed = true }

function startStage(i) {
  G.epoch++; G.timers.length = 0; G.busy = 0
  G.stage = i; const st = STAGES[i]; G.sim = S.create(st); G.sim.events = st.events.map(e => ({ ...e, t: e.t * TIME_SCALE })); G.sel = null; G.gt = 0; G.hist = []; G.fx.length = 0; G.paused = false
  for (const id in V) delete V[id]
  $('plN').textContent = String(i + 1).padStart(2, '0'); $('plS').textContent = T.stage
  setState('play'); layout(); syncVisuals()
  G.hintStep = save.stars[0] > 0 && i === 0 ? -1 : (i === 0 ? 0 : i === 1 && !save.stars[1] ? 2 : -1)
  updHint(); updCtl(); updUndo(); updDoor()
  Snd.loop('amb', snd('amb'), 0.3)
  window.__stageStarted = (window.__stageStarted || 0) + 1
}
function showResult(stars, act) {
  const i = G.stage, sim = G.sim
  setState('res')
  $('sT').textContent = T.sTitle; $('sSub').textContent = T.sSub(i + 1)
  document.querySelectorAll('.hk').forEach((h, k) => h.classList.toggle('on', k < stars))
  $('sSay').textContent = T.say[stars]
  const rows = [sim.peeks, sim.big, sim.moves, PARS[i]]
  $('ledger').innerHTML = T.led.map((l, k) => `<span>${l}</span><b>${rows[k]}</b>`).join('')
  $('bNext').hidden = i + 1 >= STAGES.length; $('bNext').textContent = T.next
  $('bAgain').textContent = T.again
  G.shotBlob = null; makeShot(i, stars, rows).then(b => { G.shotBlob = b; window.__shot = b ? b.size : 0 })
  Snd.play('ding', { vol: 0.3 })
}

// 共有用の画像（清掃点検表）
async function makeShot(i, stars, rows) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1100; const g = c.getContext('2d')
  g.fillStyle = '#5d8e8a'; g.fillRect(0, 0, 900, 1100)
  g.fillStyle = 'rgba(255,255,255,.18)'; for (let x = 0; x < 900; x += 90) g.fillRect(x, 0, 2, 1100); for (let y = 0; y < 1100; y += 90) g.fillRect(0, y, 900, 2)
  g.save(); g.translate(450, 560); g.rotate(-0.02); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-330, -450, 670, 920)
  g.fillStyle = '#f7f3e8'; g.fillRect(-340, -460, 680, 920); g.strokeStyle = 'rgba(40,70,120,.14)'; g.lineWidth = 2; for (let y = -400; y < 440; y += 56) { g.beginPath(); g.moveTo(-340, y); g.lineTo(340, y); g.stroke() }
  g.fillStyle = '#6a7278'; g.fillRect(-90, -478, 180, 40)
  const F = 'Hiragino Sans,Hiragino Kaku Gothic StdN,system-ui,sans-serif'
  g.fillStyle = '#16222b'; g.textAlign = 'center'; g.font = `900 52px ${F}`; g.fillText(T.sTitle, 0, -370); g.fillRect(-300, -345, 600, 5)
  g.font = `700 26px ${F}`; g.fillStyle = '#59656d'; g.fillText(T.sSub(i + 1) + '  URINAL KING', 0, -300)
  for (let k = 0; k < 3; k++) { const x = (k - 1) * 200, y = -170, on = k < stars; g.save(); g.translate(x, y); g.rotate([-0.14, 0.09, -0.05][k]); g.lineWidth = 9; g.strokeStyle = on ? '#c8312b' : 'rgba(200,49,43,.25)'; g.beginPath(); g.arc(0, 0, 80, 0, 6.3); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 66, 0, 6.3); g.stroke(); g.fillStyle = g.strokeStyle; g.font = `900 78px ${F}`; g.textBaseline = 'middle'; g.fillText('検', 0, 4); g.restore() }
  g.fillStyle = '#2a3a46'; g.font = `800 34px ${F}`; g.textBaseline = 'alphabetic'; g.fillText(T.say[stars], 0, -30)
  g.textAlign = 'left'; g.font = `700 36px ${F}`
  T.led.forEach((l, k) => { const y = 60 + k * 64; g.fillStyle = '#16222b'; g.textAlign = 'left'; g.fillText(l, -270, y); g.fillStyle = '#1d3f8f'; g.textAlign = 'right'; g.fillText(String(rows[k]), 270, y); g.strokeStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.moveTo(-290, y + 18); g.lineTo(290, y + 18); g.stroke() })
  g.textAlign = 'center'; g.fillStyle = '#143a6b'; g.font = `900 40px ${F}`; g.fillText('tom3games.com/play/urinal-king', 0, 380)
  g.restore()
  return new Promise(res => c.toBlob(b => res(b), 'image/png'))
}

// ---------------- 操作盤 ----------------
// ボタンの顔（絵文字は使わず SVG で描く）。ニヤッ＝半目と片側だけ上がる口、爆笑＝への字の目と大きく開いた口と涙
const ICO_SMIRK = '<svg class="face" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13"/><path d="M8.8 12.6h5.2M18.2 12.6h5.2"/><path d="M10.2 14.2q1.4.9 2.8 0M19.6 14.2q1.4.9 2.8 0" class="pu"/><path d="M11 21.2q5.6 1.9 10.4-3.4"/><path d="M21.2 16.9l1.5.5"/></svg>'
const ICO_ROAR = '<svg class="face" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13"/><path d="M8.6 13.6l2.7-2.4 2.7 2.4M18 13.6l2.7-2.4 2.7 2.4"/><path class="mo" d="M9.4 17.6h13.2q-.9 7.4-6.6 7.4t-6.6-7.4z"/><path class="tr" d="M4.2 14.4q-1.9 3 0 4.4 1.9-1.4 0-4.4zM27.8 14.4q-1.9 3 0 4.4 1.9-1.4 0-4.4z"/></svg>'
function updUndo() { $('bUndo').disabled = !G.hist.length || G.busy > 0 || G.state !== 'play' }
function selInfo() {
  if (G.sel == null || !G.sim) return null
  const t = S.byId(G.sim, G.sel); if (!t) return null
  const me = S.byId(G.sim, 0), adj = Math.abs(t.pos - me.pos) === 1
  return { t, adj, w: adj ? S.dest(G.sim, t.id, 'weak') : null, b: adj ? S.dest(G.sim, t.id, 'big') : null }
}
function updCtl() {
  const info = $('info'), si = selInfo(), bw = $('bWeak'), bb = $('bBig')
  bw.innerHTML = ICO_SMIRK + `<span>${T.weak}</span>`; bb.innerHTML = ICO_ROAR + `<span>${T.big}</span>`
  const busy = G.busy > 0 || G.state !== 'play'
  if (!si) { info.className = 'idle'; info.textContent = T.idle; bw.disabled = bb.disabled = true; updUndo(); return }
  const ty = si.t.type, tab = S.TYPES[ty]
  info.className = ''; info.innerHTML = `<span class="tag">${T.types[ty]}</span><span>${si.adj ? T.rule(ty, tab.weak, tab.big) : T.farInfo}</span>`
  bw.disabled = bb.disabled = !si.adj || busy
  updUndo()
}
function updHint() {
  const h = $('hint'); if (G.hintStep < 0) { h.classList.add('off'); return }
  const step = G.hintStep === 0 && G.sel != null ? 1 : G.hintStep
  h.textContent = T.hints[step]; h.classList.remove('off')
}
function hideHint() { G.hintStep = -1; $('hint').classList.add('off') }
function updDoor() {
  const d = $('door'), e = G.sim && S.nextEvent(G.sim)
  if (!e || e.kind !== 'enter' || G.state !== 'play') { d.classList.remove('on'); return }
  const left = e.t - G.gt, p = Math.max(0, Math.min(1, 1 - left / (14 * TIME_SCALE)))
  d.classList.toggle('on', left < 14 * TIME_SCALE); d.classList.toggle('ky', e.pol === 'ky')
  $('doorT').textContent = T.door[e.pol]; d.querySelector('b').style.width = (p * 100) + '%'
}

// ---------------- 入力 ----------------
function slotAt(x, y) {
  if (!L || y < L.top - 10 || y > L.bottom + 14) return -1
  const i = Math.floor((x - L.x0) / L.sw); return i >= 0 && i < L.n ? i : -1
}
cv.addEventListener('pointerdown', e => {
  Snd.init(); if (G.state !== 'play') return
  if (G.busy) { G.speed = 3; return }
  if (G.paused) return
  const r = cv.getBoundingClientRect(), i = slotAt(e.clientX - r.left, e.clientY - r.top)
  tapSlot(i)
})
function tapSlot(i) {
  if (G.busy || G.state !== 'play' || G.paused) return
  if (i < 0) { G.sel = null; updCtl(); updHint(); return }
  const who = G.sim.people.find(p => p.pos === i)
  if (who) { G.sel = who.id === 0 ? null : (G.sel === who.id ? null : who.id); Snd.play('ding', { vol: 0.12, rate: 1.4 }) }
  else { if (G.sel != null) G.sel = null; doWalk(i); return }
  updCtl(); updHint()
}
$('bWeak').onclick = () => { Snd.init(); if (G.sel != null) doPeek(G.sel, 'weak') }
$('bBig').onclick = () => { Snd.init(); if (G.sel != null) doPeek(G.sel, 'big') }
$('bUndo').onclick = () => {
  if (G.busy || !G.hist.length) return
  const h = G.hist.pop(); G.sim = S.clone(h.sim); G.gt = h.gt; G.sel = null; syncVisuals(); updCtl(); updUndo(); updDoor(); Snd.play('squeak', { vol: 0.3, rate: 1.5 })
}
function pause(on) { if (G.state !== 'play') return; G.paused = on; show('vPause', on) }
$('bPause').onclick = () => { Snd.init(); pause(true) }
$('bResume').onclick = () => pause(false)
$('bRetry').onclick = () => { pause(false); startStage(G.stage) }
$('bToTitle').onclick = () => { pause(false); toTitle() }
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') pause(true) })
$('bAgain').onclick = () => { Snd.init(); startStage(G.stage) }
$('bNext').onclick = () => { Snd.init(); startStage(Math.min(STAGES.length - 1, G.stage + 1)) }
$('bPost').onclick = () => {
  const text = T.share(G.stage + 1, G.stars)
  const file = G.shotBlob && typeof File === 'function' ? new File([G.shotBlob], 'urinal-king.png', { type: 'image/png' }) : null
  if (file && navigator.canShare && TOUCH && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], text: text + '\n' + SITE }).catch(() => {}); return }
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(SITE), '_blank', 'noopener')
}
function setMuteIcon() {
  const on = !save.muted
  const svg = on ? '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>'
  $('bSnd').innerHTML = svg; $('bSnd2').innerHTML = svg
}
const toggleSnd = () => { save.muted = !save.muted; Snd.init(); Snd.setMute(save.muted); persist(); setMuteIcon() }
$('bSnd').onclick = toggleSnd; $('bSnd2').onclick = toggleSnd
$('bLang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; save.lang = lang; persist(); applyLang() }

function applyLang() {
  T = window.TXT[lang]; document.documentElement.lang = lang
  $('tS').textContent = T.sub; $('bStart').textContent = T.start; $('bStagesT').textContent = T.stages; $('bHowT').textContent = T.how
  $('bLang').textContent = lang === 'ja' ? 'EN' : 'JA'
  const n = save.stars.filter(s => s > 0).length; $('bestT').textContent = n ? T.best(n) : T.bestNone
  $('howT').textContent = T.howT; $('howList').innerHTML = [T.how1, T.how2, T.how3, T.how4].map(h => `<li><b>${h[0]}</b><span>${h[1]}</span></li>`).join('')
  $('howNote').textContent = T.howNote; $('bHowClose').textContent = T.close; $('bStClose').textContent = T.close
  $('stT').textContent = T.stagesT; $('paT').textContent = T.pauseT; $('bResume').textContent = T.resume; $('bRetry').textContent = T.retry; $('bToTitle').textContent = T.toTitle
  $('plS').textContent = T.stage; $('loadT').textContent = T.loading
  $('howCredit').textContent = 'SFX: rubberduck, bart, AntumDeluge, Kenney, PWL, stilgar, Neo139, Nocturnal_Vanguard, crueltyinc (CC0 / PD)'
  if (G.state === 'play' || G.state === 'clear') { updCtl(); updHint(); updDoor() }
  if (G.state === 'res') { $('sT').textContent = T.sTitle; $('sSub').textContent = T.sSub(G.stage + 1); $('sSay').textContent = T.say[G.stars]; const r = [G.sim.peeks, G.sim.big, G.sim.moves, PARS[G.stage]]; $('ledger').innerHTML = T.led.map((l, k) => `<span>${l}</span><b>${r[k]}</b>`).join(''); $('bNext').textContent = T.next; $('bAgain').textContent = T.again }
  buildStages()
}
function buildStages() {
  $('stGrid').innerHTML = ''
  STAGES.forEach((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'st'; const ok = i === 0 || save.stars[i - 1] > 0 || save.stars[i] > 0
    b.disabled = !ok; b.innerHTML = `${i + 1}<small>${'検'.repeat(save.stars[i] || 0)}</small>`
    b.onclick = () => { Snd.init(); show('vStages', false); startStage(i) }; $('stGrid').appendChild(b)
  })
}
$('bStart').onclick = () => { Snd.init(); Snd.play('ding', { vol: 0.3 }); const i = save.stars.findIndex(s => !s); startStage(i < 0 ? 0 : i) }
$('bHow').onclick = () => { Snd.init(); show('vHow', true) }
$('bHowClose').onclick = () => show('vHow', false)
$('bStages').onclick = () => { Snd.init(); buildStages(); show('vStages', true) }
$('bStClose').onclick = () => show('vStages', false)
function toTitle() { G.epoch++; G.timers.length = 0; G.busy = 0; G.sim = null; for (const id in V) delete V[id]; setState('title'); applyLang(); layout(); titleSetup(); Snd.loop('amb', snd('amb'), 0.3) }

// ---------------- タイトルの飾り（核の動きを見せる） ----------------
let tsim = null
function titleSetup() {
  G.fx.length = 0; G.epoch++; G.timers.length = 0; G.busy = 0
  const defs = [['normal', 0], ['king', 2], ['player', 4], ['timid', 5]]
  tsim = defs.map(([type, pos], k) => ({ id: k + 1, type, pos }))
  for (const id in V) delete V[id]
  tsim.forEach(p => { V[p.id] = mkV(p); V[p.id].x = cx(p.pos) })
  V[3].look = lookFor('player', 3)
  titleLoop(G.epoch)
}
async function titleLoop(ep) {
  const alive = () => G.state === 'title' && G.epoch === ep
  await new Promise(r => setTimeout(r, 1200))
  while (alive()) {
    try {
      const me = V[3], tv = V[4]
      await run(async () => { await playPeek(me, tv, 'big', 3) })
      if (!alive()) return
      await new Promise(r => setTimeout(r, 1800)); if (!alive()) return
      await run(async () => { await walkTo(tv, 5, { fast: true }) }); if (!alive()) return
      await new Promise(r => setTimeout(r, 2400))
    } catch (e) { return }
  }
}

// ---------------- 更新と描画 ----------------
function update(dt) {
  G.t += dt
  // 待ち時間（演出の台本）
  const sp = G.paused ? 0 : G.speed * (window.__fast ? 4 : 1)
  for (let i = G.timers.length - 1; i >= 0; i--) { const tm = G.timers[i]; tm.t -= dt * sp; if (tm.t <= 0) { G.timers.splice(i, 1); if (tm.ep !== G.epoch) tm.rej(CANCEL); else tm.res() } }
  if (G.paused) return
  for (const id in V) {
    const v = V[id]; v.t += dt * sp
    if (v.an) v.an.t += dt * sp
    if (v.shiv > 0) v.shiv -= dt
    else { v.nextShiv -= dt; if (v.nextShiv <= 0) { v.shiv = 0.35; v.nextShiv = 4 + Math.random() * 7 } }
    if (v.walk) {
      const w = v.walk; w.t += dt * sp; const e = ease(w.t / w.dur)
      v.x = w.x0 + (w.x1 - w.x0) * e; v.yoff = w.y0 + (w.y1 - w.y0) * e + Math.sin(Math.PI * Math.min(1, w.t / w.dur)) * w.arc * L.u * (w.arc ? 1 : 0)
      v.phase += dt * sp * 15
    } else if (!v.walk) { v.x = cx(v.slot) }
  }
  for (const f of G.fx) { f.t += dt; if (f.vx) f.x += f.vx * dt; if (f.vy) f.y += f.vy * dt; if (f.k === 'sweat' || f.k === 'tear') f.vy += 110 * dt }
  G.fx = G.fx.filter(f => f.t < f.life)
  if (G.state === 'play') {
    // 時間の経過（演出の最中・選んでいる最中も進めるが、演出中は止める）
    if (!G.busy) {
      G.gt += dt
      const e = S.nextEvent(G.sim)
      if (e && G.gt >= e.t && S.canFire(G.sim)) doEvent()
      updDoor()
    }
  }
  G.amb -= dt; if (G.amb <= 0) { G.amb = 14 + Math.random() * 14; const r = Math.random(); if (G.state !== 'load') { if (r < 0.4) Snd.play('flush', { vol: 0.22, dest: 'muf' }); else if (r < 0.7) Snd.play('cough', { vol: 0.2 }); else if (r < 0.85) Snd.play('sneeze', { vol: 0.2 }) } }
}

function render() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1)
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); layoutNeed = true }
  if (layoutNeed || !L || L.W !== W || L.H !== H) { layout(); layoutNeed = false }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const key = [W, H, L.fy | 0, L.u | 0, L.top | 0, dpr, G.state === 'title'].join()
  if (key !== bgKey) { bgCache = document.createElement('canvas'); bgCache.width = cv.width; bgCache.height = cv.height; const b = bgCache.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0); drawBackground(b, W, H, L.fy, L.u, L.top, { head: L.fy - 4.5 * L.u - L.top, noDeco: G.state === 'title' }); bgKey = key }
  ctx.drawImage(bgCache, 0, 0, W, H)
  const n = L.n, occ = new Set(Object.values(V).map(v => v.slot))
  const glow = new Set(Object.values(V).filter(v => v.type === 'phone').map(v => v.slot))
  for (let i = 0; i < n; i++) {
    drawUrinal(ctx, cx(i), L.fy - 0.0 * L.u, L.u, { glow: glow.has(i) })
    if (!occ.has(i) && (G.state === 'play')) { ctx.fillStyle = 'rgba(255,255,255,.16)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx(i) + s * 0.17 * L.u, L.fy + 0.1 * L.u, 0.11 * L.u, 0.2 * L.u, 0.1 * s, 0, 6.3); ctx.fill() } }
  }
  // 選択中の行き先
  const si = G.state === 'play' ? selInfo() : null
  if (si && si.adj) {
    const m = new Map(); if (si.w != null) m.set(si.w, ['weak']); if (si.b != null) { m.set(si.b, [...(m.get(si.b) || []), 'big']) }
    const pulse = 0.65 + 0.35 * Math.sin(G.t * 6)
    for (const [slot, lvs] of m) lvs.forEach((lv, k) => {
      const x = cx(slot), y = L.fy + 0.42 * L.u + k * 21, txt = lv === 'weak' ? T.weak : T.big, w = Math.min(L.sw - 2, 50)
      ctx.globalAlpha = pulse; ctx.fillStyle = lv === 'weak' ? '#2468b8' : '#d4402a'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 9, w, 18, 9); ctx.fill()
      ctx.beginPath(); ctx.moveTo(x - 4, y - 8); ctx.lineTo(x, y - 13); ctx.lineTo(x + 4, y - 8); ctx.fill()
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = '800 11px "Hiragino Sans",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 0.5)
    })
  }
  // 人。歩いている人は手前（カメラ側）を通るので最後に描く
  const list = Object.values(V).sort((a, b) => (a.walk ? 1 : 0) - (b.walk ? 1 : 0) || a.x - b.x)
  const exitWarn = G.sim && S.nextEvent(G.sim) && S.nextEvent(G.sim).kind === 'exit' ? S.nextEvent(G.sim) : null
  for (const v of list) {
    const P = poseOf(v), sc = v.walk ? 1 + 0.05 * Math.sin(Math.PI * Math.min(1, v.walk.t / v.walk.dur)) * (v.walk.arc ? 1 : 0) : 1
    v.scale = sc
    let ring = null
    if (G.state === 'play') { if (v.id === 0) ring = 'rgba(255,214,77,.95)'; else if (G.sel === v.id) ring = 'rgba(255,255,255,.95)' }
    if (v.id === 0 && G.state === 'title') ring = null
    ctx.save(); if (sc !== 1) { ctx.translate(v.x, L.fy + v.yoff); ctx.scale(sc, sc); ctx.translate(-v.x, -(L.fy + v.yoff)) }
    drawPerson(ctx, { x: v.x, y: L.fy + v.yoff, u: L.u, look: v.look, pose: P, t: v.t, ring })
    ctx.restore()
    if (v.id === 0 && G.state === 'play' && !v.walk) { const h = headPos(v), y = h.y - 0.16 * Hof(v) + Math.sin(G.t * 4) * 2; ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#143a6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(v.x - 7, y - 10); ctx.lineTo(v.x + 7, y - 10); ctx.lineTo(v.x, y); ctx.closePath(); ctx.stroke(); ctx.fill() }
    if (G.state === 'play' && G.sel === v.id && !v.walk) { const h = headPos(v), y = h.y - 0.16 * Hof(v) + Math.sin(G.t * 6) * 2; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#143a6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(v.x - 7, y - 10); ctx.lineTo(v.x + 7, y - 10); ctx.lineTo(v.x, y); ctx.closePath(); ctx.stroke(); ctx.fill() }
    if (exitWarn && exitWarn.id === v.id && G.state === 'play' && !v.walk) {
      const left = exitWarn.t - G.gt, p = 1 - left / (12 * TIME_SCALE)
      if (p > 0) { const h = headPos(v), y = h.y - 0.1 * Hof(v), w = Math.min(L.sw * 0.7, 34); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(v.x - w / 2, y - 3, w, 5); ctx.fillStyle = '#ff7b5c'; ctx.fillRect(v.x - w / 2, y - 3, w * Math.min(1, p), 5) }
      if (p > 0.75 && !v.an && v.shiv <= 0) v.shiv = 0.3
    }
  }
  drawFx()
}

let last = performance.now(), acc = 0
function frame(now) {
  requestAnimationFrame(frame)
  if (window.__freeze) { render(); return }
  acc += Math.min(0.1, (now - last) / 1000); last = now
  while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60 }
  render()
}

// ---------------- 起動 ----------------
async function boot() {
  applyLang(); setMuteIcon()
  let done = 0; const bar = document.querySelector('#loadBar i')
  await Promise.race([Promise.all(SND_FILES.map(u => fetch(u).then(r => r.arrayBuffer()).catch(() => 0).then(() => { done++; bar.style.width = (done / SND_FILES.length * 100) + '%' }))), new Promise(r => setTimeout(r, 4000))])
  setState('title'); layout(); titleSetup()
  const qs = /[?&]stage=(\d+)/.exec(location.search); if (qs && +qs[1] >= 1 && +qs[1] <= STAGES.length) startStage(+qs[1] - 1)
  $('load').classList.add('off')
  requestAnimationFrame(frame)
  window.__urinalReady = true
}
window.urinal = {
  S, G, V, STAGES, PARS, get L() { return L }, startStage, tapSlot, doPeek, doWalk, toTitle, save, get lang() { return lang },
  slotXY: i => ({ x: cx(i), y: L.fy - 1.6 * L.u }),
  dbg: { pause: () => { G.paused = true }, resume: () => { G.paused = false }, step: n => { for (let i = 0; i < n; i++) update(1 / 60) } },
}
boot().catch(e => { window.__errs && window.__errs.push('boot: ' + e.message); console.error(e) })
