// Compila o concord-live para Windows com o SDK corrigido (preparar-sdk.mjs).
//
//   node native/concord-live/construir-windows.mjs [build|test|clippy] [args do cargo]
import { spawnSync } from 'child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { prepararSdk } from './preparar-sdk.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const ALVO = 'x86_64-pc-windows-msvc'
const [comando = 'build', ...resto] = process.argv.slice(2)
const trava = join(AQUI, 'Cargo.lock')
const antes = readFileSync(trava)
// O libwebrtc pronto usa a biblioteca C estática: o resto precisa usar a mesma
// (e o executável não depende do pacote do Visual C++ no computador da pessoa).
// O Media Foundation só é carregado se existir: as edições N do Windows vêm sem
// ele, e o programa nem abriria (nelas a live vai pelo NVENC ou pelo processador).
const DEPOIS = ['mfplat.dll', 'msdmo.dll'].map((dll) => `link-arg=/DELAYLOAD:${dll}`)
const FLAGS = ['target-feature=+crt-static', ...DEPOIS, 'link-arg=delayimp.lib']
const LIGACAO = ['--config', `target.${ALVO}.rustflags=${JSON.stringify(FLAGS.flatMap((f) => ['-C', f]))}`]
// O webrtc-sys vai sem otimização por causa de um erro que só existe no encoder do Linux (Cargo.toml).
const OTIMIZADO = ['--config', 'profile.release.package.webrtc-sys.opt-level=3']
const args = [comando, '--release', '--target', ALVO, ...LIGACAO, ...OTIMIZADO, ...prepararSdk(), ...resto]
const { status } = spawnSync('cargo', args, { cwd: AQUI, stdio: 'inherit' })
// O [patch] tira do Cargo.lock a origem dos pacotes corrigidos, e sem ela o build do
// Linux (--locked) falha: o do repositório volta. Dependência nova entra no lock com um
// `cargo metadata` nesta pasta, sem o patch.
writeFileSync(trava, antes)
if (status === 0 && comando === 'build') {
  const pasta = join(process.env.CARGO_TARGET_DIR ?? join(AQUI, 'target'), ALVO, 'release')
  const app = join(AQUI, '..', '..', 'frontend', 'resources', 'win')
  mkdirSync(app, { recursive: true })
  copyFileSync(join(pasta, 'concord-live.exe'), join(app, 'concord-live.exe'))
  console.log(`pronto: ${join(app, 'concord-live.exe')}`)
}
process.exit(status ?? 1)
