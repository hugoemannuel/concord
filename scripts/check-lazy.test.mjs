import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isLazyFile, ratchetErrors, scanLazy } from './check-lazy.mjs'

const R = 'frontend/src/renderer/src/'
const ROUTER = R + 'app/router.tsx'
const rules = (text, file = R + 'features/x/lib/a.ts') => scanLazy(text, file).map((v) => v.rule)

test('isLazyFile inclui só código .ts/.tsx do renderer', () => {
  assert.equal(isLazyFile(ROUTER), true)
  assert.equal(isLazyFile(R + 'features/call/lib/dspModule.ts'), true)
  assert.equal(isLazyFile(R + 'features/call/lib/dspModule.test.ts'), false)
  assert.equal(isLazyFile(R + 'features/chat/components/A.test.tsx'), false)
  assert.equal(isLazyFile(R + 'env.d.ts'), false)
  assert.equal(isLazyFile('frontend/src/main/index.ts'), false)
  assert.equal(isLazyFile('mobile/src/features/a.tsx'), false)
  assert.equal(isLazyFile(R + 'assets/main.css'), false)
})

test('rota-estatica permite caminho crítico, import type e React.lazy', () => {
  const code = `
    import { lazy } from 'react'
    import Home from './Home'
    import ServerView from '../features/servers/pages/ServerView'
    import DmChat from '../features/chat/pages/DmChat'
    import Friends from '../features/friends/pages/Friends'
    import Login from '../features/auth/pages/Login'
    import Register from '../features/auth/pages/Register'
    import GroupChat from '../features/chat/pages/GroupChat'
    import type AdminType from '../features/admin/pages/AdminPage'
    import { type Foo } from '../features/admin/pages/AdminPage'
    const AdminPage = lazy(() => import('../features/admin/pages/AdminPage'))
  `
  assert.deepEqual(rules(code, ROUTER), [])
})

test('rota-estatica flagra página secundária em app/router.tsx', () => {
  const code = `import AdminPage from '../features/admin/pages/AdminPage'`
  assert.deepEqual(rules(code, ROUTER), ['rota-estatica'])
  assert.deepEqual(rules(code, R + 'features/admin/index.ts'), [])
})

test('inline-estatico flagra extensões pesadas estáticas e libera import dinâmico, ?url e imagens', () => {
  assert.deepEqual(rules(`import x from './foo.wasm?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`import x from './som.mp3?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`import x from './modelo.tflite?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`import './som.wav?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`import x from './som.ogg?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`import x from './video.mp4?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`import x from './video.webm?inline'`), ['inline-estatico'])
  assert.deepEqual(rules(`const load = () => import('./foo.wasm?inline')`), [])
  assert.deepEqual(rules(`import x from './foo.wasm?url'`), [])
  assert.deepEqual(rules(`import icon from './icon.png?inline'`), [])
})

test('lazy-allow com motivo libera a linha atual e a seguinte', () => {
  assert.deepEqual(
    rules(`import AdminPage from '../features/admin/pages/AdminPage' // lazy-allow: necessária no boot`, ROUTER),
    []
  )
  assert.deepEqual(
    rules(`// lazy-allow: som curto crítico\nimport x from './som.mp3?inline'`),
    []
  )
  assert.deepEqual(
    rules(`import x from './foo.wasm?inline' // lazy-allow:`),
    ['inline-estatico']
  )
  assert.deepEqual(
    rules(`// lazy-allow:   \nimport x from './foo.wasm?inline'`),
    ['inline-estatico']
  )
})

test('cada achado traz o número da linha', () => {
  const [v] = scanLazy(`const a = 1\nimport x from './foo.wasm?inline'`, R + 'features/x/a.ts')
  assert.equal(v.rule, 'inline-estatico')
  assert.equal(v.line, 2)
})

test('ratchetErrors passa quando mantém ou reduz e falha quando piora ou em arquivo novo', () => {
  const before = `import a from './a.wasm?inline'`
  assert.deepEqual(ratchetErrors([{ file: R + 'features/x/a.ts', before, after: before }]), [])
  assert.deepEqual(ratchetErrors([{ file: R + 'features/x/a.ts', before, after: `const a = () => import('./a.wasm?inline')` }]), [])

  const worsened = ratchetErrors([
    { file: R + 'features/x/a.ts', before, after: `import a from './a.wasm?inline'\nimport b from './b.mp3?inline'` }
  ])
  assert.equal(worsened.length, 1)
  assert.match(worsened[0], /inline-estatico: 1 → 2/)
  assert.match(worsened[0], /a\.ts \(linha 1, 2\)/)

  const added = ratchetErrors([
    { file: ROUTER, before: null, after: `import AdminPage from '../features/admin/pages/AdminPage'` }
  ])
  assert.equal(added.length, 1)
  assert.match(added[0], /rota-estatica: 0 → 1/)
})
