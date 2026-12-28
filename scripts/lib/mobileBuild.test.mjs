import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ANDROID_RELEASE_APK_URL, apkInfo, buildDir, buildPlan, cmakeDirProperty, minVersionFor, ninjaSupportsLongPaths, sameSigner, syncArgs, updateManifest, versionCodeFrom } from './mobileBuild.mjs'

const SIGNING = {
  SALINHA_KEYSTORE_PATH: 'C:/chaves/salinha.jks',
  SALINHA_KEYSTORE_PASSWORD: 'senha-loja',
  SALINHA_KEY_ALIAS: 'salinha',
  SALINHA_KEY_PASSWORD: 'senha-chave'
}

const OK = { ANDROID_HOME: 'C:/Android/Sdk', EXPO_PUBLIC_SERVER_URL: 'https://salinha.exemplo.com' }

test('sem ANDROID_HOME nem ANDROID_SDK_ROOT: aponta o que falta', () => {
  const plan = buildPlan({ EXPO_PUBLIC_SERVER_URL: 'https://x.co' })
  assert.match(plan.problems.join('\n'), /ANDROID_HOME/)
})

test('sem EXPO_PUBLIC_SERVER_URL: o APK apontaria para o localhost', () => {
  const plan = buildPlan({ ANDROID_HOME: 'C:/Android/Sdk' })
  assert.match(plan.problems.join('\n'), /EXPO_PUBLIC_SERVER_URL/)
})

test('ANDROID_SDK_ROOT também vale', () => {
  const plan = buildPlan({ ANDROID_SDK_ROOT: 'C:/Android/Sdk', EXPO_PUBLIC_SERVER_URL: 'https://x.co' })
  assert.deepEqual(plan.problems, [])
})

const ABIS = '-PreactNativeArchitectures=arm64-v8a'

test('com o keystore completo: argumentos de assinatura do Gradle (e as arquiteturas)', () => {
  const plan = buildPlan({ ...OK, ...SIGNING })
  assert.deepEqual(plan.problems, [])
  assert.deepEqual(plan.warnings, [])
  assert.equal(plan.signed, true)
  assert.deepEqual(plan.gradleArgs, [
    '-Pandroid.injected.signing.store.file=C:/chaves/salinha.jks',
    '-Pandroid.injected.signing.store.password=senha-loja',
    '-Pandroid.injected.signing.key.alias=salinha',
    '-Pandroid.injected.signing.key.password=senha-chave',
    ABIS
  ])
})

test('sem keystore: avisa que o APK sai com a chave de debug', () => {
  const plan = buildPlan(OK)
  assert.deepEqual(plan.problems, [])
  assert.equal(plan.signed, false)
  assert.deepEqual(plan.gradleArgs, [ABIS])
  assert.match(plan.warnings.join('\n'), /chave de debug/)
})

// O APK de distribuição só leva as arquiteturas de celular: x86 e x86_64 são de emulador e cada uma
// custa dezenas de MB (o Skia, o WebRTC e o React Native vêm em todas).
test('release: por padrão só arm64-v8a (celulares de 64 bits)', () => {
  assert.ok(buildPlan(OK).gradleArgs.includes(ABIS))
})

test('SALINHA_ABIS troca as arquiteturas do release (ex.: somar o armeabi-v7a)', () => {
  const plan = buildPlan({ ...OK, SALINHA_ABIS: 'arm64-v8a,armeabi-v7a' })
  assert.deepEqual(plan.problems, [])
  assert.ok(plan.gradleArgs.includes('-PreactNativeArchitectures=arm64-v8a,armeabi-v7a'))
})

test('SALINHA_ABIS com nome inválido é erro (o Gradle ignoraria calado)', () => {
  const plan = buildPlan({ ...OK, SALINHA_ABIS: 'arm64,x86_64' })
  assert.match(plan.problems.join('\n'), /arm64/)
  assert.match(plan.problems.join('\n'), /SALINHA_ABIS/)
})

test('dev continua com todas as arquiteturas (o emulador é x86_64)', () => {
  const plan = buildPlan({ ANDROID_HOME: 'C:/Android/Sdk', SALINHA_ABIS: 'arm64-v8a,armeabi-v7a' }, 'dev')
  assert.deepEqual(plan.gradleArgs, [])
})

test('keystore pela metade é erro (não assina calado com a chave errada)', () => {
  const plan = buildPlan({ ...OK, SALINHA_KEYSTORE_PATH: 'C:/chaves/salinha.jks' })
  assert.match(plan.problems.join('\n'), /SALINHA_KEYSTORE_PASSWORD/)
  assert.match(plan.problems.join('\n'), /SALINHA_KEY_ALIAS/)
})

test('nunca imprime as senhas nos avisos nem nos problemas', () => {
  const plan = buildPlan({ ...OK, ...SIGNING })
  const text = [...plan.problems, ...plan.warnings].join('\n')
  assert.ok(!text.includes('senha-loja') && !text.includes('senha-chave'))
})

test('buildDir: Windows com caminho longo builda numa pasta curta (limite de 260 do ninja)', () => {
  const long = String.raw`C:\Users\hugoe\Documents\concord-app-mobile\mobile`
  assert.equal(buildDir('win32', long, {}), String.raw`C:\sb`)
  assert.equal(buildDir('win32', long, { SALINHA_BUILD_DIR: String.raw`D:\x` }), String.raw`D:\x`)
})

test('buildDir: caminho já curto, ou fora do Windows, builda no próprio lugar', () => {
  assert.equal(buildDir('win32', String.raw`C:\dev\mobile`, {}), null)
  assert.equal(buildDir('linux', '/home/ana/concord-app-mobile/mobile', {}), null)
})

test('syncArgs: a cópia leva os módulos nativos do app (modules/<nome>/android) e só pula a pasta gerada', () => {
  const args = syncArgs('C:/repo/mobile', 'D:/sb')
  assert.deepEqual(args.slice(0, 3), ['C:/repo/mobile', 'D:/sb', '/MIR'])
  assert.ok(!args.includes('android'), 'pelo nome, o robocopy pularia também modules/<nome>/android')
  // Na origem não copia; no destino não apaga (o /MIR apagaria o que não existe na origem).
  assert.ok(args.some((a) => /repo[\\/]mobile[\\/]android$/.test(a)))
  assert.ok(args.some((a) => /sb[\\/]android$/.test(a)))
})

test('ninjaSupportsLongPaths: só do 1.12 em diante (manifesto de caminho longo)', () => {
  assert.equal(ninjaSupportsLongPaths('1.13.2\n'), true)
  assert.equal(ninjaSupportsLongPaths('1.12.0'), true)
  assert.equal(ninjaSupportsLongPaths('1.10.2'), false)
  assert.equal(ninjaSupportsLongPaths('2.0.0'), true)
  assert.equal(ninjaSupportsLongPaths('lixo'), false)
  assert.equal(ninjaSupportsLongPaths(''), false)
})

test('cmakeDirProperty: linha do local.properties com barras normais', () => {
  assert.equal(cmakeDirProperty(String.raw`C:\sb\.cmake`), 'cmake.dir=C:/sb/.cmake')
})

test('modo dev: não exige a URL do servidor nem keystore (o Metro entrega o JS)', () => {
  const plan = buildPlan({ ANDROID_HOME: 'C:/Android/Sdk' }, 'dev')
  assert.deepEqual(plan.problems, [])
  assert.deepEqual(plan.warnings, [])
  assert.deepEqual(plan.gradleArgs, [])
})

test('modo dev ignora um keystore pela metade (não é usado)', () => {
  const plan = buildPlan({ ANDROID_HOME: 'C:/Android/Sdk', SALINHA_KEYSTORE_PATH: 'x' }, 'dev')
  assert.deepEqual(plan.problems, [])
})

test('modo dev ainda exige o Android SDK', () => {
  assert.match(buildPlan({}, 'dev').problems.join('\n'), /ANDROID_HOME/)
})

test('modo release continua sendo o padrão', () => {
  assert.match(buildPlan({ ANDROID_HOME: 'C:/Android/Sdk' }).problems.join('\n'), /EXPO_PUBLIC_SERVER_URL/)
})

test('apkInfo: tarefa do Gradle, caminho do APK gerado e nome da cópia', () => {
  assert.deepEqual(apkInfo('release'), {
    task: 'assembleRelease',
    built: 'app/build/outputs/apk/release/app-release.apk',
    out: 'dist/salinha.apk'
  })
  assert.deepEqual(apkInfo('dev'), {
    task: 'assembleDebug',
    built: 'app/build/outputs/apk/debug/app-debug.apk',
    out: 'dist/salinha-dev.apk'
  })
})

test('versionCode vem da contagem de commits; sem número válido, 1', () => {
  assert.equal(versionCodeFrom('1234\n'), 1234)
  assert.equal(versionCodeFrom(''), 1)
  assert.equal(versionCodeFrom('abc'), 1)
  assert.equal(versionCodeFrom('0'), 1)
})

test('android.json leva a versão e o endereço do APK', () => {
  assert.deepEqual(updateManifest(7, ANDROID_RELEASE_APK_URL), { versionCode: 7, apk: ANDROID_RELEASE_APK_URL })
  assert.deepEqual(updateManifest(7, 'https://x/a.apk', 5), { versionCode: 7, apk: 'https://x/a.apk', minVersionCode: 5 })
  assert.equal(ANDROID_RELEASE_APK_URL, 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk')
})

test('versão mínima: --obrigatoria sobe para a publicada; sem ela, continua a que já valia', () => {
  assert.equal(minVersionFor({ required: true, versionCode: 9, previous: { minVersionCode: 5 } }), 9)
  assert.equal(minVersionFor({ required: false, versionCode: 9, previous: { minVersionCode: 5 } }), 5)
  assert.equal(minVersionFor({ required: false, versionCode: 9, previous: null }), 0)
  assert.equal(minVersionFor({ required: false, versionCode: 9, previous: { minVersionCode: 12 } }), 9)
})

test('mesma assinatura: o APK novo instala por cima do que está no aparelho', () => {
  const certs = (digest) => `V2 Signer: certificate DN: CN=x\nV2 Signer: certificate SHA-256 digest: ${digest}\nV2 Signer: certificate SHA-1 digest: 00\n`
  assert.equal(sameSigner(certs('a'.repeat(64)), certs('A'.repeat(64))), true)
  assert.equal(sameSigner(certs('a'.repeat(64)), certs('b'.repeat(64))), false)
  assert.equal(sameSigner('', ''), false) // sem assinatura para ler, não dá para garantir
})
