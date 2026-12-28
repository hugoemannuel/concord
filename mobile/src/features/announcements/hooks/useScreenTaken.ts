// Cópia do desktop (frontend/src/renderer/src/features/announcements/hooks/useScreenTaken.ts): mantenha os dois iguais.
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useOfficialServerStore } from '../../oficial/store/officialServerStore'
import { isWatching, useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'

/**
 * A tela já é de outra coisa (a retrospectiva, a chegada ao servidor oficial, as
 * boas-vindas de um servidor): os anúncios esperam ela fechar.
 */
export function useScreenTaken(): boolean {
  const watching = useRetrospectivaStore(isWatching)
  const arriving = useOfficialServerStore((s) => s.introOpen)
  const welcoming = useBoasVindasStore((s) => s.open !== null)
  return watching || arriving || welcoming
}
