// SDK Rust do LiveKit com as mudanças da Salinha para o Windows (docs/adr/0135):
// copia os pacotes do registro do cargo para target/sdk-windows, aplica os
// arquivos e os .patch de patches/windows e devolve os --config que fazem o
// cargo usar as cópias.
//
//   node native/concord-live/preparar-sdk.mjs            prepara
//   node native/concord-live/preparar-sdk.mjs --gerar    refaz os .patch a partir da cópia editada
import { execFileSync, spawnSync } from 'child_process'
import { createHash } from 'crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { homedir, tmpdir } from 'os'
import { dirname, join, relative } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const PATCHES = join(AQUI, 'patches', 'windows')
const DESTINO = join(AQUI, 'target', 'sdk-windows')
/** As versões do Cargo.lock que o alvo Windows usa. */
export const PACOTES = { 'webrtc-sys': '0.4.2', libwebrtc: '0.5.2', livekit: '0.15.0' }

const arquivos = (pasta, base = pasta) =>
  readdirSync(pasta, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? arquivos(join(pasta, e.name), base) : [relative(base, join(pasta, e.name))]))
    .sort()

function origem(pacote) {
  const registro = join(process.env.CARGO_HOME ?? join(homedir(), '.cargo'), 'registry', 'src')
  const achar = () =>
    existsSync(registro) &&
    readdirSync(registro).map((r) => join(registro, r, `${pacote}-${PACOTES[pacote]}`)).find((p) => existsSync(p))
  if (!achar()) execFileSync('cargo', ['fetch', '--locked'], { cwd: AQUI, stdio: 'inherit' })
  const pasta = achar()
  if (!pasta) throw new Error(`${pacote} ${PACOTES[pacote]} não está no registro do cargo`)
  return pasta
}

/** Sem achar o repositório de fora: o git apply ignoraria uma pasta fora do índice. */
const git = (args, cwd) =>
  spawnSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(cwd) } })

function preparar(pacote) {
  const pasta = join(DESTINO, pacote)
  rmSync(pasta, { recursive: true, force: true })
  cpSync(origem(pacote), pasta, { recursive: true })
  const novos = join(PATCHES, pacote)
  if (existsSync(novos)) cpSync(novos, pasta, { recursive: true })
  const patch = join(PATCHES, `${pacote}.patch`)
  if (!existsSync(patch)) return
  const r = git(['apply', '--whitespace=nowarn', patch], pasta)
  if (r.status !== 0) throw new Error(`${pacote}.patch não aplicou:\n${r.stderr}`)
}

/** O que muda o resultado: versões, patches e este script. */
function assinatura() {
  const h = createHash('sha256').update(JSON.stringify(PACOTES)).update(readFileSync(fileURLToPath(import.meta.url)))
  for (const nome of arquivos(PATCHES)) h.update(nome).update(readFileSync(join(PATCHES, nome)))
  return h.digest('hex')
}

export function prepararSdk() {
  const marca = join(DESTINO, 'pronto')
  const atual = assinatura()
  if (!existsSync(marca) || readFileSync(marca, 'utf8') !== atual) {
    mkdirSync(DESTINO, { recursive: true })
    Object.keys(PACOTES).forEach(preparar)
    writeFileSync(marca, atual)
  }
  return Object.keys(PACOTES).flatMap((p) => [
    '--config',
    `patch.crates-io.${p}.path='${join(DESTINO, p).replaceAll('\\', '/')}'`
  ])
}

/** Depois de editar target/sdk-windows/<pacote>: o diff contra o original vira o .patch. */
function gerar(pacote) {
  const raiz = mkdtempSync(join(tmpdir(), 'sdk-'))
  cpSync(origem(pacote), join(raiz, 'a'), { recursive: true })
  cpSync(join(DESTINO, pacote), join(raiz, 'b'), { recursive: true })
  const novos = join(PATCHES, pacote)
  if (existsSync(novos)) arquivos(novos).forEach((f) => rmSync(join(raiz, 'b', f)))
  const { stdout } = git(['diff', '--no-index', '--no-color', '--no-prefix', 'a', 'b'], raiz)
  // Sem prefixo, os caminhos já saem como a/… e b/…, que o git apply espera.
  const patch = join(PATCHES, `${pacote}.patch`)
  if (stdout) writeFileSync(patch, stdout)
  else rmSync(patch, { force: true })
  rmSync(raiz, { recursive: true, force: true })
  console.log(`${pacote}.patch: ${stdout.split('\n').length} linhas`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--gerar')) {
    Object.keys(PACOTES).forEach(gerar)
    writeFileSync(join(DESTINO, 'pronto'), assinatura())
  } else console.log(prepararSdk().join('\n'))
}
