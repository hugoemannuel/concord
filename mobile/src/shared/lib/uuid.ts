// UUID v4 para ids criados no aparelho (o Hermes não garante crypto.randomUUID). Não é segredo: Math.random basta.

export function newUuid(random: () => number = Math.random): string {
  const hex = (n: number): string => Array.from({ length: n }, () => Math.floor(random() * 16).toString(16)).join('')
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(random() * 4)]}${hex(3)}-${hex(12)}`
}
