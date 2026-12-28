// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/serverArt.ts): aqui a imagem é um <Image>, e o degradê, um backgroundImage.
// Fundos do banner e da faixa: a paleta de degradês próprios da Salinha (artPresets.ts), a cor livre ou uma imagem
// enviada. Puro.

import { mediaSrc } from '../../../shared/lib/mediaUrl'
import type { ServerArt } from '../api/serverProfile'
import { findPreset } from './artPresets'
import { fillCss } from './bannerFill'

/** Só o caminho que o nosso upload gera: nada que escape do url() do CSS. */
const SAFE_IMAGE = /^(\/api\/server-profile-images\/[0-9a-zA-Z-]+|blob:[^"\\]+)$/

export interface ArtLook {
  /** A imagem enviada (ganha do degradê). */
  image?: string
  gradient?: string
}

/** O que pintar: imagem > cor livre ou degradê próprio > degradê da paleta. `animate: false` pede o quadro parado. */
export function artLook(art: ServerArt, animate = true): ArtLook {
  if (SAFE_IMAGE.test(art.image)) {
    const path = art.animated && !animate ? `${art.image}/static` : art.image
    return { image: mediaSrc(path) ?? undefined }
  }
  const fill = art.colors ? fillCss(art.colors, art.angle ?? 0) : null
  return { gradient: fill ?? findPreset(art.preset).css }
}

/** A faixa escolhida; null = o servidor não tem (o cabeçalho fica como sempre). */
export function resolveArt(art: ServerArt | undefined): ServerArt | null {
  return art && (art.preset || art.image || art.colors?.length) ? art : null
}
