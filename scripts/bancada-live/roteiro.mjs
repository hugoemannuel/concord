// Situações de uma live de verdade, no motor nativo e com um espectador: trocar a
// qualidade no ar, redimensionar, minimizar, restaurar e fechar a janela. `parada`:
// uma janela que só se redesenha ao mudar de tamanho, como um documento aberto.
// `camada`: a janela muda muito de tamanho e o degrau muda com o espectador na camada de 720p.
// `reserva`: com ele nessa camada, outro que não decodifica H.265 recebe 1080p60 em H.264.
// `subir` e `subir-sozinha` (sem a camada): a live que começa em 30 fps chega a 60 no ar.
// `minimizada`: a live começa com a janela minimizada, e ela volta.
//
//   node scripts/bancada-live/roteiro.mjs [parada|camada|reserva|subir|subir-sozinha|minimizada]
//
// (as mesmas variáveis do medir.mjs; ENCODER=nvenc|mf|software troca o encoder)
import { eletron, encerrar, janela, mandar, mexer, montarPagina, nativo, pasta, semH265, servidor, switches, URL_SALA } from './bancada.mjs'

const dormir = (s) => new Promise((ok) => setTimeout(ok, s * 1000))
let falhas = 0
const conferir = (nome, certo, visto) => {
  falhas += certo ? 0 : 1
  console.log(`${certo ? 'ok   ' : 'FALHA'} ${nome}: ${visto}`)
}

/** O envio de vídeo (ou o de uma camada) nas duas últimas estatísticas: tamanho, fps e banda. */
function envio(estado, rid) {
  const video = (l) => l.type === 'outbound-rtp' && l.kind === 'video' && (!rid || l.rid === rid)
  const [a, b] = estado.stats.slice(-2).map((s) => ({ em: s.em, ...s.linhas.find(video) }))
  const s = (b.em - a.em) / 1000
  return {
    tamanho: `${b.frameWidth}x${b.frameHeight}`,
    fps: (b.framesEncoded - a.framesEncoded) / s,
    mbps: ((b.bytesSent - a.bytesSent) * 8) / s / 1e6
  }
}

/** No ar, com um espectador: o que cada roteiro usa. */
async function noAr(fps, modo, { camada = false, vista = camada ? 'q' : undefined, comeco = 60, antes = () => {} } = {}) {
  const [features] = await Promise.all([switches(), montarPagina(), servidor()])
  const { hwnd } = await janela(1920, 1080, fps, modo)
  antes(hwnd)
  const comum = { url: URL_SALA, hwnd, features, pagina: pasta, baixa: vista === 'q', largura: 1920, altura: 1080, fps: comeco, bitrate: 8e6, aquecer: 30, medir: 5, dump: null }
  const { filho, estado } = await nativo(comum, { encoder: process.env.ENCODER ?? 'auto', simulcast: camada, source: { kind: 'window', hwnd: Number(hwnd) } })
  const saiu = new Promise((ok) => filho.on('exit', (codigo) => ok(codigo)))
  void eletron('assiste', comum, () => undefined, 90).catch(() => {})
  const depois = async (nome, segundos, certo) => {
    await dormir(segundos)
    const e = envio(estado, vista)
    conferir(nome, certo(e), `${e.tamanho} ${e.fps.toFixed(0)} fps ${e.mbps.toFixed(1)} Mbps`)
  }
  const qualidade = (width, height, fps, maxBitrate) => mandar(filho, { cmd: 'quality', quality: { width, height, fps, maxBitrate } })

  return { hwnd, filho, estado, saiu, depois, qualidade, comum }
}

async function emMovimento() {
  const { hwnd, estado, saiu, depois, qualidade } = await noAr(60, 'jogo')
  await depois('1080p60 no ar', 6, (e) => e.tamanho === '1920x1080' && e.fps > 57)
  qualidade(1280, 720, 30, 1.5e6)
  await depois('desce para 720p30 a 1,5 Mbps', 5, (e) => e.tamanho === '1280x720' && Math.abs(e.fps - 30) < 2 && e.mbps < 1.8)
  qualidade(1920, 1080, 60, 8e6)
  await depois('volta para 1080p60 a 8 Mbps', 5, (e) => e.tamanho === '1920x1080' && e.fps > 57 && e.mbps > 6)
  mexer(hwnd, 'tamanho', 1000, 701)
  await depois('acompanha a janela em 1000x701', 5, (e) => e.tamanho === '1000x700' && e.fps > 55)
  mexer(hwnd, 'tamanho', 140, 40)
  await depois('encolhida até quase sumir: ampliada, e segue no ar', 5, (e) => e.tamanho === '630x180' && e.fps > 55)
  mexer(hwnd, 'tamanho', 1000, 701)
  await dormir(2)
  mexer(hwnd, 'minimizar')
  await depois('minimizada: segue mandando a última imagem', 5, (e) => e.fps > 5 && e.fps < 15)
  mexer(hwnd, 'restaurar')
  await depois('restaurada: volta ao ritmo', 5, (e) => e.fps > 55)
  const avisos = estado.eventos.filter((e) => e.event === 'source').map((e) => e.minimized)
  conferir('avisou que minimizou e voltou', avisos.join() === 'true,false', avisos.join() || 'nada')
  conferir('mandou prévias', estado.previas > 100, estado.previas)
  mexer(hwnd, 'fechar')
  const codigo = await Promise.race([saiu, dormir(5).then(() => 'não saiu em 5 s')])
  const fim = estado.eventos.find((e) => e.event === 'ended')?.reason
  conferir('janela fechada encerra a live', codigo === 0 && fim === 'capture_ended', `saída ${codigo}, motivo ${fim}`)
}

/** Sem quadro novo da janela, a live ainda acompanha o tamanho, o degrau e a prévia. */
async function parada() {
  const { hwnd, filho, estado, depois, qualidade } = await noAr(0, 'texto')
  const repetindo = (e) => e.fps > 5 && e.fps < 15
  await depois('janela parada no ar', 6, (e) => e.tamanho === '1920x1080' && repetindo(e))
  mexer(hwnd, 'tamanho', 1401, 801)
  await depois('acompanha a janela em 1401x801', 5, (e) => e.tamanho === '1400x800' && repetindo(e))
  qualidade(1280, 720, 30, 1.5e6)
  await depois('desce de degrau', 5, (e) => e.tamanho === '1258x720' && repetindo(e))
  mandar(filho, { cmd: 'preview', on: false })
  await dormir(1)
  const antes = estado.previas
  mandar(filho, { cmd: 'preview', on: true })
  await dormir(1)
  conferir('prévia ligada de novo mostra a janela', estado.previas > antes, `${antes} → ${estado.previas}`)
}

/** A janela maior que no começo aparece inteira, e a camada de quem tem internet fraca segue em 720p. */
async function comCamada() {
  const { hwnd, estado, depois, qualidade } = await noAr(60, 'jogo', { camada: true })
  const em720 = (largura) => (e) => e.tamanho === `${largura}x720` && e.fps > 25
  await depois('camada de 720p da janela de 1080p', 6, em720(1280))
  qualidade(3840, 2160, 60, 20e6)
  mexer(hwnd, 'tamanho', 2400, 1200)
  await depois('a janela cresceu para 2400x1200', 5, em720(1440))
  const visto = estado.eventos.filter((e) => e.event === 'capturing').at(-1)
  conferir('avisou o tamanho novo', visto?.width === 2400 && visto.height === 1200, `${visto?.width}x${visto?.height}`)
  qualidade(1920, 1080, 60, 8e6)
  await depois('desce para 1080p', 5, em720(1440))
  // A escala da camada não pode se juntar ao tamanho antigo: a placa recusa um vídeo minúsculo.
  qualidade(3840, 2160, 60, 20e6)
  for (let i = 0; i < 4; i++) {
    mexer(hwnd, 'tamanho', 3840, 2160)
    await dormir(1.2)
    mexer(hwnd, 'tamanho', 360, 800)
    await dormir(1.2)
  }
  await depois('de 3840x2160 a 360x800 quatro vezes: segue no ar', 3, (e) => e.tamanho === '360x800' && e.fps > 25)
}

async function comReserva() {
  const { depois, comum } = await noAr(60, 'jogo', { camada: true })
  await depois('camada de 720p no ar', 6, (e) => e.tamanho === '1280x720' && e.fps > 25)
  const resultado = (l) => (l.startsWith('RESULTADO ') ? JSON.parse(l.slice(10)) : undefined)
  const antigo = { ...comum, baixa: false, aquecer: 5, features: semH265(comum.features) }
  const { valor: a } = await eletron('assiste', antigo, resultado, 40, 'antigo')
  // Os decodificados: com dois espectadores no mesmo PC, o Windows não pinta 60 de cada.
  const certo = a.codec === 'video/H264' && a.tamanho === '1920x1080' && a.decodificadosFps > 57
  conferir('quem não decodifica H.265 recebe a reserva inteira', certo, `${a.codec} ${a.tamanho} ${a.decodificadosFps.toFixed(0)} fps`)
}

/** O WebRTC monta o limitador de fps de cada camada uma vez só, e o encoder divide a banda pelo fps. */
async function subirDe30(camada) {
  const { hwnd, depois, qualidade } = await noAr(60, 'jogo', { camada, vista: camada ? 'h' : undefined, comeco: 30 })
  const em = (fps) => (e) => Math.abs(e.fps - fps) < 3 && Math.abs(e.mbps - 8) < 1.2
  await depois('começa em 1080p30', 8, em(30))
  qualidade(1920, 1080, 60, 8e6)
  await depois('sobe para 1080p60, na mesma banda', 6, em(60))
  qualidade(1920, 1080, 30, 8e6)
  await dormir(2)
  mexer(hwnd, 'tamanho', 1600, 900)
  await depois('desce para 30, e a janela muda de tamanho', 5, (e) => e.tamanho === '1600x900' && em(30)(e))
  qualidade(1920, 1080, 60, 8e6)
  await depois('volta a 60', 6, em(60))
}

/** Minimizada, a janela diz ter uns 160x28: a live começava achatada, e o app na menor banda. */
async function voltaDeMinimizada() {
  const { hwnd, estado, depois } = await noAr(60, 'jogo', { camada: true, vista: 'h', antes: (hwnd) => mexer(hwnd, 'minimizar') })
  await dormir(3)
  mexer(hwnd, 'restaurar')
  await depois('a janela voltou', 6, (e) => e.tamanho === '1920x1080' && e.fps > 55)
  const vistos = estado.eventos.filter((e) => e.event === 'capturing').map((e) => `${e.width}x${e.height}`)
  conferir('nunca disse outro tamanho', vistos.join() === '1920x1080', vistos.join() || 'nada')
}

const roteiros = {
  parada,
  camada: comCamada,
  reserva: comReserva,
  subir: () => subirDe30(true),
  'subir-sozinha': () => subirDe30(false),
  minimizada: voltaDeMinimizada
}

try {
  await (roteiros[process.argv[2]] ?? emMovimento)()
} catch (erro) {
  console.error(`FALHOU: ${erro.message} (${pasta})`)
  falhas++
} finally {
  process.exitCode = falhas ? 1 : 0
  encerrar(!falhas)
  // O espectador ainda tem prazos pendentes: não espera por eles.
  setTimeout(() => process.exit(), 800)
}
