# 0106. Publicar o app desktop na Microsoft Store como pacote AppX, com a loja cuidando da atualização

- Status: proposto
- Data: 2026-12-16
- Complementa: [0028](0028-atualizacoes-pelo-github-releases.md), [0044](0044-janelinha-de-abertura-que-atualiza.md), [0066](0066-atualizacao-obrigatoria-e-novidades.md)
- Guia de envio: [docs/MICROSOFT_STORE.md](../MICROSOFT_STORE.md)

## Contexto

O dono quer a Salinha na Microsoft Store. A conta de desenvolvedor ainda não existe, então a
identidade do pacote (nome reservado, `Publisher` e nome do publicador) só chega depois. O
instalador NSIS (`scripts/build-win.sh`, Docker com wine), o atualizador próprio com assinatura
Ed25519 (ADR 0028), a janelinha de abertura (ADR 0044) e o modal de versão obrigatória (ADR 0066)
não podem mudar para quem já usa o `-setup.exe`.

Forças:

- A loja assina de graça pacotes MSIX/AppX; `.exe`/`.msi` por URL (política 10.2.9) exigem
  certificado de assinatura de código próprio (pago) e instalador silencioso.
- Dentro de um pacote o app roda de `C:\Program Files\WindowsApps\…` (só leitura), com
  identidade de pacote: o `app.setLoginItemSettings` (chave `Run` do registro), o
  `setAsDefaultProtocolClient` e o atalho com AUMID/CLSID do Menu Iniciar não valem mais; o
  manifesto declara essas coisas.
- O alvo `appx` do electron-builder 26 só monta no Windows (`makeappx.exe` do Windows SDK).
- Sem dependência nova (AGENTS.md, regra 7).

## Opções consideradas

1. **Pacote AppX pelo alvo `appx` do electron-builder, num job `windows-latest` (escolhida).** Já
   está no `app-builder-lib` instalado; aceita manifesto e extensões próprios
   (`customManifestPath`, `customExtensionsPath`). A loja assina e distribui; a atualização é dela.
2. **`.exe`/`.msi` por URL versionada (política 10.2.9).** Reaproveitaria o NSIS e o updater
   próprio, mas exige certificado de assinatura de uma CA da Microsoft Trusted Root (custo anual),
   instalação silenciosa e uma URL nova a cada versão no Partner Center. Descartada pelo custo e
   pelo trabalho por versão.
3. **Converter o `-setup.exe` com o MSIX Packaging Tool / `electron-windows-store`.** Ferramenta
   manual (ou dependência nova) em cima do instalador, com a mesma identidade a configurar; nada
   que o alvo `appx` já não faça.
4. **Atualização dentro do pacote pelo `StoreContext` (Windows.Services.Store).** Daria "baixar e
   instalar" sem sair do app, mas só por WinRT, que o Electron não expõe: exigiria módulo nativo
   novo. Descartada; o app abre a página dele na loja.

## Decisão

Opção 1, com a loja cuidando da atualização:

- `frontend/electron-builder.store.cjs` estende o `electron-builder.yml` (que não muda) e só
  acrescenta o `appx`. Identidade pelas variáveis `SALINHA_STORE_IDENTITY_NAME`,
  `SALINHA_STORE_PUBLISHER` e `SALINHA_STORE_PUBLISHER_NAME` (`build/storeIdentity.cjs`), com uma
  identidade de teste como padrão. `publish: null`: nada de `app-update.yml` no pacote.
- Manifesto (`build/appx-manifest.xml`, o modelo do electron-builder com o namespace `uap10`):
  `runFullTrust` (app desktop), `internetClient`, `microphone` e `webcam`; protocolo `salinha://`
  pelo `protocols` que já existe; tarefa de inicialização `SalinhaStartup` com
  `uap10:Parameters="--hidden"` e `Enabled="false"` (`build/appx-extensions.xml`). Windows 10 2004
  (10.0.19041) como mínimo, por causa do `uap10`. Ícones e tiles em `build/appx/`, gerados do
  `build/icon.png` por `scripts/appx-assets.sh` (ImageMagick na máquina de quem gera; os PNGs ficam
  no repo).
- No main, `process.windowsStore` (`app/windowsStore.ts`) decide: o electron-updater não é ligado
  e o "Atualizar" abre `ms-windows-store://pdp/?ProductId=<id>` (ID embutido no build por
  `SALINHA_STORE_PRODUCT_ID`; sem ele, `ms-windows-store://downloadsandupdates`); o "Iniciar com
  o Windows" some das configurações do app (é a tarefa do manifesto, ligada pela pessoa em
  Configurações → Aplicativos → Inicialização; aberto por ela, começa na bandeja como hoje); o
  `salinha://` não é registrado pelo app; o AUMID e o atalho/CLSID dos toasts ficam os do pacote.
- No renderer, o build da loja (`VITE_SALINHA_STORE=1`) troca o corpo do modal de versão
  obrigatória: em vez de baixar, "Abrir a Microsoft Store". Sem mudança no preload: o botão usa o
  `updates.install()` de sempre, que no pacote abre a loja.
- Helper `concord-audio.exe` compilado no próprio runner (alvo msvc, CRT estático para não
  depender do VC++ Redistributable) e empacotado como no NSIS (`resources/`). `uiohook-napi` sai
  no `app.asar.unpacked`, como hoje. Os dados continuam em `%APPDATA%\Concord`: no Windows 10
  1903+ arquivo novo vai para a pasta privada do pacote e arquivo que já existia (de uma instalação
  NSIS) é aberto no lugar de sempre; nada é gravado na pasta de instalação (só leitura).
- `.github/workflows/microsoft-store.yml`: manual (e no push da `feat/microsoft-store` enquanto
  testamos), sem segredos. Gera o `.appx` sem assinatura (o que vai para a loja), confere manifesto
  e conteúdo, instala uma cópia assinada com um certificado descartável, abre o app e roda o
  Windows App Certification Kit; publica tudo como artefato do run.

## Consequências

- Duas formas de instalar no Windows. Com as duas na mesma máquina, o app da loja enxerga o
  `%APPDATA%\Concord` que o NSIS criou (login e configurações seguem), mas o que ele cria fica só
  no pacote e some ao desinstalar. Não testado: as duas abertas ao mesmo tempo (a trava de
  instância única mora nessa pasta). Recomendação: uma só por máquina.
- A versão da loja chega depois da certificação (horas a dias). Versão marcada como obrigatória
  (ADR 0066) bloqueia o app da loja até a versão nova passar na certificação; o modal manda para a
  loja e a pessoa espera.
- Cada envio precisa subir a versão (a loja recusa versão igual ou menor); o workflow usa a
  publicada no servidor ou a do input `versao`.
- O "Iniciar com o Windows" do app da loja nasce desligado e é ligado pelo Windows, não pelo app.
- Mais difícil: mexeu no manifesto ou nos ícones, rode o workflow e confira o pacote; o alvo
  `appx` não monta no Linux.
- A fazer: subir os ícones com escala (`.scale-200`, `targetsize`) se a loja pedir; testar numa
  máquina real o que o runner não testa (microfone, câmera, overlay, atalhos globais, toasts,
  convite `salinha://` com o app fechado e aberto, tarefa de inicialização).

## Fontes

- [Microsoft Store Policies 7.20](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies)
- [electron-builder: AppX](https://www.electron.build/appx) e `app-builder-lib/out/targets/AppxTarget.js` (26.15.3)
- [Electron: `process.windowsStore`](https://www.electronjs.org/docs/latest/api/process#processwindowsstore-readonly)
- [desktop:Extension (`windows.startupTask`, `uap10:Parameters`)](https://learn.microsoft.com/en-us/uwp/schemas/appxpackage/uapmanifestschema/element-desktop-extension)
- [URIs `ms-windows-store:`](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-store-app)
