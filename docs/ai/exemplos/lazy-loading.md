# Lazy loading: bundle enxuto e abertura rápida

Tudo que entra no bundle inicial precisa ser baixado, interpretado e mantido em
RAM antes da primeira tela aparecer — tanto no Electron quanto no navegador.
Carregar telas secundárias, modais pesados e assets binários grandes só quando
alguém realmente os abre mantém a abertura rápida e o uso de memória sob
controle.

A catraca `scripts/check-lazy.mjs` roda no `affected-tests.mjs pr` e barra o
diff que piora alguma regra.

## Caminho crítico × sob demanda

| Categoria | Carregamento | Exemplos |
|---|---|---|
| Caminho crítico | Import estático | `Home`, `Friends`, `ServerView`, `DmChat`, `GroupChat`, `Login`, `Register` |
| Rotas secundárias | `React.lazy` + `<LazyRoute>` | Painel admin, observabilidade, revisão de plugins/bots, ranking, changelog, favoritos, melhorias, convite/OAuth |
| Modais e telas globais | Host fino + `<LazyMount>` | Editor de imagem, configurações do usuário, configurações do servidor, modais raros |
| Assets pesados (`?inline`) | `import('...?inline')` dinâmico | `.wasm`, `.tflite`, `.mp3`, `.wav`, `.ogg`, `.mp4`, `.webm` |
| Imagens em listas | `loading="lazy"` + `decoding="async"` | Avatares fora da dobra, miniaturas de anexos, galerias, figurinhas |

Regra prática: se a pessoa não vê aquilo nos primeiros segundos ao abrir o app
ou entrar numa conversa/call, carregue sob demanda.

## Exemplos

### 1. Rota secundária em `app/router.tsx`

Ruim:

```tsx
import AdminPage from '../features/admin/pages/AdminPage'

{ path: 'admin/:aba?', element: <AdminPage /> }
```

Bom (com `LazyRoute` de `shared/ui/LazyView.tsx`):

```tsx
import { lazy } from 'react'
import { LazyRoute } from '../shared/ui/LazyView'

const AdminPage = lazy(() => import('../features/admin/pages/AdminPage'))

{
  path: 'admin/:aba?',
  element: (
    <LazyRoute>
      <AdminPage />
    </LazyRoute>
  )
}
```

As páginas do caminho crítico (`Home`, `Friends`, `ServerView`, `DmChat`,
`GroupChat`, `Login`, `Register`) ficam com import estático para não atrasar a
primeira renderização.

### 2. Modal ou tela global em `App.tsx` / `AppShell.tsx`

Ruim: importar e montar o modal inteiro direto no shell, mesmo fechado.

```tsx
import SettingsModal from '../features/settings/components/SettingsModal'

return open ? <SettingsModal onClose={onClose} /> : null
```

Bom: isolar atrás de um Host fino (ex.: `ImageEditorHost`, `SettingsHost`,
`ServerSettingsHost`) que lê apenas o estado de abertura e só importa o módulo
quando abrir, com `<LazyMount>` (ou `lazy` + `Suspense`):

```tsx
const ImageEditor = lazy(() => import('./ImageEditor'))

function ImageEditorHost(): React.JSX.Element | null {
  const request = useImageEditorStore((s) => s.request)
  const finish = useImageEditorStore((s) => s.finish)
  return (
    <LazyMount when={request}>
      {request && <ImageEditor request={request} onDone={finish} />}
    </LazyMount>
  )
}
```

> **Atenção a hooks sempre ativos.** Se um Host executa efeito ou escuta
> eventos mesmo quando a UI está fechada (como `useCallMusic()` no
> `YouTubeMusicHost`), mantenha o hook fora do chunk lazy — só o card/modal
> visual vai dentro do `lazy()`.

### 3. Asset grande em `file://` no Electron

No Electron empacotado (`file://`), alguns binários/áudios usam `?inline` para
evitar problemas de origem/CORS. Em import estático, o base64 inteiro vai para o
bundle principal mesmo se o recurso nunca for usado.

Ruim:

```ts
import soundDataUrl from '../../../assets/natal/efeitos/estouro.mp3?inline'
import rnnoiseWasm from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?inline'
```

Bom: `import('...?inline')` dinâmico (como em `features/festas/store/festaSom.ts`
e `features/seasonal/store/giftSound.ts`):

```ts
const loadSound = () => import('../../../assets/natal/efeitos/estouro.mp3?inline').then((m) => m.default)
const loadWasm = () => import('@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?inline').then((m) => m.default)
```

Arquivos pequenos ou carregados com `?url` não entram nessa restrição.

### 4. Imagens em listas

Ruim:

```tsx
<img src={item.url} alt={item.name} />
```

Bom:

```tsx
<img src={item.url} alt={item.name} loading="lazy" decoding="async" />
```

### 5. Mobile (`mobile/`)

No app Expo/React Native, evite montar sheets e modais pesados de forma
incondicional em `app/_layout.tsx`. Renderize-os condicionalmente quando o
estado de abertura estiver ativo (e mantenha listeners leves fora do componente
pesado).

## A catraca (`scripts/check-lazy.mjs`)

```bash
node scripts/check-lazy.mjs              # diff contra origin/develop (ou origin/main)
node scripts/check-lazy.mjs --base HEAD~3
node scripts/check-lazy.mjs --all        # inventário do renderer inteiro (não falha)
```

Analisa os `.ts`/`.tsx` do renderer tocados no diff (sem testes nem `.d.ts`) e
soma, por regra, as ocorrências antes e depois. Se alguma regra subir, falha e
aponta o arquivo e as linhas.

| Regra | O que pega |
|---|---|
| `rota-estatica` | import estático (não `import type`) em `app/router.tsx` para `features/<x>/pages/` fora do caminho crítico |
| `inline-estatico` | import estático com `?inline` para `.wasm`, `.tflite`, `.mp3`, `.wav`, `.ogg`, `.mp4` ou `.webm` |

Exceção legítima: comente `// lazy-allow: <motivo>` na mesma linha ou na linha
imediatamente acima. Sem motivo não vazio, o script continua falhando.
