// Moldura do avatar e faixa atrás do nome (#482), como no desktop
// (frontend features/profile/lib/cosmetics.ts).

/** Faixa e moldura como o backend manda (cosmetics.Look, achatado no usuário/membro/autor). */
export interface CosmeticLook {
  /** Faixa efetiva (banner ou imagem própria); sem ela, nada. */
  nameplate_url?: string | null
  avatar_decoration_url?: string | null
}

/** A moldura é maior que o avatar, como a decoração do Discord. */
export const DECORATION_SCALE = 1.25

/** Lado e deslocamento da moldura centralizada por cima do avatar. */
export function decorationBox(size: number): { side: number; offset: number } {
  const side = Math.round(size * DECORATION_SCALE)
  return { side, offset: -Math.round((side - size) / 2) }
}

/** Degradê da cor do fundo da lista para transparente: o nome fica legível sobre a faixa. */
export function nameplateFade(background: string): string {
  return `linear-gradient(90deg, ${background} 10%, transparent 80%)`
}
