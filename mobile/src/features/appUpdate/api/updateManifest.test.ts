import { fetchUpdateManifest } from './updateManifest'

const APK = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'
const URL = 'https://exemplo.com/android.json'

function respond(init: { ok?: boolean; status?: number; body?: unknown; bodyError?: boolean }) {
  const response = {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: () => (init.bodyError ? Promise.reject(new SyntaxError('json')) : Promise.resolve(init.body))
  }
  global.fetch = jest.fn(() => Promise.resolve(response)) as unknown as typeof fetch
}

describe('fetchUpdateManifest', () => {
  it('lê o android.json sem cache', async () => {
    respond({ body: { versionCode: 12, apk: APK } })
    await expect(fetchUpdateManifest(URL)).resolves.toEqual({ versionCode: 12, apk: APK })
    expect(global.fetch).toHaveBeenCalledWith(URL, { cache: 'no-store' })
  })

  it('sem rede, status de erro ou corpo inválido: null, sem lançar', async () => {
    global.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed'))) as unknown as typeof fetch
    await expect(fetchUpdateManifest(URL)).resolves.toBeNull()
    respond({ ok: false, status: 404, body: { versionCode: 12, apk: APK } })
    await expect(fetchUpdateManifest(URL)).resolves.toBeNull()
    respond({ bodyError: true })
    await expect(fetchUpdateManifest(URL)).resolves.toBeNull()
    respond({ body: { versionCode: 'doze' } })
    await expect(fetchUpdateManifest(URL)).resolves.toBeNull()
  })
})
