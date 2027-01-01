import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blockedPermissions, playProtectProblem } from './playProtect.mjs'

// Trechos da saída real do `aapt2 dump xmltree --file AndroidManifest.xml` (build-tools 37).
const A = 'A: http://schemas.android.com/apk/res/android'
const value = (v) => `"${v}" (Raw: "${v}")`
const manifest = (...lines) => ['N: android=http://schemas.android.com/apk/res/android (line=2)', '  E: manifest (line=2)', '    A: package="com.salinha.app" (Raw: "com.salinha.app")', ...lines].join('\n')
const uses = (name, tag = 'uses-permission') => `      E: ${tag} (line=11)\n        ${A}:name(0x01010003)=${value(name)}`
const service = (permission) => `          E: service (line=467)\n            ${A}:name(0x01010003)=${value('com.lib.Servico')}\n            ${A}:permission(0x01010006)=${value(permission)}`

const CLEAN = manifest(
  uses('android.permission.INTERNET'),
  uses('android.permission.PACKAGE_USAGE_STATS'),
  uses('android.permission.ACCESS_NOTIFICATION_POLICY'),
  service('android.permission.BIND_JOB_SERVICE')
)

test('o acesso ao uso e os serviços comuns passam', () => {
  assert.deepEqual(blockedPermissions(CLEAN), [])
  assert.equal(playProtectProblem(CLEAN), null)
})

test('acha as quatro: pedidas pelo app ou exigidas por um serviço, de quem quer que seja', () => {
  const found = blockedPermissions(
    manifest(
      uses('android.permission.RECEIVE_SMS'),
      uses('android.permission.READ_SMS', 'uses-permission-sdk-23'),
      service('android.permission.BIND_NOTIFICATION_LISTENER_SERVICE'),
      service('android.permission.BIND_ACCESSIBILITY_SERVICE')
    )
  )
  assert.deepEqual(found, ['RECEIVE_SMS', 'READ_SMS', 'BIND_NOTIFICATION_LISTENER_SERVICE', 'BIND_ACCESSIBILITY_SERVICE'])
})

test('o nome conta mesmo depois de outro atributo, sem invadir o elemento seguinte', () => {
  const late = `      E: uses-permission (line=9)\n        ${A}:maxSdkVersion(0x01010271)=32\n        ${A}:name(0x01010003)=${value('android.permission.READ_SMS')}`
  assert.deepEqual(blockedPermissions(manifest(late)), ['READ_SMS'])
  const next = `      E: uses-permission (line=9)\n        ${A}:maxSdkVersion(0x01010271)=32\n      E: meta-data (line=10)\n        ${A}:name(0x01010003)=${value('android.permission.READ_SMS')}`
  assert.deepEqual(blockedPermissions(manifest(next)), [])
})

test('nome parecido ou citado fora de permissão não conta', () => {
  const near = manifest(uses('com.outro.permission.READ_SMS'), uses('android.permission.READ_SMS_X'), `        ${A}:label(0x01010001)=${value('android.permission.READ_SMS')}`)
  assert.deepEqual(blockedPermissions(near), [])
})

test('a mensagem diz qual é, o que acontece com quem baixa e onde procurar', () => {
  const problem = playProtectProblem(manifest(service('android.permission.BIND_NOTIFICATION_LISTENER_SERVICE')))
  assert.match(problem, /BIND_NOTIFICATION_LISTENER_SERVICE/)
  assert.match(problem, /Play Protect/)
  assert.match(problem, /manifest-merger-release-report\.txt/)
})

test('saída que não é um manifest: recusa, em vez de dar por limpo', () => {
  for (const text of ['', 'error: failed to open APK']) assert.match(playProtectProblem(text), /Não deu para ler/)
})
