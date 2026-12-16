import { describe, expect, it } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('./electron-builder.store.cjs') as {
  extends: string
  appx: Record<string, unknown>
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const store = require('./build/storeIdentity.cjs') as {
  storeIdentity(env: Record<string, string | undefined>): {
    identityName: string
    publisher: string
    publisherDisplayName: string
  }
  TEST_IDENTITY: { identityName: string; publisher: string; publisherDisplayName: string }
}

describe('electron-builder.store.cjs (pacote da Microsoft Store)', () => {
  it('estende a configuração do instalador, sem mudar o NSIS', () => {
    expect(config.extends).toBe('electron-builder.yml')
    expect(Object.keys(config)).not.toContain('nsis')
  })

  it('sem variáveis: identidade de teste (a conta da loja ainda não existe)', () => {
    expect(store.storeIdentity({})).toEqual(store.TEST_IDENTITY)
    expect(store.storeIdentity({ SALINHA_STORE_IDENTITY_NAME: '  ' })).toEqual(store.TEST_IDENTITY)
  })

  it('identidade da loja vem das variáveis do Partner Center', () => {
    expect(
      store.storeIdentity({
        SALINHA_STORE_IDENTITY_NAME: '12345Fulano.Salinha',
        SALINHA_STORE_PUBLISHER: 'CN=0A1B2C3D-0000-1111-2222-333344445555',
        SALINHA_STORE_PUBLISHER_NAME: 'Fulano'
      })
    ).toEqual({
      identityName: '12345Fulano.Salinha',
      publisher: 'CN=0A1B2C3D-0000-1111-2222-333344445555',
      publisherDisplayName: 'Fulano'
    })
  })

  it('recusa identidade que o makeappx/loja não aceitariam', () => {
    expect(() => store.storeIdentity({ SALINHA_STORE_IDENTITY_NAME: 'com espaço' })).toThrow(
      /SALINHA_STORE_IDENTITY_NAME/
    )
    expect(() => store.storeIdentity({ SALINHA_STORE_PUBLISHER: 'Fulano' })).toThrow(
      /SALINHA_STORE_PUBLISHER/
    )
  })

  it('declara só as capacidades que o app usa e a pasta dos ícones/tiles', () => {
    expect(config.appx.capabilities).toEqual(['internetClient', 'microphone', 'webcam'])
    expect(config.appx.customManifestPath).toBe('appx-manifest.xml')
    expect(config.appx.customExtensionsPath).toBe('build/appx-extensions.xml')
    expect(config.appx.applicationId).toBe('Salinha')
    expect(config.appx.languages).toEqual(['pt-BR'])
  })
})
