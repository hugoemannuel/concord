// Cópia do desktop (frontend/src/shared/programReturnUrl.ts): mantenha os dois iguais.
/**
 * Volta ao programa que pediu acesso à conta (página /autorizar). É mais larga
 * que a isSafeExternalUrl porque programa instalado volta por um esquema próprio
 * (cursor://…), e por isso só vale para essa volta. A lista é a mesma do
 * servidor (backend/internal/oauth/redirect.go): https, http só no próprio
 * computador, os programas conhecidos ou um esquema com ponto (RFC 8252).
 */
const PROGRAM_SCHEMES = new Set([
  'cursor:',
  'vscode:',
  'vscode-insiders:',
  'windsurf:',
  'zed:',
  'claude:'
])
const DOTTED_SCHEME = /^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+:$/
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])
/** Só ASCII visível, sem a barra invertida que o navegador lê como "/". */
const PLAIN = /^[!-[\]-~]+$/
const MAX_LENGTH = 16_384

function allowedTarget(url: URL): boolean {
  if (url.protocol === 'https:') return url.hostname !== ''
  if (url.protocol === 'http:') return LOOPBACK.has(url.hostname)
  return PROGRAM_SCHEMES.has(url.protocol) || DOTTED_SCHEME.test(url.protocol)
}

/** O endereço normalizado, se dá para voltar por ele; senão null. */
export function programReturnUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > MAX_LENGTH || !PLAIN.test(raw)) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.username || url.password || !allowedTarget(url)) return null
  return url.href
}
