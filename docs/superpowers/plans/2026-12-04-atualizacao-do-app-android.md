# Atualização do app Android (etapa 1) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o app Android descobre que tem APK novo na release `android`, baixa sozinho ao abrir e abre o instalador do sistema; com o app aberto, oferece "Atualizar / Agora não".

**Architecture:** cada build carimba `android.versionCode` e grava `dist/android.json`; o app busca esse manifesto na release `android`, compara com a própria versão (`expo-constants`), baixa com `expo-file-system` (API `File`) e abre o instalador com `expo-intent-launcher`. Tudo em `mobile/src/features/appUpdate/`, montado no `app/(app)/_layout.tsx`.

**Tech Stack:** Expo SDK 58, React Native, Zustand, Jest (jest-expo), node:test nos scripts.

**Spec:** `docs/superpowers/specs/2026-12-04-atualizacao-do-app-android-design.md`

## Global Constraints

- Dependências novas só `expo-file-system` e `expo-intent-launcher`, via `npx expo install`, com ADR `docs/adr/0084-atualizacao-do-app-android.md`.
- Permissão nova: `android.permission.REQUEST_INSTALL_PACKAGES`.
- Manifesto: `https://github.com/hugoemannuel/concord/releases/download/android/android.json`, formato `{ "versionCode": number, "apk": string }`; URL trocável no build por `EXPO_PUBLIC_APP_UPDATE_URL`.
- `versionCode` = `git rev-list --count HEAD` no build; sem ele, `1`.
- Textos exatos: "Baixando a versão nova do app…"; "Tem versão nova da Salinha"; "Atualize para receber as correções mais recentes."; "Atualizar"; "Agora não"; "Não deu para baixar a atualização. Tentamos de novo na próxima vez."
- Conferência na partida a frio e ao voltar do segundo plano, no máximo 1 vez por hora (a partida a frio sempre confere).
- CRAP ≤ 15 em toda função; ícones/botões de `src/shared/ui`; tokens de `src/shared/theme/tokens`.

## Review Focus

- Download interrompido no meio (rede cai): não pode sobrar arquivo parcial tratado como pronto → baixa em `salinha-<versionCode>.apk.part` e só renomeia no fim (Task 4).
- Pessoa em chamada quando o download termina: o instalador só abre quando a fase da chamada volta a `idle` (Task 5).
- Manifesto inválido (HTML de erro, campos faltando, `versionCode` não inteiro): tratado como "sem atualização" (Task 3).
- App aberto há horas voltando do segundo plano várias vezes: não consulta mais de 1 vez por hora (Task 3/5).
- APK da mesma versão já baixado e não instalado: reaproveita, sem baixar de novo (Task 4).

---

### Task 1: Build carimba a versão e grava o manifesto

**Files:**
- Modify: `scripts/lib/mobileBuild.mjs`, `scripts/lib/mobileBuild.test.mjs`, `scripts/mobile-build.mjs`, `mobile/app.config.ts`
- Create: `scripts/publish-android.mjs`

**Interfaces:**
- Produces: `versionCodeFrom(gitCountOutput: string): number` (inteiro > 0 do texto, senão `1`); `updateManifest(versionCode: number, apkUrl: string): { versionCode: number; apk: string }`; `ANDROID_RELEASE_APK_URL = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'`.

- [ ] **Step 1: Testes que falham** em `mobileBuild.test.mjs`: `versionCodeFrom('1234\n') === 1234`; `versionCodeFrom('') === 1`; `versionCodeFrom('abc') === 1`; `updateManifest(7, URL)` deepEqual `{ versionCode: 7, apk: URL }`.
- [ ] **Step 2:** `node --test scripts/lib/mobileBuild.test.mjs` → FAIL (função não exportada).
- [ ] **Step 3:** implementar as duas funções e a constante em `mobileBuild.mjs`. Em `mobile-build.mjs`, antes do prebuild, se `SALINHA_VERSION_CODE` não veio no ambiente: `process.env.SALINHA_VERSION_CODE = String(versionCodeFrom(git rev-list --count HEAD))`; no release, depois de copiar o APK, gravar `mobile/dist/android.json` com `updateManifest(...)` e imprimir o `versionCode`. Em `app.config.ts`: `android.versionCode: Number(process.env.SALINHA_VERSION_CODE) || 1`.
- [ ] **Step 4:** `node --test scripts/lib/mobileBuild.test.mjs` → PASS.
- [ ] **Step 5:** `publish-android.mjs`: roda `node scripts/mobile-build.mjs` (herda o ambiente) e, com sucesso, `gh release upload android mobile/dist/salinha.apk mobile/dist/android.json --clobber`. Sem lógica própria além disso (comentário de uso no topo, como o `mobile-build.mjs`).
- [ ] **Step 6: Commit** `feat(mobile): build carimba a versão do APK e grava android.json`

### Task 2: Dependências, permissão, ADR e mocks

**Files:**
- Modify: `mobile/package.json`, `mobile/yarn.lock`, `mobile/app.config.ts`, `mobile/jest.setup.js`
- Create: `docs/adr/0084-atualizacao-do-app-android.md`

- [ ] **Step 1:** `cd mobile && npx expo install expo-file-system expo-intent-launcher`.
- [ ] **Step 2:** permissão `android.permission.REQUEST_INSTALL_PACKAGES` na lista de `app.config.ts` (comentário: instalar o APK novo da Salinha).
- [ ] **Step 3:** mocks no `jest.setup.js`: `expo-file-system` (`File` com `exists`, `delete`, `rename`, `contentUri`, `uri`; `File.downloadFileAsync` jest.fn; `Paths.cache`) e `expo-intent-launcher` (`startActivityAsync` jest.fn resolvendo `{ resultCode: 0 }`).
- [ ] **Step 4:** ADR 0084 no formato dos outros (contexto, as 3 opções da spec, decisão, consequências: +2 deps, permissão nova, 1ª instalação pede "apps desconhecidos", nenhuma instalação é silenciosa; fontes da spec).
- [ ] **Step 5:** `cd mobile && yarn typecheck && npx jest src/features/levels` → verde (mocks não quebram nada).
- [ ] **Step 6: Commit** `build(mobile): expo-file-system e expo-intent-launcher para atualizar o APK (ADR 0084)`

### Task 3: Regras puras

**Files:**
- Create: `mobile/src/features/appUpdate/lib/appUpdate.ts`, `appUpdate.test.ts`

**Interfaces:**
- Produces:
  - `type UpdateManifest = { versionCode: number; apk: string }`
  - `parseManifest(data: unknown): UpdateManifest | null` — `versionCode` inteiro > 0 e `apk` começando com `https://`, senão `null`.
  - `type UpdateAction = 'download' | 'offer' | 'none'`
  - `decideAction(i: { installed: number | null; remote: UpdateManifest | null; coldStart: boolean; dismissedVersion: number | null }): UpdateAction` — `none` se `installed` ou `remote` nulo ou `remote.versionCode <= installed`; partida a frio → `download`; app aberto → `none` se `dismissedVersion === remote.versionCode`, senão `offer`.
  - `CHECK_INTERVAL_MS = 3_600_000`; `shouldCheck(lastCheckAt: number | null, now: number, coldStart: boolean): boolean` — partida a frio sempre `true`; senão `lastCheckAt === null || now - lastCheckAt >= CHECK_INTERVAL_MS`.

- [ ] **Step 1: Testes que falham:** `parseManifest({ versionCode: 5, apk: 'https://x/a.apk' })` → objeto; `parseManifest('<html>')`, `{ versionCode: 1.5, apk }`, `{ versionCode: 0, apk }`, `{ versionCode: 5, apk: 'http://x' }`, `null` → `null`. `decideAction`: frio + maior → `download`; aberto + maior → `offer`; aberto + maior + dispensado essa versão → `none`; aberto + dispensado versão anterior → `offer`; igual/menor/nulo → `none`. `shouldCheck`: frio com check há 1 min → `true`; aberto há 59 min → `false`; aberto há 60 min → `true`; nunca conferiu → `true`.
- [ ] **Step 2:** `npx jest src/features/appUpdate/lib` → FAIL (módulo inexistente).
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): regras da atualização do app`

### Task 4: Manifesto, versão instalada e instalador

**Files:**
- Create: `mobile/src/features/appUpdate/api/updateManifest.ts` (+ `.test.ts`), `lib/installedVersion.ts`, `lib/apkInstaller.ts` (+ `.test.ts`)

**Interfaces:**
- Consumes: `parseManifest`, `UpdateManifest` (Task 3).
- Produces:
  - `UPDATE_MANIFEST_URL` (constante: `process.env.EXPO_PUBLIC_APP_UPDATE_URL` ou a URL da release `android`)
  - `fetchUpdateManifest(url?: string): Promise<UpdateManifest | null>` — `fetch` com `cache: 'no-store'`; erro de rede, status ≠ 2xx ou JSON inválido → `null` (nunca lança).
  - `installedVersionCode(): number | null` — `Constants.expoConfig?.android?.versionCode`.
  - `downloadApk(m: UpdateManifest): Promise<string>` — destino `new File(Paths.cache, \`salinha-${m.versionCode}.apk\`)`; se existe, devolve `contentUri` sem baixar; senão baixa em `salinha-<v>.apk.part` (apaga parcial antigo, `idempotent: true`), renomeia para o nome final e devolve `contentUri`. Lança no erro (quem chama trata).
  - `openInstaller(contentUri: string): Promise<void>` — `startActivityAsync('android.intent.action.VIEW', { data: contentUri, type: 'application/vnd.android.package-archive', flags: 1 })`.

- [ ] **Step 1: Testes que falham:** manifesto: resposta ok com JSON válido → objeto; `fetch` rejeita → `null`; status 404 → `null`; corpo inválido → `null`. Instalador: arquivo final já existe → não chama `downloadFileAsync` e devolve o `contentUri`; não existe → baixa no `.part` e chama `rename('salinha-9.apk')`; download rejeita → promessa rejeita e nada é renomeado; `openInstaller` chama `startActivityAsync` com os parâmetros acima.
- [ ] **Step 2:** `npx jest src/features/appUpdate` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): busca do manifesto e instalador do APK`

### Task 5: Estado e gatilhos

**Files:**
- Create: `mobile/src/features/appUpdate/store/appUpdateStore.ts`, `hooks/useAppUpdate.ts` (+ `useAppUpdate.test.tsx`)

**Interfaces:**
- Consumes: Tasks 3 e 4; `useCallSessionStore` (`phase: CallPhase`, `'idle'` = fora de chamada) de `src/features/call/store`.
- Produces:
  - `useAppUpdateStore`: `{ status: 'idle' | 'downloading' | 'ready' | 'failed'; offer: UpdateManifest | null; readyUri: string | null; dismissedVersion: number | null; lastCheckAt: number | null; setOffer, dismiss(), setStatus, setReady(uri), markChecked(now) }` (store novo da feature; nenhum campo em god store).
  - `useAppUpdate(): { accept(): void }` — na montagem confere com `coldStart: true`; em `AppState` → `'active'` confere com `coldStart: false` se `shouldCheck`. `download` → baixa direto; `offer` → `setOffer`. `accept()` baixa a oferta. Download ok → `setReady(uri)` e abre o instalador quando `phase === 'idle'` (se não, espera a fase virar `idle`). Falha → `status: 'failed'`. Download já em andamento → não começa outro.

- [ ] **Step 1: Testes que falham** (renderHook, mocks das Tasks 3/4): partida a frio com versão maior → `downloadApk` e `openInstaller` chamados, sem oferta; voltar ao app com versão maior → `offer` preenchida e nada baixado; `accept()` baixa e abre; `dismiss()` + voltar ao app de novo (após 1 h) → sem oferta da mesma versão; em chamada (`phase: 'connected'`) o instalador não abre, e abre quando a fase vira `idle`; download falha → `status === 'failed'`; voltar ao app 10 min depois de conferir → `fetchUpdateManifest` não é chamado.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): app confere a versão ao abrir e ao voltar`

### Task 6: Telas e montagem

**Files:**
- Create: `mobile/src/features/appUpdate/components/AppUpdateHost.tsx` (+ `.test.tsx`), `AppUpdateBanner.tsx`, `AppUpdatePrompt.tsx`
- Modify: `mobile/app/(app)/_layout.tsx`

**Interfaces:**
- Consumes: `useAppUpdate`, `useAppUpdateStore` (Task 5).
- Produces: `AppUpdateHost()` — chama `useAppUpdate()`; `status === 'downloading'` → `AppUpdateBanner` (faixa no topo, mesmo estilo do `OfflineBanner`, com spinner, texto "Baixando a versão nova do app…"); `offer` e `status === 'idle'` → `AppUpdatePrompt` (aviso com título, texto e botões **Atualizar** (`accept`) e **Agora não** (`dismiss`), botões do `shared/ui`); `status === 'failed'` → toast do `ToastHost` com o texto de erro, uma vez.

- [ ] **Step 1: Testes que falham:** baixando → texto do banner na tela; oferta → título e os dois botões; tocar **Atualizar** chama `accept`; tocar **Agora não** some com o aviso; falha → toast com o texto de erro.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar e montar `<AppUpdateHost />` no `_layout.tsx` ao lado do `LevelSceneOverlay`. **Step 4:** → PASS.
- [ ] **Step 5:** `node scripts/affected-tests.mjs loop` → verde.
- [ ] **Step 6: Commit** `feat(mobile): aviso e barra de atualização do app`

### Task 7: Conferência no emulador e PR

- [ ] **Step 1:** dois builds de release x86_64 com `EXPO_PUBLIC_APP_UPDATE_URL` apontando para uma release de teste `android-teste` (criada só para isso): o primeiro com `SALINHA_VERSION_CODE` = N (instalado no emulador), o segundo com N+1 (subido na `android-teste` com um `android.json` de `versionCode: N+1`). Para isso, `mobile-build.mjs` respeita um `SALINHA_VERSION_CODE` já definido no ambiente (Task 1).
- [ ] **Step 2:** abrir o app → barra de download → tela de instalação do Android (liberar "apps desconhecidos" na 1ª vez) → app reabre com a versão nova. Print de cada passo.
- [ ] **Step 3:** o aviso com o app aberto depende de 1 h em segundo plano; fica coberto pelos testes da Task 5/6 e conferido no APK de dev (Metro), baixando `CHECK_INTERVAL_MS` só localmente, sem commitar.
- [ ] **Step 4:** apagar a release `android-teste`. `node scripts/affected-tests.mjs pr` verde.
- [ ] **Step 5:** confirmar com o dono antes do push e do PR (base `develop`).
