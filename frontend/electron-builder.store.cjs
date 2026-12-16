// Pacote da Microsoft Store (AppX/MSIX), docs/adr/0106-pacote-da-microsoft-store.md
// e docs/MICROSOFT_STORE.md. Estende o electron-builder.yml (o instalador NSIS
// não muda) e só monta no Windows:
//
//   yarn electron-builder --config electron-builder.store.cjs --win appx --x64 --publish never
//
// A identidade vem do Partner Center (Gerenciamento do produto → Identidade do
// produto) pelas variáveis abaixo; sem elas sai um pacote de teste, que serve
// para conferir o conteúdo mas não é aceito pela loja.
//   SALINHA_STORE_IDENTITY_NAME   Package/Identity/Name
//   SALINHA_STORE_PUBLISHER       Package/Identity/Publisher (CN=...)
//   SALINHA_STORE_PUBLISHER_NAME  Package/Properties/PublisherDisplayName

// eslint-disable-next-line @typescript-eslint/no-require-imports -- config CommonJS do electron-builder
const { storeIdentity } = require('./build/storeIdentity.cjs')

module.exports = {
  extends: 'electron-builder.yml',
  // Quem atualiza é a loja: nada de app-update.yml nem do endereço do servidor.
  publish: null,
  appx: {
    ...storeIdentity(process.env),
    applicationId: 'Salinha',
    displayName: 'Salinha',
    // Mesma cor dos tiles gerados por scripts/appx-assets.sh (build/appx/).
    backgroundColor: '#3a18a6',
    languages: ['pt-BR'],
    // runFullTrust (app desktop) o electron-builder sempre põe.
    capabilities: ['internetClient', 'microphone', 'webcam'],
    // Modelo do manifesto com o namespace uap10 (parâmetro --hidden da tarefa
    // de inicialização) e a tarefa em si, desligada até a pessoa ligar.
    customManifestPath: 'appx-manifest.xml',
    customExtensionsPath: 'build/appx-extensions.xml',
    addAutoLaunchExtension: false,
    // uap10:Parameters exige o Windows 10 2004.
    minVersion: '10.0.19041.0',
    maxVersionTested: '10.0.26100.0',
    artifactName: 'Salinha-${version}-store.${ext}'
  }
}
