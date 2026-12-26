// Quanto um jogo perde de fps com a live no ar (só Windows): a janela de teste desenha
// sem limite, com a placa cheia, primeiro sozinha e depois com a live. Quem assiste só
// recebe, sem decodificar, para não gastar a mesma placa.
//
//   node scripts/bancada-live/jogo.mjs --motor nativo|chromium [--fonte 1920x1080] [--mbps 8]
//     [--fps-jogo 1000] [--carga N] [--encoder auto|nvenc|mf|software] [--rotulo nome]
//
// As variáveis são as do medir.mjs.
import { parseArgs } from 'util'
import { eletron, encerrar, janela, mexer, montarPagina, nativo, servidor, switches, URL_SALA, pasta } from './bancada.mjs'

const { values: op } = parseArgs({
  options: {
    motor: { type: 'string', default: 'nativo' },
    fonte: { type: 'string', default: '1920x1080' },
    mbps: { type: 'string', default: '8' },
    'fps-jogo': { type: 'string', default: '1000' },
    carga: { type: 'string', default: '400' },
    encoder: { type: 'string', default: 'auto' },
    rotulo: { type: 'string', default: '' }
  }
})
const [largura, altura] = op.fonte.split('x').map(Number)
const segundos = { aquecer: 5, medir: 8 }
const esperar = (s) => new Promise((ok) => setTimeout(ok, s * 1000))
const media = (v) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)

/** Uma medição por segundo, desde o `inicio`. */
const resumo = (medidas) => ({ fps: media(medidas.map((m) => m.fps)), pior: media(medidas.map((m) => m.pior)) })

function fpsDoNativo({ stats }) {
  const principal = (s) => s.linhas.filter((l) => l.type === 'outbound-rtp' && l.kind === 'video').sort((a, b) => (b.frameWidth ?? 0) - (a.frameWidth ?? 0))[0]
  const [a, b] = [stats.at(-4), stats.at(-1)]
  return ((principal(b).framesEncoded - principal(a).framesEncoded) * 1000) / (b.em - a.em)
}

async function transmitir(comum, hwnd) {
  if (op.motor === 'nativo') {
    const { estado } = await nativo(comum, { codec: 'auto', encoder: op.encoder, source: { kind: 'window', hwnd: Number(hwnd) } })
    return () => fpsDoNativo(estado)
  }
  let resultado
  await eletron('transmite', { ...comum, semPlaca: op.encoder === 'software' }, (l) => {
    if (l.startsWith('RESULTADO ')) resultado = JSON.parse(l.slice(10))
    return l === 'NO_AR' ? true : undefined
  }, 25)
  return () => resultado?.fps
}

try {
  const [features] = await Promise.all([switches(), montarPagina(), servidor()])
  const medidas = []
  const { hwnd } = await janela(largura, altura, op['fps-jogo'], 'jogo', op.carga, (l) => {
    const [, fps, pior] = /^fps=(\S+) pior=(\S+)/.exec(l) ?? []
    if (fps) medidas.push({ fps: Number(fps), pior: Number(pior) })
  })
  // Ao restaurar, o Windows dá o foco à janela, como a um jogo.
  ;['minimizar', 'restaurar'].forEach((acao) => mexer(hwnd, acao))
  await esperar(3)
  medidas.length = 0
  await esperar(segundos.medir)
  const sozinho = resumo(medidas)
  const comum = {
    url: URL_SALA, hwnd, features, pagina: pasta, codec: 'auto', largura, altura, fps: 60,
    bitrate: Number(op.mbps) * 1e6, bruto: altura > 1440, ...segundos, dump: null
  }
  const fpsDaLive = await transmitir(comum, hwnd)
  eletron('assiste', { ...comum, descartar: true }, () => undefined, 60).catch(() => {})
  await esperar(segundos.aquecer)
  medidas.length = 0
  await esperar(segundos.medir + 1)
  const comLive = resumo(medidas)
  const n = (v) => (typeof v === 'number' ? v.toFixed(1) : '-')
  console.log(
    `${op.rotulo || `${op.motor} ${op.fonte}`} | jogo sozinho ${n(sozinho.fps)} fps (1% pior ${n(sozinho.pior)}) | com a live ${n(comLive.fps)} (1% pior ${n(comLive.pior)}), ${n((comLive.fps / sozinho.fps - 1) * 100)}% | live a ${n(fpsDaLive())} fps`
  )
} catch (erro) {
  console.error(`FALHOU: ${erro.message} (${pasta})`)
  process.exitCode = 1
} finally {
  encerrar(!process.exitCode)
}
