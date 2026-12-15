// O anúncio do tema de Natal: o id do "visto" e o que cada botão faz. Sem React.

import { dismissSeasonalTheme } from '../../settings/store/themeStore'

/** O visto gravado no aparelho. Outra edição do tema ganha um id novo. */
export const NATAL_ANNOUNCEMENT_ID = 'tema-natal-2026'

/**
 * As duas escolhas do anúncio: manter só fecha (o tema já está ligado);
 * desabilitar desliga a camada da temporada, que devolve o tema da pessoa.
 */
export function natalChoices(
  onClose: () => void,
  dismiss: () => void = dismissSeasonalTheme
): { onKeep(): void; onDisable(): void } {
  return {
    onKeep: onClose,
    onDisable: () => {
      dismiss()
      onClose()
    }
  }
}
