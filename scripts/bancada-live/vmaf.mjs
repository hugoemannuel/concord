// VMAF do que chegou ao espectador: decodifica o fluxo gravado, lê o contador de
// cada quadro, desenha os mesmos quadros de novo na fonte e compara.
import { execFileSync, spawnSync } from 'child_process'
import { closeSync, openSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'

const MAX_QUADROS = 90
const FORMATO = { 'video/H264': 'h264', 'video/H265': 'hevc', 'video/AV1': 'ivf', 'video/VP9': 'ivf' }
const FOURCC = { 'video/AV1': 'AV01', 'video/VP9': 'VP90' }

/** O arquivo com o cabeçalho do IVF na frente (o de cada quadro já veio do assiste.ts). */
function comoIvf(arquivo, codec, largura, altura) {
  const cabecalho = Buffer.alloc(32)
  cabecalho.write('DKIF', 0)
  cabecalho.writeUInt16LE(32, 6)
  cabecalho.write(FOURCC[codec], 8)
  cabecalho.writeUInt16LE(largura, 12)
  cabecalho.writeUInt16LE(altura, 14)
  cabecalho.writeUInt32LE(60, 16)
  cabecalho.writeUInt32LE(1, 20)
  const novo = `${arquivo}.ivf`
  writeFileSync(novo, Buffer.concat([cabecalho, readFileSync(arquivo)]))
  return novo
}

const ffmpeg = (args, extra = {}) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 28, ...extra })
  if (r.status !== 0) throw new Error(`ffmpeg: ${String(r.stderr).slice(0, 400)}`)
  return r
}

/** O contador de cada quadro decodificado (1 pixel por bloco do código de barras). */
function contadores(arquivo, formato, altura) {
  const lado = altura / 90
  const { stdout } = ffmpeg(['-f', formato, '-i', arquivo, '-vf', `crop=${Math.round(lado * 34)}:${Math.round(lado * 5)}:0:0,scale=34:5:flags=area,format=gray`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'])
  const lista = []
  for (let q = 0; q + 170 <= stdout.length; q += 170) {
    const linha = (y) => {
      let v = 0
      for (let i = 0; i < 32; i++) v = (v * 2 + (stdout[q + y * 34 + 1 + i] > 127 ? 1 : 0)) >>> 0
      return v
    }
    const numero = linha(1)
    lista.push(linha(3) === ~numero >>> 0 ? numero : -1)
  }
  return lista
}

export function calcularVmaf({ arquivo: gravado, codec, tamanho, fonte, modo, pasta, bin }) {
  const formato = FORMATO[codec]
  if (!formato) throw new Error(`sem VMAF para ${codec}`)
  const [largura, altura] = tamanho.split('x').map(Number)
  const arquivo = formato === 'ivf' ? comoIvf(gravado, codec, largura, altura) : gravado
  const lidos = contadores(arquivo, formato, altura)
  // Uma sequência contínua do fim (já estável), só com quadros lidos.
  const fim = lidos.length - 5
  const inicio = Math.max(0, fim - MAX_QUADROS)
  const numeros = lidos.slice(inicio, fim)
  if (numeros.length < 20 || numeros.includes(-1)) throw new Error(`poucos quadros legíveis: ${numeros.length}`)
  const referencia = join(pasta, 'referencia.bgra')
  const saida = openSync(referencia, 'w')
  execFileSync(bin, ['quadros', String(fonte[0]), String(fonte[1]), modo, numeros.join(',')], { stdio: ['ignore', saida, 'inherit'] })
  closeSync(saida)
  // Compara no tamanho da fonte (o que a pessoa veria), sem a faixa do código de barras.
  // Lado ímpar: a live perde a última linha ou coluna, e a referência também.
  const [l, a] = fonte.map((lado) => lado & ~1)
  const faixa = Math.ceil(a / 18 / 2) * 2
  const corte = `crop=${l}:${a - faixa}:0:${faixa}`
  const modelo = fonte[1] > 1440 ? 'vmaf_4k_v0.6.1' : 'vmaf_v0.6.1'
  const registro = join(pasta, 'vmaf.json')
  ffmpeg([
    '-f', formato, '-i', arquivo,
    '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', `${fonte[0]}x${fonte[1]}`, '-i', referencia,
    '-filter_complex',
    `[0:v]trim=start_frame=${inicio}:end_frame=${fim},settb=1/60,setpts=N,scale=${l}:${a}:flags=bicubic,${corte},format=yuv420p[a];` +
      `[1:v]settb=1/60,setpts=N,scale=out_color_matrix=bt709:out_range=tv,${corte},format=yuv420p[b];` +
      `[a][b]libvmaf=model=version=${modelo}:n_threads=12:log_fmt=json:log_path=vmaf.json`,
    '-f', 'null', '-'
  ], { cwd: pasta })
  const { frames, pooled_metrics: total } = JSON.parse(readFileSync(registro, 'utf8'))
  const notas = frames.map((f) => f.metrics.vmaf).sort((x, y) => x - y)
  // Dos quadros que a fonte desenhou, quantos chegaram (fluidez, sem depender da tela).
  const bons = lidos.filter((n) => n >= 0)
  const chegaram = new Set(bons).size / (bons.at(-1) - bons[0] + 1)
  return { vmaf: total.vmaf.mean, p5: notas[Math.floor(notas.length * 0.05)], quadros: notas.length, chegaram, largura, altura }
}
