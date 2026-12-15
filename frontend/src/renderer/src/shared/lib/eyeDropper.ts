// Conta-gotas: a API EyeDropper do Chromium (Electron, Chrome, Edge). Onde ela não
// existe (Firefox, Safari, navegador do celular) o seletor esconde o botão.

import { parseColor } from './contrast'

interface EyeDropperApi {
  open: () => Promise<{ sRGBHex: string }>
}

type EyeDropperCtor = new () => EyeDropperApi

function ctor(): EyeDropperCtor | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper
}

export function eyeDropperSupported(): boolean {
  return typeof ctor() === 'function'
}

const hex2 = (n: number): string => Math.round(n).toString(16).padStart(2, '0')

/** A cor do pixel escolhido em `#rrggbb`; null se cancelou, falhou ou não há API. Só num clique. */
export async function pickScreenColor(): Promise<string | null> {
  const EyeDropper = ctor()
  if (!EyeDropper) return null
  try {
    const { sRGBHex } = await new EyeDropper().open()
    const color = parseColor(sRGBHex)
    return color ? `#${hex2(color.r)}${hex2(color.g)}${hex2(color.b)}` : null
  } catch {
    return null
  }
}
