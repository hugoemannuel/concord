// Publica um APK novo do app Android na release `android` do GitHub (ADR 0084): o site baixa o
// salinha.apk de lá e os apps instalados conferem o android.json para se atualizar.
//
//   EXPO_PUBLIC_SERVER_URL=https://servidor GOOGLE_SERVICES_JSON=... node scripts/publish-android.mjs
//   ... node scripts/publish-android.mjs --obrigatoria   # quem tem versão mais antiga só usa o app depois de atualizar
//   ... node scripts/publish-android.mjs --sem-build     # publica o mobile/dist que já foi gerado e testado
//
// Usa as mesmas variáveis do scripts/mobile-build.mjs (build de release) e o `gh` logado no repositório.
// Antes de publicar confere a assinatura com a do APK que está no ar: o Android recusa instalar por cima um APK com
// outra, e todo app instalado ficaria tentando uma atualização que nunca entra.
// Publicar distribui o APK para todo mundo: só rode com o ok do dono.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ANDROID_RELEASE_APK_URL, minVersionFor, sameSigner, updateManifest } from './lib/mobileBuild.mjs'
import { capture, ROOT, run } from './lib/run.mjs'

const has = (flag) => process.argv.includes(flag)
const dist = path.join(ROOT, 'mobile', 'dist')
const manifestFile = path.join(dist, 'android.json')
const newApk = path.join(dist, 'salinha.apk')

function stop(message) {
  console.error(`❌ ${message}`)
  process.exit(1)
}

async function download(url) {
  const response = await fetch(url)
  if (response.status === 404) return null
  if (!response.ok) stop(`Não deu para baixar ${url} (HTTP ${response.status}).`)
  return response
}

/** O android.json no ar agora: a versão mínima dele continua valendo. */
const published = async () => (await download(ANDROID_RELEASE_APK_URL.replace(/salinha\.apk$/, 'android.json')))?.json() ?? null

/** O apksigner da versão mais nova do SDK. */
function certsOf(apk) {
  const tools = path.join(process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? '', 'build-tools')
  const version = readdirSync(tools).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)
  return capture('java', ['-jar', path.join(tools, version, 'lib', 'apksigner.jar'), 'verify', '--print-certs', apk])
}

/** O APK novo instala por cima do que está no ar? */
async function checkSigner() {
  const response = await download(ANDROID_RELEASE_APK_URL)
  if (!response) return
  const current = path.join(dist, 'publicado.apk')
  writeFileSync(current, Buffer.from(await response.arrayBuffer()))
  if (!sameSigner(certsOf(current), certsOf(newApk))) stop('A assinatura do APK novo é diferente da do publicado: ninguém conseguiria atualizar.')
}

if (!existsSync(process.env.GOOGLE_SERVICES_JSON ?? '')) stop('Defina GOOGLE_SERVICES_JSON: sem ele o app para de receber notificações.')
const previous = await published()
if (!has('--sem-build') && run('node', ['scripts/mobile-build.mjs'], ROOT) !== 0) process.exit(1)

const { versionCode, apk } = JSON.parse(readFileSync(manifestFile, 'utf8'))
if (previous && versionCode <= previous.versionCode) stop(`A versão ${versionCode} não é mais nova que a publicada (${previous.versionCode}).`)
await checkSigner()
const min = minVersionFor({ required: has('--obrigatoria'), versionCode, previous })
writeFileSync(manifestFile, `${JSON.stringify(updateManifest(versionCode, apk, min))}\n`)

if (run('gh', ['release', 'upload', 'android', newApk, manifestFile, '--clobber'], ROOT) !== 0) process.exit(1)
console.log(`\n✅ APK ${versionCode} publicado na release android${min ? ` (mínima: ${min})` : ''}.`)
