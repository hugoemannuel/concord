// Topo da landing: títulos que entram palavra por palavra e o monitor que ganha vida
// (luz acende, a turma entra no canal de voz, mensagens chegam). Sem movimento reduzido, mostra o estado final.
import { avatar, callPill, icon, styledName, wrapWords } from './lib.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const $ = (selector) => document.querySelector(selector)
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

function splitTitles() {
  document.querySelectorAll('.split').forEach((title) => {
    let next = 0
    title.innerHTML = [...title.childNodes].map((node) => {
      if (node.nodeName === 'BR') return '<br>'
      const out = wrapWords(node.textContent, next)
      next = out.next
      return node.nodeType === 3 ? out.html : `<mark>${out.html}</mark>`
    }).join('')
  })
}

const MEMBERS = [
  { group: 'Moderador — 1' },
  { name: 'lucas', level: 40, plate: 'linear-gradient(90deg,#e0457b,#ff9a3d 60%,transparent)', status: 'Jogando Counter-Strike 2' },
  { group: 'Online — 3' },
  { name: 'bia', level: 27, plate: 'linear-gradient(90deg,#3a1c9a,#7c86ff 70%,transparent)', status: 'disponível' },
  { name: 'rafa', level: 31, status: 'Ouvindo música' },
  { name: 'nico', level: 17, green: true, status: 'disponível' },
  { group: 'Bots — 1', bots: true },
  { name: 'maestro', bot: true, status: 'Tocando na call' },
  { group: 'Offline — 2' },
  { name: 'duda', level: 12, off: true },
  { name: 'gui', level: 8, off: true }
]

function memberRow(m) {
  if (m.group) return `<div class="grp">${m.group}</div>`
  const tag = m.bot ? '<span class="bot">BOT</span>' : `<span class="lv${m.green ? ' g' : ''}">Nv ${m.level}</span>`
  const label = m.bot ? '<b>Maestro</b>' : styledName(m.name)
  const classes = ['mem', m.plate && 'plate', m.off && 'off'].filter(Boolean).join(' ')
  return `<div class="${classes}"${m.plate ? ` style="--p:${m.plate}"` : ''} data-n="${m.name}">${avatar(m.name, !m.off)}<div><b>${label}${tag}</b>${m.status ? `<small>${m.status}</small>` : ''}</div></div>`
}

export function renderMembers() {
  $('#members').innerHTML = MEMBERS.map(memberRow).join('')
  const list = $('#mlist')
  if (list) list.innerHTML = MEMBERS.filter((m) => !m.bot && !m.bots).map(memberRow).join('')
}

const MESSAGES = [
  ['lucas', 'alguém livre hoje? <span class="mention">@turma</span>'],
  ['bia', 'entrando, só pegar uma água'],
  ['rafa', 'abre a tela aí que eu quero ver essa ranked'],
  ['lucas', 'tô transmitindo no Jogando, entra lá'],
  ['nico', 'já tô na call'],
  ['bia', 'rafa, desmuta que a gente não te ouve kkkk'],
  ['rafa', 'foi mal, agora foi'],
  ['lucas', 'mais uma e eu paro, juro'],
  ['nico', 'ele disse isso faz três partidas']
]

function createMonitor() {
  const hero = $('.hero')
  const voiceList = $('#vlist')
  const channel = $('#vch')
  const pill = $('#vpill')
  const feed = $('#feed')
  const inCall = []
  let seconds = 0
  let minute = 0
  const updatePill = () => (pill.textContent = callPill(inCall.length, seconds))

  function join(name) {
    inCall.push(name)
    channel.classList.add('live')
    const extra = name === 'lucas' ? icon('i-screen') : name === 'rafa' ? icon('i-micoff') : ''
    voiceList.insertAdjacentHTML('beforeend', `<div class="vu" data-n="${name}">${avatar(name)}<span>${name}</span>${extra}</div>`)
    const status = document.querySelector(`#members .mem[data-n="${name}"] small`)
    if (status && name !== 'lucas') { status.textContent = 'Na call em Jogando'; status.classList.add('hot') }
    if (name === 'nico') $('#mestatus').textContent = 'na call em Jogando'
    updatePill()
  }

  function addMessage([name, text], animate) {
    const el = document.createElement('div')
    el.className = 'm' + (animate ? ' new' : '')
    el.innerHTML = `${avatar(name)}<div><div class="who">${styledName(name)}<time>hoje às 21:${String(2 + minute++).padStart(2, '0')}</time></div><p>${text}</p></div>`
    feed.appendChild(el)
    const shown = feed.querySelectorAll('.m:not(.out)')
    if (shown.length > 4) { shown[0].classList.add('out'); setTimeout(() => shown[0].remove(), 350) }
  }

  function speak() {
    document.querySelectorAll('#vlist .talk').forEach((a) => a.classList.remove('talk'))
    const talkers = inCall.filter((n) => n !== 'rafa' || rnd() > 0.5)
    const name = talkers[Math.floor(rnd() * talkers.length)]
    voiceList.querySelector(`[data-n="${name}"] .av`)?.classList.add('talk')
  }

  const tick = () => { if (inCall.length) { seconds++; updatePill() } }
  return { hero, join, addMessage, speak, tick, setSeconds: (s) => { seconds = s; updatePill() } }
}

async function run() {
  splitTitles()
  renderMembers()
  const monitor = createMonitor()
  const typing = $('#typing')
  const visible = () => monitor.hero.classList.contains('vis') && !document.hidden
  const waitVisible = async () => { while (!visible()) await sleep(400) }
  monitor.addMessage(MESSAGES[0])
  monitor.addMessage(MESSAGES[1])
  if (reduced) {
    monitor.hero.classList.add('lit')
    ;['lucas', 'bia', 'rafa', 'nico'].forEach(monitor.join)
    monitor.addMessage(MESSAGES[2]); monitor.addMessage(MESSAGES[3]); monitor.setSeconds(761)
    return
  }
  await sleep(500); monitor.hero.classList.add('lit'); await sleep(1600)
  setInterval(monitor.tick, 1000)
  for (const name of ['lucas', 'bia', 'rafa', 'nico']) { await waitVisible(); monitor.join(name); await sleep(1100) }
  setInterval(() => visible() && monitor.speak(), 900)
  for (let i = 2; ; i++) {
    await waitVisible()
    const message = MESSAGES[i % MESSAGES.length]
    typing.innerHTML = `<span class="tdots"><i></i><i></i><i></i></span><span><b>${message[0]}</b> está digitando…</span>`
    await sleep(1300 + rnd() * 900)
    typing.innerHTML = ''
    monitor.addMessage(message, true)
    await sleep(1800 + rnd() * 1400)
  }
}

run()
