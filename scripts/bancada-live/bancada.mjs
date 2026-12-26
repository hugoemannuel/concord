// O que as medições da live têm em comum: LiveKit local, janela de teste, o
// transmissor (nativo ou Chromium) e o espectador, tudo neste PC (só Windows).
import { execFileSync, spawn, spawnSync } from 'child_process'
import { createHmac } from 'crypto'
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { createRequire } from 'module'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(AQUI, '../../frontend/package.json'))
const PORTA = 7890
export const URL_SALA = `ws://127.0.0.1:${PORTA}`
export const pasta = mkdtempSync(join(tmpdir(), 'bancada-live-'))
const filhos = []

export const exigir = (nome) => {
  if (!process.env[nome]) throw new Error(`defina ${nome}`)
  return process.env[nome]
}

function token(identidade, fontes) {
  const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const agora = Math.floor(Date.now() / 1000)
  const corpo = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
    iss: 'devkey',
    sub: identidade,
    nbf: agora - 10,
    exp: agora + 600,
    video: { room: 'bancada', roomJoin: true, canPublish: fontes, canSubscribe: !fontes },
    roomConfig: { syncStreams: true }
  })}`
  return `${corpo}.${createHmac('sha256', 'secret'.padEnd(32, '0')).update(corpo).digest('base64url')}`
}

function abrir(cmd, args, { env = {}, linha = () => {}, stdin = 'ignore', aoAbrir = () => {} } = {}) {
  const filho = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: [stdin, 'pipe', 'pipe'], windowsHide: true })
  filhos.push(filho)
  let resto = ''
  const ler = (pedaco) => {
    const linhas = (resto + pedaco).split('\n')
    resto = linhas.pop()
    linhas.forEach((l) => linha(l.trim()))
  }
  filho.stdout.setEncoding('utf8').on('data', ler)
  filho.stderr.setEncoding('utf8').on('data', (t) => appendFileSync(join(pasta, 'erros.log'), t))
  aoAbrir(filho)
  return filho
}

/** Resolve com o que `achar` devolver para uma linha; rejeita se demorar. */
function esperarLinha(cmd, args, achar, segundos, extra = {}) {
  return new Promise((ok, falha) => {
    const prazo = setTimeout(() => falha(new Error(`${cmd}: nada em ${segundos}s (${pasta})`)), segundos * 1000)
    const filho = abrir(cmd, args, {
      ...extra,
      linha: (l) => {
        extra.linha?.(l)
        if (l.startsWith('ERRO ')) {
          clearTimeout(prazo)
          falha(new Error(l))
          return
        }
        const valor = achar(l)
        if (valor === undefined) return
        clearTimeout(prazo)
        ok({ valor, filho })
      }
    })
  })
}

export async function montarPagina() {
  const esbuild = require('esbuild')
  await esbuild.build({
    entryPoints: [join(AQUI, 'pagina.ts')],
    bundle: true,
    outfile: join(pasta, 'pagina.js'),
    format: 'iife',
    nodePaths: [join(AQUI, '../../frontend/node_modules')],
    define: { 'import.meta.env': '{}' },
    logLevel: 'error',
    loader: { '.mp3': 'empty', '.wasm': 'empty', '.webp': 'empty', '.png': 'empty' }
  })
  writeFileSync(
    join(pasta, 'pagina.html'),
    '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><video autoplay muted playsinline style="width:100vw;height:100vh"></video><script src="pagina.js"></script>'
  )
}

/** Os mesmos switches do app, compilados do próprio código dele. */
export async function switches() {
  const saida = join(pasta, 'features.cjs')
  await require('esbuild').build({
    entryPoints: [join(AQUI, '../../frontend/src/main/screen/chromiumFeatures.ts')],
    bundle: true, platform: 'node', format: 'cjs', outfile: saida
  })
  return createRequire(import.meta.url)(saida).chromiumFeatures('win32')
}

/** Os switches de um espectador que não decodifica H.265: recebe o codec reserva. */
export const semH265 = ({ enable, disable }) => ({
  enable: enable.split(',').filter((f) => !/H265|HEVC/i.test(f)).join(),
  disable: `${disable},WebRtcAllowH265Receive,PlatformHEVCDecoderSupport`
})

/** `nome`: a identidade na sala, para quem abre mais de um do mesmo papel. */
export const eletron = (papel, comum, achar, segundos, nome = papel) =>
  esperarLinha(require('electron'), [join(AQUI, 'eletron.cjs')], achar, segundos, {
    env: { BANCADA: JSON.stringify({ ...comum, papel, perfil: join(pasta, nome), token: token(nome, papel === 'transmite') }) },
    linha: (l) => /^(ERRO|\[)/.test(l) && console.error(l)
  })

export const mandar = (filho, comando) => filho.stdin.write(JSON.stringify(comando) + '\n')

/** O motor nativo, falando o mesmo protocolo que o app (JSON por linha). */
export async function nativo(comum, pedido, env = {}) {
  const estado = { stats: [], tempos: {}, eventos: [] }
  const inicio = Date.now()
  const achar = (l) => {
    if (!l.startsWith('{')) return undefined
    const e = JSON.parse(l)
    if (e.event !== 'preview') appendFileSync(join(pasta, 'eventos.jsonl'), l + '\n')
    if (e.event === 'stats') estado.stats.push({ em: Date.now(), linhas: e.stats })
    else if (e.event === 'preview') estado.previas = (estado.previas ?? 0) + 1
    else {
      estado.eventos.push(e)
      estado.tempos[e.event] ??= Date.now() - inicio
      if (e.event === 'error') console.error(l)
    }
    return e.event === 'published' ? e : undefined
  }
  const comecar = (filho) =>
    mandar(filho, {
      cmd: 'start',
      url: comum.url,
      token: token('transmite', true),
      quality: { width: comum.largura, height: comum.altura, fps: comum.fps, maxBitrate: comum.bitrate },
      preview: true,
      ...pedido
    })
  const { filho } = await esperarLinha(exigir('LIVE_BIN'), [], achar, 20, { stdin: 'pipe', aoAbrir: comecar, env })
  return { filho, estado }
}

export async function servidor() {
  writeFileSync(join(pasta, 'livekit.yaml'), [
    `port: ${PORTA}`, 'bind_addresses: ["127.0.0.1"]', 'log_level: info',
    'rtc:', '  tcp_port: 7891', '  udp_port: 7892', '  use_external_ip: false', '  node_ip: 127.0.0.1', '  enable_loopback_candidate: true',
    'keys:', `  devkey: "${'secret'.padEnd(32, '0')}"`
  ].join('\n'))
  await esperarLinha(exigir('LIVEKIT_BIN'), ['--config', join(pasta, 'livekit.yaml')], (l) => (/starting LiveKit server/.test(l) ? true : undefined), 15, {
    linha: (l) => appendFileSync(join(pasta, 'livekit.log'), l + '\n')
  }).catch(() => {})
}

/** A janela de teste: o HWND e o processo dela. */
export async function janela(largura, altura, fps, modo, carga = 0, linha = () => {}) {
  const args = ['janela', largura, altura, fps, modo, carga].map(String)
  const { valor, filho } = await esperarLinha(exigir('BANCADA_BIN'), args, (l) => (/^\d+$/.test(l) ? l : undefined), 10, { linha })
  return { hwnd: valor, filho }
}

/** Muda a janela de teste de fora, como o usuário faria. */
export const mexer = (hwnd, ...args) => execFileSync(exigir('BANCADA_BIN'), ['mexer', hwnd, ...args.map(String)])

/** Um computador mais fraco: o processo e os filhos dele só usam os primeiros `n` processadores lógicos. */
export function limitarNucleos(pid, n) {
  const arvore = 'function Limitar($p) { Get-CimInstance Win32_Process -Filter "ParentProcessId=$p" | ForEach-Object { Limitar $_.ProcessId }; (Get-Process -Id $p).ProcessorAffinity = $mascara }'
  execFileSync('powershell', ['-NoProfile', '-Command', `$mascara = ${2 ** n - 1}; ${arvore}; Limitar ${pid}`], { stdio: 'ignore' })
}

/** Um jogo que ocupa `quantos` processadores lógicos inteiros. */
export const ocupar = (quantos) => Array.from({ length: quantos }, () => abrir(process.execPath, ['-e', 'for (;;);']))

export function encerrar(apagar) {
  filhos.forEach((f) => f.exitCode === null && spawnSync('taskkill', ['/PID', String(f.pid), '/T', '/F'], { windowsHide: true }))
  if (apagar) setTimeout(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }), 300)
}
