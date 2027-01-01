// Build local do APK do app mobile (sem EAS nem conta Expo).
//
//   EXPO_PUBLIC_SERVER_URL=https://servidor node scripts/mobile-build.mjs   # APK de distribuição (release)
//   node scripts/mobile-build.mjs --dev                                      # build de desenvolvimento
//
// --dev gera um APK de debug (mobile/dist/salinha-dev.apk) que carrega o JavaScript do Metro: instale uma
// vez e, daí em diante, é só `yarn start` + `adb reverse tcp:8081 tcp:8081` (hot reload). Só precisa
// refazer quando mudar módulo nativo (package.json, app.config.ts, plugins). Não pede URL nem keystore.
//
// Variáveis: ANDROID_HOME (Android SDK), EXPO_PUBLIC_SERVER_URL e, para um APK
// distribuível, SALINHA_KEYSTORE_PATH / _PASSWORD e SALINHA_KEY_ALIAS / _PASSWORD
// (keystore fora do repo, com backup: perdê-lo impede atualizar o APK instalado).
// SALINHA_ABIS (só no release): arquiteturas do APK, padrão "arm64-v8a" (celulares de 64 bits). Some o
// "armeabi-v7a" para celulares de 32 bits antigos. x86 e x86_64 são de emulador e custam dezenas de MB
// cada; o build --dev leva todas porque o emulador é x86_64.
// O APK de release que declara uma permissão bloqueada pelo Google Play Protect é recusado (lib/playProtect.mjs).
// JAVA_HOME deve ser um JDK aceito pelo Gradle do Expo (testado com 25).
// No Windows, com o repo em caminho longo, o build roda numa cópia em pasta curta
// (SALINHA_BUILD_DIR, padrão C:\sb) por causa do limite de 260 caracteres do ninja.
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { apkManifest } from './lib/androidSdk.mjs'
import { ANDROID_RELEASE_APK_URL, apkInfo, buildDir, buildPlan, cmakeDirProperty, ninjaSupportsLongPaths, syncArgs, updateManifest, versionCodeFrom } from './lib/mobileBuild.mjs'
import { playProtectProblem } from './lib/playProtect.mjs'
import { ROOT, run } from './lib/run.mjs'

const mobile = path.join(ROOT, 'mobile')
const MODE = process.argv.includes('--dev') ? 'dev' : 'release'
const APK = apkInfo(MODE)
const OUT = path.join(mobile, APK.out)

// Copia as fontes (sem node_modules, android e .expo) para a pasta curta e instala lá.
function syncToShortDir(dir) {
  mkdirSync(dir, { recursive: true })
  // robocopy devolve 0-7 em sucesso (bits de "copiou algo"), 8+ em erro.
  const copy = spawnSync('robocopy', syncArgs(mobile, dir), { stdio: 'inherit' })
  if ((copy.status ?? 8) >= 8) process.exit(1)
  if (run('yarn', ['install', '--frozen-lockfile'], dir) !== 0) process.exit(1)
}

// Caminho do ninja novo: SALINHA_NINJA_EXE ou o primeiro "ninja" do PATH.
function locateNinja() {
  if (process.env.SALINHA_NINJA_EXE) return process.env.SALINHA_NINJA_EXE
  const found = spawnSync('where', ['ninja'], { encoding: 'utf8' })
  return (found.stdout ?? '').split(/\r?\n/)[0].trim()
}

// O ninja do SDK (1.10) não cria pastas além de ~248 caracteres. Monta uma cópia do
// CMake do SDK com um ninja 1.12+ e aponta o AGP para ela (cmake.dir no local.properties).
function useLongPathCmake(workDir, android) {
  const ninja = locateNinja()
  const version = ninja ? spawnSync(ninja, ['--version'], { encoding: 'utf8' }).stdout ?? '' : ''
  if (!ninjaSupportsLongPaths(version)) {
    console.error('❌ Precisa do ninja 1.12 ou mais novo (o do SDK não aceita caminhos longos).')
    console.error('   Instale: winget install Ninja-build.Ninja (ou aponte SALINHA_NINJA_EXE).')
    process.exit(1)
  }
  const cmakeRoot = path.join(process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT, 'cmake')
  const sdkCmake = readdirSync(cmakeRoot).sort().pop()
  const dir = path.join(workDir, '.cmake')
  if (!existsSync(dir)) cpSync(path.join(cmakeRoot, sdkCmake), dir, { recursive: true })
  copyFileSync(ninja, path.join(dir, 'bin', 'ninja.exe'))
  appendFileSync(path.join(android, 'local.properties'), `${cmakeDirProperty(dir)}\n`)
}

function gradle(android, gradleArgs, signed) {
  // No cmd.exe o executável da pasta atual precisa do ".\".
  const gradlew = process.platform === 'win32' ? String.raw`.\gradlew.bat` : './gradlew'
  // Não use run(): ele imprime os argumentos, e eles levam as senhas do keystore.
  const signing = MODE === 'dev' ? 'debug' : signed ? 'assinado com o keystore' : 'chave de debug'
  console.log(`\n$ (${android}) ${gradlew} ${APK.task} (${signing})`)
  const result = spawnSync(gradlew, [APK.task, ...gradleArgs], {
    cwd: android,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  })
  return result.status ?? 1
}

// versionCode do APK (app.config.ts lê SALINHA_VERSION_CODE). Já definido no ambiente vale (teste manual).
function stampVersionCode() {
  if (!process.env.SALINHA_VERSION_CODE) {
    const count = spawnSync('git', ['rev-list', '--count', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout ?? ''
    process.env.SALINHA_VERSION_CODE = String(versionCodeFrom(count))
  }
  return Number(process.env.SALINHA_VERSION_CODE)
}

// android.json ao lado do APK de release: o app compara o versionCode com o dele (ADR 0084).
function writeUpdateManifest(versionCode) {
  const file = path.join(path.dirname(OUT), 'android.json')
  writeFileSync(file, `${JSON.stringify(updateManifest(versionCode, ANDROID_RELEASE_APK_URL))}\n`)
  console.log(`   ${path.relative(ROOT, file)}: versionCode ${versionCode}`)
}

// O APK que o Play Protect bloquearia nem chega a mobile/dist. O de debug é instalado por cabo: não passa por isso.
function refuseBlockedApk(apk) {
  const problem = MODE === 'release' ? playProtectProblem(apkManifest(apk)) : null
  if (!problem) return
  console.error(`❌ ${problem}`)
  process.exit(1)
}

function main() {
  const plan = buildPlan(process.env, MODE)
  plan.warnings.forEach((w) => console.warn(`⚠️ ${w}`))
  if (plan.problems.length) {
    console.error(plan.problems.map((p) => `❌ ${p}`).join('\n'))
    process.exit(1)
  }

  const versionCode = stampVersionCode()
  const short = buildDir(process.platform, mobile, process.env)
  const workDir = short ?? mobile
  if (short) syncToShortDir(short)

  if (run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], workDir) !== 0) process.exit(1)
  const android = path.join(workDir, 'android')
  if (short) useLongPathCmake(workDir, android)
  const status = gradle(android, plan.gradleArgs, plan.signed)
  if (status !== 0) process.exit(status)

  const apk = path.join(android, APK.built)
  if (!existsSync(apk)) {
    console.error(`❌ O Gradle terminou, mas o APK não está em ${apk}`)
    process.exit(1)
  }
  refuseBlockedApk(apk)
  mkdirSync(path.dirname(OUT), { recursive: true })
  copyFileSync(apk, OUT)
  console.log(`\n✅ APK pronto: ${OUT}`)
  if (MODE === 'release') writeUpdateManifest(versionCode)
  if (MODE === 'dev') {
    console.log('   Instale com: adb install -r mobile/dist/salinha-dev.apk')
    console.log('   Depois, em mobile/: EXPO_PUBLIC_SERVER_URL=http://localhost:8080 yarn start (e adb reverse tcp:8081 tcp:8081)')
  }
}

main()
