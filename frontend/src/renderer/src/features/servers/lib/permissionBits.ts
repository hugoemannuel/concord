/**
 * Operações de bit sobre permissões (0..52) usando BigInt internamente para
 * manter `number` no JSON sem truncar em 32 bits (ADR 0142).
 */

/** Converte um número de permissão para BigInt (aceita negativo legado de 32 bits). */
export function toBits(value: number): bigint {
  if (!Number.isFinite(value)) return 0n
  return value < 0 ? BigInt(value >>> 0) : BigInt(Math.trunc(value))
}

/** Soma (OU) de bits de permissão, devolvendo número inteiro seguro. */
export const combine = (...bits: number[]): number =>
  Number(bits.reduce<bigint>((sum, bit) => sum | toBits(bit), 0n))

/** Liga os bits de `bit` em `perms`. */
export const add = (perms: number, bit: number): number => Number(toBits(perms) | toBits(bit))

/** Desliga os bits de `bit` em `perms`. */
export const remove = (perms: number, bit: number): number => Number(toBits(perms) & ~toBits(bit))

/** Diferença simétrica (XOR) entre `a` e `b`. */
export const diff = (a: number, b: number): number => Number(toBits(a) ^ toBits(b))

/** Interseção (E) entre `a` e `b`. */
export const intersect = (a: number, b: number): number => Number(toBits(a) & toBits(b))

/** Tem todos os bits de `want`. */
export const has = (perms: number, want: number): boolean =>
  (toBits(perms) & toBits(want)) === toBits(want)

/** Tem pelo menos um dos bits de `mask`. */
export const hasAny = (perms: number, mask: number): boolean =>
  (toBits(perms) & toBits(mask)) !== 0n
