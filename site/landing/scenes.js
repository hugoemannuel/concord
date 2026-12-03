// Cenas das seções: cada seção "acende" (classe on) na primeira vez que aparece e só anima
// enquanto está na tela (classe vis). Com movimento reduzido, as cenas ficam no estado final.
import { avatar, icon } from './lib.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const $ = (selector) => document.querySelector(selector)
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const every = (section, ms, fn) => setInterval(() => {
  if (section.classList.contains('vis') && !document.hidden) fn()
}, ms)

function voice(section) {
  const bars = $('#nzbars')
  const panel = $('#nz')
  const toggle = $('#nzt')
  const label = $('#nzlab')
  bars.innerHTML = Array.from({ length: 44 }, (_, i) => {
    const isVoice = i > 14 && i < 30
    const hi = isVoice ? 0.45 + rnd() * 0.55 : 0.3 + rnd() * 0.7
    return `<b class="${isVoice ? 'v' : ''}" style="--hi:${hi.toFixed(2)};--lo:${(hi * 0.25).toFixed(2)};--sp:${(0.25 + rnd() * 0.35).toFixed(2)}s;--dl:-${rnd().toFixed(2)}s"></b>`
  }).join('')
  let touched = false
  const set = (on) => {
    toggle.setAttribute('aria-pressed', String(on))
    panel.classList.toggle('clean', on)
    label.innerHTML = on ? 'Sai: <b>só a sua voz</b>' : 'Sai: <b>sua voz, o teclado e o ventilador</b>'
  }
  toggle.addEventListener('click', () => { touched = true; set(toggle.getAttribute('aria-pressed') !== 'true') })
  if (reduced) return set(true)
  every(section, 2600, () => { if (!touched) set(toggle.getAttribute('aria-pressed') !== 'true') })
  const pads = [...document.querySelectorAll('.pad')]
  let k = 0
  every(section, 950, () => {
    pads.forEach((p) => p.classList.remove('hit'))
    pads[[1, 4, 0, 5, 2, 3][k++ % 6]].classList.add('hit')
  })
}

function overlay(section) {
  const box = $('#ovbox')
  const hud = $('#hud')
  box.innerHTML = ['lucas', 'bia', 'rafa', 'nico']
    .map((n) => `<div class="ovr" data-n="${n}">${avatar(n)}${n}${n === 'rafa' ? icon('i-micoff') : ''}</div>`)
    .join('')
  box.querySelector('.av').classList.add('talk')
  if (reduced) return
  let k = 0
  let kills = 12
  every(section, 1100, () => {
    box.querySelectorAll('.talk').forEach((a) => a.classList.remove('talk'))
    box.querySelector(`[data-n="${['lucas', 'bia', 'nico', 'lucas', 'bia'][k++ % 5]}"] .av`).classList.add('talk')
  })
  every(section, 2700, () => {
    hud.textContent = `${++kills} / 4`
    hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump')
  })
}

async function chat() {
  for (const message of document.querySelectorAll('#chatp .m')) {
    message.classList.add('in')
    await sleep(reduced ? 0 : 900)
  }
  await sleep(reduced ? 0 : 5200)
  const reaction = $('#rx')
  reaction.querySelector('span').textContent = '4'
  reaction.classList.add('pop')
}

async function servers() {
  if (reduced) return
  const xp = $('#xp'), arc = $('#arc'), level = $('#lvn'), label = $('#xpl'), toast = $('#toast')
  xp.style.setProperty('--x', '30%'); arc.style.strokeDashoffset = 220
  await sleep(500)
  xp.style.setProperty('--x', '100%'); arc.style.strokeDashoffset = 0
  let points = 600
  const counter = setInterval(() => {
    points = Math.min(2000, points + 70)
    label.textContent = `${points.toLocaleString('pt-BR')} de 2.000 XP`
    if (points >= 2000) clearInterval(counter)
  }, 70)
  await sleep(1900)
  level.textContent = '18'; toast.classList.add('show')
  xp.style.transition = 'none'; arc.style.transition = 'none'
  xp.style.setProperty('--x', '4%'); arc.style.strokeDashoffset = 300; label.textContent = '80 de 2.200 XP'
  await sleep(2800); toast.classList.remove('show')
}

function own() {
  const el = $('#typed')
  const full = el.textContent
  if (reduced) return
  el.textContent = ''
  let i = 0
  const typer = setInterval(() => { el.textContent = full.slice(0, ++i); if (i >= full.length) clearInterval(typer) }, 45)
}

// Os temas prontos do app (features/appearance/lib/presetSeeds.ts): fundo lateral, fundo, cartão, destaque, texto, texto fraco, borda.
const THEMES = [
  ['Escuro', ['#121214', '#1a1a1e', '#242429', '#5865f2', '#efeff1', '#96979e', '#323237']],
  ['Meia-noite', ['#0f172a', '#131c31', '#18233b', '#2563eb', '#e2e8f0', '#94a3b8', '#24304a']],
  ['Floresta', ['#13221a', '#182b21', '#1d3428', '#1f7a4d', '#e6f2ea', '#9bb5a5', '#284536']],
  ['Pôr do sol', ['#2a1a17', '#33201c', '#3b2621', '#c2410c', '#fbeee6', '#c9a99b', '#4c312a']],
  ['Roxo neon', ['#130a20', '#180e29', '#221438', '#9333ea', '#f3e8ff', '#b9a3d6', '#2e1c4a']],
  ['Claro', ['#fbfbfb', '#ffffff', '#f2f3f5', '#5865f2', '#2e2e34', '#5c5e66', '#e3e5e8']]
]

function themes() {
  const root = document.documentElement.style
  const box = $('#themes')
  box.innerHTML = THEMES.map(([name, c], i) =>
    `<button class="sw" type="button" aria-pressed="${i === 0}" data-i="${i}"><i style="background:linear-gradient(135deg,${c[1]} 50%,${c[3]} 50%)"></i>${name}</button>`).join('')
  box.addEventListener('click', (event) => {
    const button = event.target.closest('.sw')
    if (!button) return
    const colors = THEMES[button.dataset.i][1]
    ;['--app0', '--app1', '--app2', '--brand', '--atext', '--amuted', '--app3'].forEach((v, i) => root.setProperty(v, colors[i]))
    root.setProperty('--asec', colors[5])
    box.querySelectorAll('.sw').forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
  })
}

function decorate() {
  $('#vbars').innerHTML = Array.from({ length: 28 }, (_, i) =>
    `<b style="--h:${Math.round(25 + Math.abs(Math.sin(i * 0.9)) * 75)}%;--i:${i * 0.5}"></b>`).join('')
  const sparks = [[8, 14, 22, '#f0b232'], [90, 20, 18, '#e6dbff'], [14, 78, 16, '#9aa3ff'], [84, 70, 24, '#f0b232'], [50, 8, 14, '#e6dbff']]
  $('#stars').innerHTML = Array.from({ length: 70 }, () =>
    `<i style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 100).toFixed(1)}%;--s:${(1 + rnd() * 2.5).toFixed(1)}px;--t:${(1.5 + rnd() * 3).toFixed(1)}s;animation-delay:-${(rnd() * 3).toFixed(1)}s"></i>`).join('') +
    sparks.map(([x, y, s, c]) => `<svg style="left:${x}%;top:${y}%;--s:${s}px;--c:${c}"><use href="landing/icons.svg#i-spark"/></svg>`).join('')
  $('#gang').innerHTML = ['lucas', 'bia', 'nico', 'rafa', 'duda'].map((n) => avatar(n)).join('')
  document.querySelectorAll('#gang .av').forEach((a, i) => a.style.setProperty('--i', i))
}

const SCENES = { voice, overlay, chat, servers, own }

function observe() {
  const started = new WeakSet()
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    const el = entry.target
    el.classList.toggle('vis', entry.isIntersecting)
    if (!entry.isIntersecting || started.has(el)) return
    started.add(el)
    el.classList.add('on')
    SCENES[el.dataset.scene]?.(el)
  }), { rootMargin: '0px 0px -18% 0px' })
  document.querySelectorAll('header.hero, main section').forEach((s) => observer.observe(s))
}

decorate()
themes()
observe()
