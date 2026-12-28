// Publica um APK novo do app Android na release `android` do GitHub (ADR 0084): o site baixa o
// salinha.apk de lá e os apps instalados conferem o android.json para se atualizar.
//
//   EXPO_PUBLIC_SERVER_URL=https://servidor GOOGLE_SERVICES_JSON=... node scripts/publish-android.mjs
//   ... node scripts/publish-android.mjs --obrigatoria   # quem tem versão mais antiga só usa o app depois de atualizar
//
// Usa as mesmas variáveis do scripts/mobile-build.mjs (build de release) e o `gh` logado no repositório.
// Precisa do keystore dos APKs anteriores (SALINHA_KEYSTORE_*): o Android recusa instalar por cima um APK com
// outra assinatura, e todo app instalado ficaria tentando uma atualização que nunca entra.
// Publicar distribui o APK para todo mundo: só rode com o ok do dono.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ANDROID_RELEASE_APK_URL, buildPlan, minVersionFor, updateManifest } from './lib/mobileBuild.mjs'
import { ROOT, run } from './lib/run.mjs'

const dist = path.join(ROOT, 'mobile', 'dist')
const manifestFile = path.join(dist, 'android.json')

function stop(message) {
  console.error(`❌ ${message}`)
  process.exit(1)
}

/** O android.json no ar agora: a versão mínima dele continua valendo. */
async function published() {
  const response = await fetch(ANDROID_RELEASE_APK_URL.replace(/salinha\.apk$/, 'android.json'))
  if (response.status === 404) return null
  if (!response.ok) stop(`Não deu para ler o android.json publicado (HTTP ${response.status}).`)
  return response.json()
}

if (!buildPlan(process.env).signed) stop('Sem o keystore dos APKs anteriores (SALINHA_KEYSTORE_*): não dá para publicar.')
const previous = await published()
if (run('node', ['scripts/mobile-build.mjs'], ROOT) !== 0) process.exit(1)

const { versionCode, apk } = JSON.parse(readFileSync(manifestFile, 'utf8'))
if (previous && versionCode <= previous.versionCode) stop(`A versão ${versionCode} não é mais nova que a publicada (${previous.versionCode}).`)
const min = minVersionFor({ required: process.argv.includes('--obrigatoria'), versionCode, previous })
writeFileSync(manifestFile, `${JSON.stringify(updateManifest(versionCode, apk, min))}\n`)

const files = [path.join(dist, 'salinha.apk'), manifestFile]
if (run('gh', ['release', 'upload', 'android', ...files, '--clobber'], ROOT) !== 0) process.exit(1)
console.log(`\n✅ APK ${versionCode} publicado na release android${min ? ` (mínima: ${min})` : ''}.`)
