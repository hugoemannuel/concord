// As ilustrações das festas, para a cena só começar com elas prontas.

import letreiroAnoNovo from '../../../assets/festas/feliz-ano-novo.webp'
import letreiroNatal from '../../../assets/festas/feliz-natal.webp'
import praiaTall from '../../../assets/festas/praia-pe.webp'
import praia from '../../../assets/festas/praia.webp'
import vilaAcesaTall from '../../../assets/festas/vila-acesa-pe.webp'
import vilaAcesa from '../../../assets/festas/vila-acesa.webp'
import vilaApagadaTall from '../../../assets/festas/vila-apagada-pe.webp'
import vilaApagada from '../../../assets/festas/vila-apagada.webp'
import treno from '../../../assets/natal/treno-dourado.webp'
import type { FestaKind } from './agenda'

export interface Arte {
  fundo: string
  /** Só no Natal: a vila com as luzes acesas, por cima do fundo. */
  acesa?: string
  treno?: string
  letreiro: string
}

/** As imagens da festa; `tall`: janela em pé. */
export function arteOf(kind: FestaKind, tall: boolean): Arte {
  if (kind === 'ano_novo') return { fundo: tall ? praiaTall : praia, letreiro: letreiroAnoNovo }
  return {
    fundo: tall ? vilaApagadaTall : vilaApagada,
    acesa: tall ? vilaAcesaTall : vilaAcesa,
    treno,
    letreiro: letreiroNatal
  }
}

/** Rede lenta: a festa começa mesmo assim depois disto. */
export const ART_TIMEOUT_MS = 6000

async function loadImage(src: string): Promise<void> {
  const image = new Image()
  image.src = src
  await image.decode()
}

/** Baixa e decodifica as imagens da festa. Nunca falha: a que não vier fica de fora da espera. */
export async function loadArte(
  arte: Arte,
  load: (src: string) => Promise<void> = loadImage
): Promise<void> {
  const late = new Promise<void>((resolve) => setTimeout(resolve, ART_TIMEOUT_MS))
  const all = Object.values(arte).map((src: string) => load(src).catch(() => {}))
  await Promise.race([Promise.all(all), late])
}
