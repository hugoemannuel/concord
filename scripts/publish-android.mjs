// Publica um APK novo do app Android na release `android` do GitHub (ADR 0084): o site baixa o
// salinha.apk de lá e os apps instalados conferem o android.json para se atualizar.
//
//   EXPO_PUBLIC_SERVER_URL=https://servidor GOOGLE_SERVICES_JSON=... node scripts/publish-android.mjs
//
// Usa as mesmas variáveis do scripts/mobile-build.mjs (build de release) e o `gh` logado no repositório.
// Publicar distribui o APK para todo mundo: só rode com o ok do dono.
import path from 'node:path'
import { ROOT, run } from './lib/run.mjs'

if (run('node', ['scripts/mobile-build.mjs'], ROOT) !== 0) process.exit(1)

const dist = path.join(ROOT, 'mobile', 'dist')
const files = [path.join(dist, 'salinha.apk'), path.join(dist, 'android.json')]
if (run('gh', ['release', 'upload', 'android', ...files, '--clobber'], ROOT) !== 0) process.exit(1)
console.log('\n✅ APK publicado na release android.')
