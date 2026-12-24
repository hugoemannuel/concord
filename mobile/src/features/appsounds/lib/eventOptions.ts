// Cópia do desktop (frontend/src/renderer/src/features/appsounds/lib/eventOptions.ts): mantenha os dois iguais.
import { findPack, listedPacks } from './packs'

export interface EventOption {
  value: string
  label: string
}

/**
 * Opções do seletor de um evento: seguir o pacote escolhido, um pacote
 * específico, o áudio próprio (se a pessoa subiu um) ou nenhum som.
 */
export function eventOptions(packId: string, hasCustom: boolean): EventOption[] {
  return [
    { value: 'pack', label: `Do pacote (${findPack(packId).label})` },
    ...listedPacks().map((p) => ({ value: p.id, label: p.label })),
    ...(hasCustom ? [{ value: 'custom', label: 'Meu áudio' }] : []),
    { value: 'off', label: 'Sem som' }
  ]
}

/** Volume em texto, como o resto das configurações: "120%". */
export const volumeLabel = (volume: number): string => `${volume}%`
