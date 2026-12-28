import { CHECK_INTERVAL_MS, decideAction, parseManifest, shouldCheck } from './appUpdate'

const APK = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'
const remote = (versionCode: number) => ({ versionCode, apk: APK })

describe('parseManifest', () => {
  it('aceita versão inteira positiva e APK em https', () => {
    expect(parseManifest({ versionCode: 5, apk: APK })).toEqual({ versionCode: 5, apk: APK })
  })

  it('leva a versão mínima; sem ela (ou inválida), a atualização é opcional', () => {
    expect(parseManifest({ versionCode: 5, apk: APK, minVersionCode: 4 })).toEqual({ versionCode: 5, apk: APK, minVersionCode: 4 })
    expect(parseManifest({ versionCode: 5, apk: APK, minVersionCode: '4' })).toEqual({ versionCode: 5, apk: APK })
  })

  it('mínima maior que a publicada não vale: ninguém conseguiria sair do bloqueio', () => {
    expect(parseManifest({ versionCode: 5, apk: APK, minVersionCode: 6 })).toEqual({ versionCode: 5, apk: APK })
  })

  it('recusa o que não é um android.json válido', () => {
    expect(parseManifest('<html>')).toBeNull()
    expect(parseManifest(null)).toBeNull()
    expect(parseManifest({ versionCode: 1.5, apk: APK })).toBeNull()
    expect(parseManifest({ versionCode: 0, apk: APK })).toBeNull()
    expect(parseManifest({ versionCode: '5', apk: APK })).toBeNull()
    expect(parseManifest({ versionCode: 5, apk: 'http://x/salinha.apk' })).toBeNull()
    expect(parseManifest({ versionCode: 5 })).toBeNull()
  })
})

describe('decideAction', () => {
  const base = { installed: 10, remote: remote(11), coldStart: false, dismissedVersion: null }

  it('ao abrir o app com versão nova, baixa sozinho', () => {
    expect(decideAction({ ...base, coldStart: true })).toBe('download')
  })

  it('com o app aberto, oferece', () => {
    expect(decideAction(base)).toBe('offer')
  })

  it('"Agora não" vale para aquela versão', () => {
    expect(decideAction({ ...base, dismissedVersion: 11 })).toBe('none')
    expect(decideAction({ ...base, dismissedVersion: 10 })).toBe('offer')
  })

  it('abaixo da versão mínima, obriga: nem o "Agora não" vale', () => {
    const required = { ...remote(11), minVersionCode: 11 }
    expect(decideAction({ ...base, remote: required, dismissedVersion: 11 })).toBe('require')
    expect(decideAction({ ...base, remote: required, coldStart: true })).toBe('require')
    expect(decideAction({ ...base, remote: { ...remote(11), minVersionCode: 10 } })).toBe('offer')
  })

  it('sem versão nova ou sem dados, nada', () => {
    expect(decideAction({ ...base, remote: remote(10), coldStart: true })).toBe('none')
    expect(decideAction({ ...base, remote: remote(9), coldStart: true })).toBe('none')
    expect(decideAction({ ...base, remote: null, coldStart: true })).toBe('none')
    expect(decideAction({ ...base, installed: null, coldStart: true })).toBe('none')
  })
})

describe('shouldCheck', () => {
  const now = 10 * CHECK_INTERVAL_MS
  const min = 60_000

  it('ao abrir o app, sempre confere', () => {
    expect(shouldCheck(now - min, now, true)).toBe(true)
  })

  it('com o app aberto, no máximo 1 vez por hora', () => {
    expect(shouldCheck(null, now, false)).toBe(true)
    expect(shouldCheck(now - 59 * min, now, false)).toBe(false)
    expect(shouldCheck(now - 60 * min, now, false)).toBe(true)
  })
})
