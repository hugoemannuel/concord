// As permissões que fazem o Google Play Protect recusar a instalação, no Brasil e em outros países, de um app baixado
// pelo navegador, por mensagem ou pelo gerenciador de arquivos, que é como o APK da Salinha chega (ADR 0164):
// https://developers.google.com/android/play-protect/warning-dev-guidance
// Só funções puras: quem lê o APK é o androidSdk.mjs.
const BLOCKED = ['RECEIVE_SMS', 'READ_SMS', 'BIND_NOTIFICATION_LISTENER_SERVICE', 'BIND_ACCESSIBILITY_SERVICE']

// Uma permissão aparece de dois jeitos: pedida (<uses-permission android:name>) ou exigida por um serviço
// (android:permission). Nos dois o valor é o nome inteiro.
const USED = /E: uses-permission[^\n]*\n(?:\s*A: [^\n]*\n)*?\s*A: \S*?:name\([^)]*\)="android\.permission\.(\w+)"/g
const REQUIRED = /A: \S*?:permission\([^)]*\)="android\.permission\.(\w+)"/g

/** As proibidas que o manifest final declara. `xmltree`: a saída do `aapt2 dump xmltree` no APK. */
export function blockedPermissions(xmltree) {
  const declared = new Set([USED, REQUIRED].flatMap((pattern) => [...xmltree.matchAll(pattern)].map((m) => m[1])))
  return BLOCKED.filter((name) => declared.has(name))
}

/** Por que este APK não pode ser distribuído; null = pode. */
export function playProtectProblem(xmltree) {
  if (!xmltree.includes('E: manifest')) return 'Não deu para ler o AndroidManifest.xml do APK, então não dá para saber se o Play Protect o bloquearia.'
  const found = blockedPermissions(xmltree)
  if (found.length === 0) return null
  return [
    `O APK declara ${found.join(', ')}. O Google Play Protect bloqueia a instalação de app baixado fora da loja com essa permissão, no Brasil e em outros países: quem está lá não conseguiria instalar nem atualizar.`,
    '   Tire a permissão. Se ela não está em mobile/, veio de uma biblioteca: o arquivo android/app/build/outputs/logs/manifest-merger-release-report.txt diz qual.',
    '   Detalhes: docs/adr/0164-atividade-no-android.md'
  ].join('\n')
}
