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
const FLAGS = ['target-feature=+crt-static', 'link-arg=/DELAYLOAD:mfplat.dll', 'link-arg=delayimp.lib']
const LIGACAO = ['--config', `target.${ALVO}.rustflags=${JSON.stringify(FLAGS.flatMap((f) => ['-C', f]))}`]
const args = [comando, '--release', '--target', ALVO, ...LIGACAO, ...prepararSdk(), ...resto]
const { status } = spawnSync('cargo', args, { cwd: AQUI, stdio: 'inherit' })
// O [patch] reescreve o Cargo.lock; o do repositório volta.
if (!process.env.CONCORD_LIVE_ATUALIZAR_LOCK) writeFileSync(trava, antes)
if (status === 0 && comando === 'build') {
  const pasta = join(process.env.CARGO_TARGET_DIR ?? join(AQUI, 'target'), ALVO, 'release')
  const app = join(AQUI, '..', '..', 'frontend', 'resources', 'win')
  mkdirSync(app, { recursive: true })
  copyFileSync(join(pasta, 'concord-live.exe'), join(app, 'concord-live.exe'))
  console.log(`pronto: ${join(app, 'concord-live.exe')}`)
}
process.exit(status ?? 1)
