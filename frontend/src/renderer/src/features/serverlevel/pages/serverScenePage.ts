// Página da animação de subida de nível do SERVIDOR para o app Android (docs/adr/0083): o mesmo canvas do
// ServerLevelUpOverlay, com o ícone, a contagem e o selo por cima (ServerLevelUpView, com o estilo escrito aqui
// porque a página não tem o Tailwind). Recebe o pedido em window.__SERVER_SCENE__ e avisa o fim por
// ReactNativeWebView.postMessage('done'). O ponto de entrada (serverSceneEmbed.ts) chama startServerScene.
import { runScene } from '../../levels/lib/sceneRunner'
import { rollNumbers, serverLevelScene, type ServerScene } from '../lib/serverLevelScene'
import { buildServerScene, serverSceneLayout } from '../lib/serverSceneCanvas'

export interface ServerSceneRequest {
  level: number
  previous: number
  name: string
  /** Endereço completo do ícone; sem ele, a inicial do nome. */
  iconUrl?: string | null
  /** Durante a call o canvas desenha em 1× (canvasBudget). */
  inCall?: boolean
}

interface SceneWindow {
  __SERVER_SCENE__?: ServerSceneRequest
  ReactNativeWebView?: { postMessage: (message: string) => void }
}

const RING_R = 46
const RING_LEN = Math.round(2 * Math.PI * RING_R)

// As animações de serverLevelUp.css e as de assets/main.css que a subida usa.
const CSS = `
html,body,#root{margin:0;height:100%;background:transparent;overflow:hidden;font-family:system-ui,Roboto,sans-serif}
p{margin:0}
.scene,.back,canvas{position:absolute;inset:0;width:100%;height:100%;overflow:hidden}
.scene{animation:server-lvl-out var(--ms) linear both}
.back{background:radial-gradient(ellipse at center,rgba(8,4,20,.55),rgba(8,4,20,.2) 65%,transparent)}
.view{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 16px;color:#fff}
.icon{position:relative;animation:server-lvl-icon 1.4s cubic-bezier(.3,1.4,.5,1) both}
.icon svg{position:absolute;inset:-18%;width:136%;height:136%;transform:rotate(-90deg);overflow:visible}
.ring{animation:server-lvl-ring 900ms ease-in both}
.art{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:30%;background:#5865f2;font-weight:700}
.art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.count{margin-top:.3em;font-size:clamp(56px,16vw,128px);font-weight:700;line-height:1;letter-spacing:-.025em;font-variant-numeric:tabular-nums;animation:server-lvl-number var(--ms) ease-out both}
.window{display:inline-flex;height:1em;overflow:hidden}
.roll{display:flex;flex-direction:column}
.rolling{animation:level-roll 700ms cubic-bezier(.12,.8,.2,1) both}
.roll span{display:block;height:1em;flex-shrink:0;color:transparent;background-clip:text;-webkit-background-clip:text}
.badge{margin-top:12px;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:4px;animation:server-lvl-badge var(--ms) ease-out both}
.name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px;font-weight:700;text-shadow:0 2px 8px rgba(0,0,0,.8)}
.pill{padding:4px 16px;border-radius:999px;border:1px solid;font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;text-shadow:0 1px 2px rgba(0,0,0,.7)}
@keyframes server-lvl-icon{0%{transform:scale(.2);opacity:0}18%{transform:scale(.85);opacity:1}22%{transform:scale(1.25)}32%,100%{transform:scale(1)}}
@keyframes server-lvl-ring{from{stroke-dashoffset:${RING_LEN}}to{stroke-dashoffset:0}}
@keyframes server-lvl-number{0%,14%{transform:scale(.4);opacity:0}20%{transform:scale(1.6);opacity:1}30%,100%{transform:scale(1)}}
@keyframes server-lvl-badge{0%,30%{transform:translateY(14px) scale(.9);opacity:0}42%,100%{transform:translateY(0) scale(1);opacity:1}}
@keyframes server-lvl-out{0%,86%{opacity:1}100%{opacity:0}}
@keyframes level-roll{from{transform:translateY(0)}to{transform:translateY(calc(var(--roll)*-1em))}}
@keyframes level-shake{0%,100%{transform:translate(0,0)}8%{transform:translate(calc(var(--shake)*-1),calc(var(--shake)*.6))}16%{transform:translate(var(--shake),calc(var(--shake)*-.5))}26%{transform:translate(calc(var(--shake)*-.7),calc(var(--shake)*-.4))}38%{transform:translate(calc(var(--shake)*.5),calc(var(--shake)*.4))}52%{transform:translate(calc(var(--shake)*-.3),calc(var(--shake)*.2))}70%{transform:translate(calc(var(--shake)*.15),0)}}
`

/** O nome e o ícone são do servidor: entram na página só como texto. */
const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Ícone do servidor com o anel de progresso enchendo em volta. */
function iconMarkup({ name, iconUrl }: ServerSceneRequest, color: string, icon: number): string {
  const circle = `cx="50" cy="50" r="${RING_R}" fill="none" stroke-width="4"`
  const image = iconUrl ? `<img alt="" src="${escapeHtml(iconUrl)}">` : ''
  return `<div class="icon" style="width:${icon * 2}px;height:${icon * 2}px">
<svg viewBox="0 0 100 100"><circle ${circle} stroke="#ffffff22"/><circle class="ring" ${circle} stroke="${color}" stroke-linecap="round" stroke-dasharray="${RING_LEN}" style="filter:drop-shadow(0 0 6px ${color})"/></svg>
<div class="art" style="box-shadow:0 0 ${icon}px ${color};font-size:${icon * 0.9}px">${escapeHtml(name.charAt(0).toUpperCase())}${image}</div></div>`
}

/** O número do nível: conta do anterior até o novo e "explode". */
function countMarkup(scene: ServerScene, previous: number): string {
  const numbers = rollNumbers(previous, scene.level)
  const roll = numbers.length - 1
  const ink = `linear-gradient(180deg,#ffffff 0%,${scene.palette[0]} 55%,${scene.palette[1] ?? scene.color} 100%)`
  const digits = numbers.map((n) => `<span style="background-image:${ink}">${n}</span>`).join('')
  return `<p class="count" style="filter:drop-shadow(0 4px 28px ${scene.color})"><span class="window"><span class="roll${roll > 0 ? ' rolling' : ''}" style="--roll:${roll}">${digits}</span></span></p>`
}

function badgeMarkup(scene: ServerScene, name: string): string {
  const title = scene.milestone ? ` · ${scene.title}` : ''
  const look = `border-color:${scene.color}aa;background:linear-gradient(90deg,#1b1030dd,${scene.color}88,#1b1030dd)`
  return `<div class="badge"><p class="name">${escapeHtml(name)}</p><p class="pill" style="${look}">Nível ${scene.level} do servidor${title}</p></div>`
}

/** O que a página mostra: o fundo, o canvas e, por cima, o ícone, a contagem e o selo. */
export function serverSceneMarkup(
  request: ServerSceneRequest,
  scene: ServerScene,
  size: { w: number; h: number }
): string {
  const { cy, icon } = serverSceneLayout(size.w, size.h)
  const shake = scene.shake > 0 ? 'animation:level-shake 700ms linear 650ms both' : ''
  return `<div class="scene" style="--ms:${scene.durationMs}ms;--shake:${scene.shake}px"><div class="back" style="${shake}"><canvas id="canvas"></canvas><div class="view" style="top:${cy - icon}px">${iconMarkup(request, scene.color, icon)}${countMarkup(scene, request.previous)}${badgeMarkup(scene, request.name)}</div></div></div>`
}

/** Monta a cena, toca uma vez e avisa o fim. Sem pedido, avisa o fim na hora. */
export function startServerScene(doc: Document = document, win: Window & SceneWindow = window): void {
  const done = (): void => win.ReactNativeWebView?.postMessage('done')
  const request = win.__SERVER_SCENE__
  const root = doc.getElementById('root')
  if (!request || !root) return done()
  const style = doc.createElement('style')
  style.textContent = CSS
  doc.head.appendChild(style)
  const size = { w: win.innerWidth, h: win.innerHeight }
  const scene = serverLevelScene(request.level)
  root.innerHTML = serverSceneMarkup(request, scene, size)
  setTimeout(done, scene.durationMs)
  runScene(doc.getElementById('canvas') as HTMLCanvasElement, {
    ...size,
    durationMs: scene.durationMs,
    dpr: win.devicePixelRatio,
    inCall: request.inCall ?? false,
    build: () => buildServerScene(scene, size.w, size.h)
  })
}
