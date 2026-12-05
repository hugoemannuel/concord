# Atualização do app Android (etapa 1: APK novo)

- Data: 2026-12-04
- Etapa 2 (depois, outro PR): atualização silenciosa do JavaScript (expo-updates com servidor próprio).

## Por quê

O APK é baixado do site (release `android` no GitHub) e não existe nenhum aviso de versão nova:
quem instalou fica para sempre na versão que baixou. O dono quer que as correções cheguem a todos
sem precisar avisar ninguém.

## O que o dono pediu

- **App fechado:** ao abrir, atualiza sozinho.
- **App aberto:** avisa que tem versão nova e a pessoa escolhe se quer atualizar ou não.

Limite do Android: um app instalado fora da Play Store não consegue se instalar em silêncio. O
"sozinho" desta etapa é: baixar o APK sem perguntar e abrir a tela do Android já pronta, com um
toque em "Atualizar". Na primeira vez, o Android pede para liberar "instalar apps desconhecidos"
para a Salinha. O silencioso de verdade vem na etapa 2 (só para o JS).

## Objetivos

1. Cada APK carrega um número de versão que sobe a cada build (`android.versionCode`).
2. A release `android` publica, junto do `salinha.apk`, um `android.json` com o número da versão.
3. Ao abrir o app (partida a frio), se o número publicado é maior que o meu: baixa o APK em
   segundo plano, com uma barrinha de progresso discreta, e abre o instalador do Android no fim.
4. Com o app aberto (volta do segundo plano), se aparecer versão nova: aviso com
   **Atualizar** e **Agora não**. "Agora não" vale até a próxima abertura do app.
5. Um comando publica o APK novo: build + `gh release upload android salinha.apk android.json --clobber`.

## Fora do escopo

- Atualização silenciosa do JS (etapa 2).
- Bloquear o app numa versão mínima (obrigatória): dá para somar depois um campo no `android.json`.
- Notas de "o que mudou" na tela de atualização.
- iPhone.

## Anti-objetivos

- Baixar o APK de novo a cada abertura enquanto a pessoa não instala (guardar o arquivo baixado
  daquela versão e reaproveitar).
- Abrir o instalador por cima de uma chamada em andamento (esperar a chamada acabar).
- Travar a abertura do app por causa da conferência: sem rede ou com erro, o app abre normal e
  não mostra nada.

## Abordagens

1. **Só abrir o link no navegador.** Nada novo no projeto, mas a pessoa baixa, abre e instala
   na mão, e não dá para fazer o "sozinho".
2. **Baixar no app e abrir o instalador do sistema (escolhida).** `expo-file-system` baixa o APK
   para o cache; `expo-intent-launcher` abre o instalador (`ACTION_VIEW` com URI `content://`
   e permissão de leitura). Permissão `REQUEST_INSTALL_PACKAGES` no manifesto. São as duas
   bibliotecas oficiais do Expo (`npx expo install`), sem config plugin. Padrão mais comum para
   autoatualização fora da loja no Expo.
3. **Módulo nativo próprio com `PackageInstaller`.** Informa o resultado da instalação, mas é
   Kotlin nosso para manter; o ganho não paga o custo agora.

Escolhida: 2, recomendação aceita pelo dono. Dependências novas exigem ADR (0084).

## Como fica

- **Versão:** `mobile-build.mjs` define `android.versionCode` (via variável lida no
  `app.config.ts`) com um número que sempre sobe (`git rev-list --count HEAD` na hora do build)
  e grava `mobile/dist/android.json` (`{ "versionCode": N }`) ao lado do APK. O app lê a própria
  versão em `Constants.expoConfig.android.versionCode` (expo-constants, já instalado). Os APKs
  publicados até hoje têm `versionCode` 1, então qualquer novo é maior.
- **Conferência:** `GET https://github.com/hugoemannuel/concord/releases/download/android/android.json`
  (sem servidor nosso; é URL fixa como a do APK do site). O APK vem da URL que o próprio
  `android.json` informa (`apk`), para o teste manual poder apontar para outra release; a URL do
  manifesto pode ser trocada no build (`EXPO_PUBLIC_APP_UPDATE_URL`) só para teste. Comparação
  pura em `lib/`.
- **Pasta:** `mobile/src/features/appUpdate/` (`lib/` comparação e estado, `api/` busca do
  manifesto, `hooks/` partida a frio e volta do segundo plano, `store/` estado do download,
  `components/` barrinha e aviso). Montado no `app/(app)/_layout.tsx`, como o `LevelSceneOverlay`.
- **Publicação:** `scripts/publish-android.mjs` (build de release + upload dos dois arquivos).

## Textos (precisam de aprovação)

- Barrinha: "Baixando a versão nova do app…"
- Aviso: "Tem versão nova da Salinha" / "Atualize para receber as correções mais recentes." /
  **Atualizar** / **Agora não**
- Erro no download: "Não deu para baixar a atualização. Tentamos de novo na próxima vez."

## Decidido por mim (o dono pode mudar)

- Baixa automaticamente também em dados móveis (~65 MB). Alternativa: só no Wi-Fi.
- Conferência só na partida a frio e ao voltar do segundo plano (no máximo 1 vez por hora),
  sem ficar consultando com o app parado na tela.

## Testes

- Unidade: comparação de versões, decisão "partida a frio baixa / app aberto avisa", "Agora não"
  vale até reabrir, falha de rede não mostra nada.
- Manual no emulador: instalar um APK com `versionCode` menor, publicar um maior numa release de
  teste (não a `android`) e conferir os dois fluxos até a tela do Android.
