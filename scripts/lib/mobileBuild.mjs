// Plano do build local do APK (scripts/mobile-build.mjs): valida o ambiente e
// monta os argumentos de assinatura do Gradle. Só funções puras.
import path from 'node:path'

const SIGNING = [
  ['SALINHA_KEYSTORE_PATH', 'store.file'],
  ['SALINHA_KEYSTORE_PASSWORD', 'store.password'],
  ['SALINHA_KEY_ALIAS', 'key.alias'],
  ['SALINHA_KEY_PASSWORD', 'key.password']
]

function signingPlan(env) {
  const present = SIGNING.filter(([name]) => env[name])
  if (present.length === 0) {
    return {
      args: [],
      problems: [],
      warnings: ['Sem keystore (SALINHA_KEYSTORE_*): o APK sai assinado com a chave de debug. Não distribua assim.']
    }
  }
  const missing = SIGNING.filter(([name]) => !env[name]).map(([name]) => name)
  if (missing.length) return { args: [], problems: [`Keystore incompleto, falta: ${missing.join(', ')}`], warnings: [] }
  return { args: SIGNING.map(([name, prop]) => `-Pandroid.injected.signing.${prop}=${env[name]}`), problems: [], warnings: [] }
}

// O APK de distribuição só leva as arquiteturas de celular. x86 e x86_64 são de emulador e cada uma custa
// dezenas de MB (o Skia, o WebRTC e o React Native vêm em todas). O padrão é só arm64-v8a (celulares de
// 64 bits, ~62 MB medidos); SALINHA_ABIS=arm64-v8a,armeabi-v7a soma os de 32 bits.
const ABI_NAMES = ['arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64']
const DEFAULT_ABIS = 'arm64-v8a'

function abiPlan(env) {
  const abis = (env.SALINHA_ABIS || DEFAULT_ABIS).split(',').map((a) => a.trim()).filter(Boolean)
  const invalid = abis.filter((a) => !ABI_NAMES.includes(a))
  if (abis.length === 0 || invalid.length) {
    const found = invalid.length ? invalid.join(', ') : 'lista vazia'
    return { args: [], problems: [`SALINHA_ABIS inválido (${found}). Use: ${ABI_NAMES.join(', ')}.`] }
  }
  return { args: [`-PreactNativeArchitectures=${abis.join(',')}`], problems: [] }
}

// buildPlan: { problems, warnings, gradleArgs, signed } a partir das variáveis de ambiente.
// As senhas só aparecem nos argumentos do Gradle, nunca nas mensagens.
// Modo 'dev' (build de desenvolvimento): o Metro entrega o JS e a URL do servidor, e o APK é de debug,
// então não precisa de EXPO_PUBLIC_SERVER_URL nem de keystore.
export function buildPlan(env, mode = 'release') {
  const problems = []
  if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) problems.push('Defina ANDROID_HOME (pasta do Android SDK).')
  if (mode === 'dev') return { problems, warnings: [], gradleArgs: [], signed: false }
  if (!env.EXPO_PUBLIC_SERVER_URL) {
    problems.push('Defina EXPO_PUBLIC_SERVER_URL (endereço do servidor): sem ele o APK aponta para o localhost.')
  }
  const signing = signingPlan(env)
  const abis = abiPlan(env)
  return {
    problems: [...problems, ...signing.problems, ...abis.problems],
    warnings: signing.warnings,
    gradleArgs: [...signing.args, ...abis.args],
    signed: signing.args.length > 0
  }
}

// O ninja do SDK (CMake 3.22) não passa de 260 caracteres de caminho, e o
// react-native-worklets embute o caminho do fonte no do objeto. No Windows, com
// o projeto em caminho longo, o build roda numa cópia em pasta curta.
const SHORT_PATH_LIMIT = 30
export const DEFAULT_BUILD_DIR = String.raw`C:\sb`

// buildDir: pasta curta para buildar, ou null para buildar no próprio lugar.
export function buildDir(platform, mobileDir, env) {
  if (platform !== 'win32' || mobileDir.length <= SHORT_PATH_LIMIT) return null
  return env.SALINHA_BUILD_DIR || DEFAULT_BUILD_DIR
}

// O ninja 1.12+ traz o manifesto de caminho longo; o do SDK (1.10) não passa de ~248.
export function ninjaSupportsLongPaths(versionOutput) {
  const match = /^(\d+)\.(\d+)/.exec(versionOutput.trim())
  if (!match) return false
  const [major, minor] = [Number(match[1]), Number(match[2])]
  return major > 1 || (major === 1 && minor >= 12)
}

// cmakeDirProperty: linha do android/local.properties que aponta o AGP para um CMake próprio.
const BACKSLASH = String.fromCharCode(92)
export const cmakeDirProperty = (dir) => `cmake.dir=${dir.replaceAll(BACKSLASH, '/')}`

// apkInfo: tarefa do Gradle, onde o APK sai (relativo a android/) e o nome da cópia em mobile/dist.
export function apkInfo(mode) {
  return mode === 'dev'
    ? { task: 'assembleDebug', built: 'app/build/outputs/apk/debug/app-debug.apk', out: 'dist/salinha-dev.apk' }
    : { task: 'assembleRelease', built: 'app/build/outputs/apk/release/app-release.apk', out: 'dist/salinha.apk' }
}

// Release `android` do GitHub: o site baixa o APK daqui e o app confere o android.json (ADR 0084).
export const ANDROID_RELEASE_APK_URL = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'

// versionCode do APK: a contagem de commits (`git rev-list --count HEAD`) sempre sobe. Sem número, 1.
export function versionCodeFrom(gitCountOutput) {
  const n = Number.parseInt(String(gitCountOutput).trim(), 10)
  return Number.isInteger(n) && n > 0 ? n : 1
}

// Conteúdo do android.json publicado ao lado do APK: o app compara o versionCode com o dele.
// minVersionCode: abaixo dela o app bloqueia até atualizar (ADR 0154); 0 = ninguém é obrigado.
export const updateManifest = (versionCode, apkUrl, minVersionCode = 0) => ({
  versionCode,
  apk: apkUrl,
  ...(minVersionCode > 0 ? { minVersionCode } : {})
})

// A mínima do android.json: --obrigatoria sobe para a versão publicada agora; sem ela, vale a do anterior
// (publicar uma versão opcional não pode desobrigar quem ainda não fez a obrigatória).
export function minVersionFor({ required, versionCode, previous }) {
  return required ? versionCode : Math.min(previous?.minVersionCode ?? 0, versionCode)
}

// Argumentos do robocopy que espelha o app na pasta curta. A pasta android gerada fica de fora pelo caminho (na
// origem e no destino, que o /MIR limparia): pelo nome, iriam junto os módulos nativos de modules/<nome>/android.
export function syncArgs(from, to) {
  const generated = [path.join(from, 'android'), path.join(to, 'android')]
  return [from, to, '/MIR', '/XD', 'node_modules', '.expo', '.cmake', 'dist', ...generated, '/NFL', '/NDL', '/NJH', '/NJS', '/NP']
}

// Digests SHA-256 de quem assinou o APK, na saída do `apksigner verify --print-certs` (um por assinante).
export function signerDigests(printCerts) {
  return [...printCerts.matchAll(/certificate SHA-256 digest: ([0-9a-f]{64})/gi)].map((m) => m[1].toLowerCase()).sort()
}

// O Android só instala por cima um APK com a mesma assinatura do que já está no aparelho.
export function sameSigner(oneCerts, otherCerts) {
  const [one, other] = [signerDigests(oneCerts), signerDigests(otherCerts)]
  return one.length > 0 && one.join() === other.join()
}
