# 0084. Atualização do app Android: o app baixa o APK e abre o instalador do sistema

- Status: proposto
- Data: 2026-12-04
- Spec: [2026-12-04-atualizacao-do-app-android-design.md](../superpowers/specs/2026-12-04-atualizacao-do-app-android-design.md)

## Contexto

O APK é distribuído fora da Play Store (release `android` do GitHub, link na landing). Não havia aviso de
versão nova: quem instalou ficava na versão que baixou. O dono quer que, com o app fechado, ele se atualize
ao abrir e, com o app aberto, avise e deixe a pessoa escolher. Um app comum, fora da loja, não consegue
se instalar em silêncio: qualquer caminho termina na tela de confirmação do Android. O app também não tinha
número de versão próprio (`version: '0.1.0'` fixo e `versionCode` 1 em todos os APKs).

## Opções consideradas

1. **Abrir o link do APK no navegador.** Nada novo no app, mas a pessoa baixa, abre e instala na mão; não
   dá para o "atualiza ao abrir". Descartada.
2. **Baixar no app (`expo-file-system`) e abrir o instalador do sistema (`expo-intent-launcher`, `ACTION_VIEW`
   com URI `content://`).** Bibliotecas oficiais do Expo SDK 58, sem config plugin; padrão mais comum para
   autoatualização fora da loja no Expo. Escolhida.
3. **Módulo nativo próprio com `PackageInstaller`.** Informa o resultado da instalação, mas é Kotlin nosso
   para manter; o ganho não paga o custo agora.

## Decisão

- Dependências novas: `expo-file-system` e `expo-intent-launcher` (versões do SDK, `npx expo install`).
- Permissão nova: `android.permission.REQUEST_INSTALL_PACKAGES`.
- `scripts/mobile-build.mjs` carimba `android.versionCode` com `git rev-list --count HEAD` e grava
  `mobile/dist/android.json` (`{ versionCode, apk }`); `scripts/publish-android.mjs` sobe os dois na release
  `android`. O app confere esse arquivo ao abrir e ao voltar do segundo plano (no máximo 1 vez por hora).
- Abrir o app com versão nova baixa o APK sozinho e abre o instalador (depois de uma chamada em andamento);
  com o app aberto, aviso com "Atualizar / Agora não".

## Consequências

- Módulos nativos novos: o APK de quem já instalou precisa ser trocado uma vez na mão (pelo site) para ter a
  atualização; daí em diante ela é feita pelo app.
- Na primeira atualização o Android pede para liberar "instalar apps desconhecidos" para a Salinha.
- Nenhuma atualização é silenciosa nesta etapa: a atualização silenciosa do JavaScript (expo-updates com
  servidor próprio) fica para outro ADR.
- O APK segue assinado com a mesma chave dos anteriores; trocar a chave exige reinstalar.

## Fontes

- [expo-intent-launcher](https://www.npmjs.com/package/expo-intent-launcher)
- [CommonsWare: Installing Apps Using PackageInstaller](https://commonsware.com/Q/pages/chap-pkg-001)
- [CodeQL: instalação de APK com FileProvider](https://codeql.github.com/codeql-query-help/java/java-android-arbitrary-apk-installation/)
- [Android: PackageInstaller](https://developer.android.com/reference/android/content/pm/PackageInstaller.html)
