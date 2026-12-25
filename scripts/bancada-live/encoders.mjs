// Compara ajustes de encoder com os mesmos quadros, sem rede: velocidade máxima,
// tempo por quadro e VMAF. Só Windows; compila o concord-live em modo de teste.
//
//   node scripts/bancada-live/encoders.mjs --tamanho 3840x2160 --mbps 12,25
//     [--codecs h265,h264,av1] [--apis nvenc,mf] [--modo jogo] [--quadros 60]
//     [--ajustes "preset=4,passes=1;preset=1,passes=0"] [--sem-vmaf]
import { execFileSync, spawnSync } from 'child_process'
import { appendFileSync, closeSync, mkdirSync, mkdtempSync, openSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { parseArgs } from 'util'
import { calcularVmaf } from './vmaf.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const { values: op } = parseArgs({
  options: {
    tamanho: { type: 'string', default: '2560x1440' },
    mbps: { type: 'string', default: '10' },
    codecs: { type: 'string', default: 'h265,h264,av1' },
    apis: { type: 'string', default: 'nvenc,mf' },
    modo: { type: 'string', default: 'jogo' },
    quadros: { type: 'string', default: '60' },
    ajustes: { type: 'string', default: '' },
    'sem-vmaf': { type: 'boolean', default: false }
  }
})
const [largura, altura] = op.tamanho.split('x').map(Number)
const pasta = mkdtempSync(join(tmpdir(), 'bancada-encoders-')).replaceAll('\\', '/')

function medir(api, fonte) {
  const destino = `${pasta}/${api}`
  mkdirSync(destino)
  const teste = spawnSync(
    'node',
    [join(AQUI, '../../native/concord-live/construir-windows.mjs'), 'test', '--', '--ignored', '--nocapture', 'mede_encoders'],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        BANCADA_QUADROS: fonte, BANCADA_TAMANHO: op.tamanho, BANCADA_MBPS: op.mbps, BANCADA_CODECS: op.codecs,
        BANCADA_APIS: api, BANCADA_AJUSTES: op.ajustes, BANCADA_PASTA: destino
      }
    }
  )
  if (teste.status !== 0) throw new Error(`${teste.stdout}\n${teste.stderr}`.slice(-1500))
  return teste.stdout.split('\n').filter((l) => l.includes('MEDIDA ')).map((l) => JSON.parse(l.slice(l.indexOf('MEDIDA ') + 7)))
}

try {
  const fonte = `${pasta}/fonte.bgra`
  const saida = openSync(fonte, 'w')
  const numeros = Array.from({ length: Number(op.quadros) }, (_, i) => 100 + i)
  execFileSync(process.env.BANCADA_BIN, ['quadros', String(largura), String(altura), op.modo, numeros.join(',')], { stdio: ['ignore', saida, 'inherit'] })
  closeSync(saida)
  // Um processo por API: depois que o Media Foundation usa a placa, o driver da
  // NVIDIA recusa abrir o NVENC direto no mesmo processo.
  const medidas = op.apis.split(',').flatMap((api) => medir(api, fonte))
  if (medidas.length === 0) throw new Error('nenhum encoder no filtro')
  for (const m of medidas) {
    if (!op['sem-vmaf']) {
      const codec = { h264: 'video/H264', h265: 'video/H265', av1: 'video/AV1' }[m.codec]
      const q = calcularVmaf({ arquivo: m.arquivo, codec, tamanho: op.tamanho, fonte: [largura, altura], modo: op.modo, pasta, bin: process.env.BANCADA_BIN })
      Object.assign(m, { vmaf: q.vmaf, p5: q.p5 })
    }
    const n = (v) => v?.toFixed(1) ?? '-'
    console.log(`${op.tamanho} ${op.modo} ${m.api} ${m.codec} ${m.mbpsPedido}→${n(m.mbps)} Mbps [${m.ajuste}] | máx ${m.fpsMaximo} fps, ${n(m.msMediano)}/${n(m.msP95)} ms | VMAF ${n(m.vmaf)} (p5 ${n(m.p5)}) | chaves ${m.chaves}, maior quadro ${n(m.maiorSobreMedia)}x`)
    if (process.env.BANCADA_SAIDA) appendFileSync(process.env.BANCADA_SAIDA, JSON.stringify({ ...m, tamanho: op.tamanho, modo: op.modo }) + '\n')
  }
} catch (erro) {
  console.error(`FALHOU: ${erro.message}`)
  process.exitCode = 1
} finally {
  rmSync(pasta, { recursive: true, force: true })
}
