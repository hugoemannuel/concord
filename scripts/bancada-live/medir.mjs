// Mede uma live de ponta a ponta neste PC (só Windows): LiveKit local, janela de
// teste com contador e relógio, um transmissor e um espectador.
//
//   node scripts/bancada-live/medir.mjs --motor chromium|nativo --fonte 3840x2160
//     [--saida 3840x2160] [--fps 60] [--fps-fonte 165] [--codec auto|h264|h265|av1] [--mbps 25]
//     [--modo jogo|texto|parado] [--carga N] [--vmaf] [--rotulo nome]
//     [--foco] (a janela em primeiro plano, como um jogo: com G-Sync o Windows a trata de outro jeito)
//     [--sem-h265] (espectador que não o decodifica: testa o codec reserva)
//     [--sem-placa] (quem transmite codifica no processador, nos dois motores)
//     [--nucleos N] [--ocupados M] (computador com N processadores lógicos, M deles tomados por um jogo)
//     [--encoder auto|nvenc|mf|software] [--som] [--camada] [--tela] (só no nativo)
//
// Variáveis: LIVEKIT_BIN (livekit-server.exe), BANCADA_BIN (bancada-live.exe),
// LIVE_BIN (concord-live.exe). Uma linha de resumo no stdout; o JSON completo
// vai para BANCADA_SAIDA (padrão: pasta temporária). Meça com o monitor ligado: apagado
// por inatividade, o Chromium mostra uns 53 dos 60 quadros que recebe por segundo.
import { execFileSync, spawnSync } from 'child_process'
import { appendFileSync } from 'fs'
import { join } from 'path'
import { parseArgs } from 'util'
import { eletron, encerrar, exigir, janela, limitarNucleos, mexer, montarPagina, nativo, ocupar, pasta, semH265, servidor, switches, URL_SALA } from './bancada.mjs'
import { calcularVmaf } from './vmaf.mjs'

const { values: op } = parseArgs({
  options: {
    motor: { type: 'string', default: 'chromium' },
    fonte: { type: 'string', default: '2560x1440' },
    saida: { type: 'string' },
    fps: { type: 'string', default: '60' },
    'fps-fonte': { type: 'string' },
    codec: { type: 'string', default: 'auto' },
    mbps: { type: 'string', default: '10' },
    modo: { type: 'string', default: 'jogo' },
    carga: { type: 'string', default: '0' },
    aquecer: { type: 'string', default: '10' },
    medir: { type: 'string', default: '12' },
    encoder: { type: 'string', default: 'auto' },
    vmaf: { type: 'boolean', default: false },
    log: { type: 'string' },
    som: { type: 'boolean', default: false },
    tela: { type: 'boolean', default: false },
    camada: { type: 'boolean', default: false },
    foco: { type: 'boolean', default: false },
    'sem-h265': { type: 'boolean', default: false },
    'sem-placa': { type: 'boolean', default: false },
    nucleos: { type: 'string', default: '0' },
    ocupados: { type: 'string', default: '0' },
    rotulo: { type: 'string', default: '' }
  }
})
const [larguraFonte, alturaFonte] = op.fonte.split('x').map(Number)
const [largura, altura] = (op.saida ?? op.fonte).split('x').map(Number)

/** Segundos de processador gastos até agora, e quando foi lido. */
const cpuDoProcesso = (pid) => ({
  em: Date.now(),
  gasto: Number(execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).TotalProcessorTime.TotalSeconds.ToString([cultureinfo]::InvariantCulture)`], { encoding: 'utf8' }))
})

function placa() {
  const r = spawnSync('nvidia-smi', ['--query-gpu=utilization.gpu,utilization.encoder,utilization.decoder', '--format=csv,noheader,nounits'], { encoding: 'utf8' })
  const [gpu, enc, dec] = (r.stdout ?? '').split(',').map((v) => Number(v))
  return { gpu, enc, dec }
}

function resumoNativo(estado, segundos, cpu) {
  const [a, d] = [estado.stats.at(-1 - Math.round(segundos / 2)) ?? estado.stats[0], estado.stats.at(-1)]
  // Com simulcast há uma linha por camada: vale a principal.
  const videos = (s) => s.linhas.filter((l) => l.type === 'outbound-rtp' && l.kind === 'video')
  const principal = videos(d).sort((p, q) => (q.frameWidth ?? 0) - (p.frameWidth ?? 0))[0]
  const saida = (s) => videos(s).find((l) => l.id === principal?.id) ?? {}
  const fonte = (s) => s.linhas.find((l) => l.type === 'media-source') ?? {}
  const [x, y, passou] = [saida(a), saida(d), (d.em - a.em) / 1000]
  const dif = (c) => (y[c] ?? 0) - (x[c] ?? 0)
  return {
    papel: 'transmite',
    codec: d.linhas.find((l) => l.id === y.codecId)?.mimeType,
    encoder: y.encoderImplementation,
    placa: y.powerEfficientEncoder,
    tamanho: `${y.frameWidth}x${y.frameHeight}`,
    capturaFps: ((fonte(d).frames ?? 0) - (fonte(a).frames ?? 0)) / passou,
    fps: dif('framesEncoded') / passou,
    encodeMs: (dif('totalEncodeTime') / Math.max(1, dif('framesEncoded'))) * 1000,
    mbps: (dif('bytesSent') * 8) / passou / 1e6,
    chaves: dif('keyFramesEncoded'),
    limite: y.qualityLimitationReason,
    cpuNucleos: cpu,
    tempos: estado.tempos
  }
}

/** O transmissor, a janela e o jogo de mentira dividem os mesmos processadores. */
function enfraquecer(transmissor, fonte) {
  const jogo = ocupar(Number(op.ocupados))
  if (Number(op.nucleos)) [transmissor, fonte, ...jogo].forEach((p) => limitarNucleos(p.pid, Number(op.nucleos)))
}

async function principal() {
  const [features] = await Promise.all([switches(), montarPagina(), servidor()])
  const doEspectador = op['sem-h265'] ? semH265(features) : features
  const { hwnd, filho: fonte } = await janela(larguraFonte, alturaFonte, op['fps-fonte'] ?? op.fps, op.modo, op.carga)
  const segundos = { aquecer: Number(op.aquecer), medir: Number(op.medir) }
  const comum = {
    url: URL_SALA, hwnd, features, pagina: pasta, codec: op.codec, largura, altura, fps: Number(op.fps),
    bitrate: Number(op.mbps) * 1e6, bruto: altura > 1440, ...segundos, dump: null
  }
  const total = segundos.aquecer + segundos.medir + 25
  let doNativo = null
  let doChromium = null
  if (op.motor === 'nativo') doNativo = await nativo(comum, {
      codec: op.codec, encoder: op['sem-placa'] ? 'software' : op.encoder, audio: op.som, simulcast: op.camada,
      source: op.tela ? { kind: 'screen', index: 0 } : { kind: 'window', hwnd: Number(hwnd) }
    }, op.log ? { SALINHA_LIVE_LOG: op.log } : {})
  else {
    // Uma linha marca que está no ar; a do resultado chega depois.
    doChromium = new Promise((ok, falha) => {
      eletron('transmite', { ...comum, semPlaca: op['sem-placa'] }, (l) => {
        if (l.startsWith('RESULTADO ')) ok(JSON.parse(l.slice(10)))
        return l === 'NO_AR' ? true : undefined
      }, 25).then(({ filho }) => enfraquecer(filho, fonte)).catch(falha)
    })
    await new Promise((ok) => setTimeout(ok, 3000))
  }
  if (doNativo) enfraquecer(doNativo.filho, fonte)
  const assistindo = eletron('assiste', { ...comum, features: doEspectador, dump: op.vmaf ? join(pasta, 'recebido.bin') : null }, (l) => (l.startsWith('RESULTADO ') ? JSON.parse(l.slice(10)) : undefined), total)
  await new Promise((ok) => setTimeout(ok, 2000))
  // Ao restaurar, o Windows dá o foco à janela.
  if (op.foco) ['minimizar', 'restaurar'].forEach((acao) => mexer(hwnd, acao))
  await new Promise((ok) => setTimeout(ok, segundos.aquecer * 1000))
  const cpuA = doNativo ? cpuDoProcesso(doNativo.filho.pid) : null
  await new Promise((ok) => setTimeout(ok, (segundos.medir / 2) * 1000))
  const gpu = placa()
  const { valor: assiste } = await assistindo
  const cpuB = doNativo ? cpuDoProcesso(doNativo.filho.pid) : null
  const transmite = doNativo ? resumoNativo(doNativo.estado, segundos.medir, ((cpuB.gasto - cpuA.gasto) * 1000) / (cpuB.em - cpuA.em)) : await doChromium
  const qualidade = op.vmaf
    ? calcularVmaf({ arquivo: join(pasta, 'recebido.bin'), codec: assiste.codec, tamanho: assiste.tamanho, fonte: [larguraFonte, alturaFonte], modo: op.modo, pasta, bin: exigir('BANCADA_BIN') })
    : null
  return { rotulo: op.rotulo || `${op.motor} ${op.codec} ${op.saida ?? op.fonte}@${op.fps} ${op.modo}`, opcoes: op, transmite, assiste, gpu, qualidade }
}

const n = (v, casas = 1) => (typeof v === 'number' ? v.toFixed(casas) : '-')

try {
  const r = await principal()
  const { transmite: t, assiste: a, gpu, qualidade: q } = r
  console.log(
    `${r.rotulo} | ${t.codec?.replace('video/', '')} ${t.encoder} ${t.tamanho} | captura ${n(t.capturaFps)} envio ${n(t.fps)} fps, encode ${n(t.encodeMs)} ms, ${n(t.mbps)} Mbps, chaves ${t.chaves}, limite ${t.limite}, CPU ${n(t.cpuNucleos, 2)} núcleos` +
      ` | recebe ${a.tamanho} decod ${n(a.decodificadosFps)} mostrados ${n(a.mostradosFps)} distintos ${n(a.distintosFps)} fps, cobertura ${n(a.cobertura * 100, 0)}%, agendados p/ 60 Hz ${n(a.fluidez)} fps (tremor ${n(a.tremor)} ms), congelou ${a.congelou}, latência ${n(a.latenciaMs, 0)}/${n(a.latenciaP95, 0)} ms, 1º quadro ${n(a.primeiroQuadroMs, 0)} ms, CPU ${n(a.cpuNucleos, 2)}` +
      ` | GPU ${gpu.gpu}% enc ${gpu.enc}% dec ${gpu.dec}%${q ? ` | VMAF ${n(q.vmaf)} (p5 ${n(q.p5)}), ${n(q.chegaram * 100, 0)}% dos quadros da fonte chegaram` : ''}`
  )
  if (process.env.BANCADA_SAIDA) appendFileSync(process.env.BANCADA_SAIDA, JSON.stringify(r) + '\n')
} catch (erro) {
  console.error(`FALHOU: ${erro.message} (${pasta})`)
  process.exitCode = 1
} finally {
  encerrar(!process.exitCode && !process.env.BANCADA_GUARDAR)
}
