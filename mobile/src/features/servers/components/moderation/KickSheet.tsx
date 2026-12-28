import { ModerateSheet } from '../../../conduta/components/ModerateSheet'
import type { ModerationTarget } from './moderationTarget'

/** "Expulsar {nome}": sai do servidor, mas pode voltar com um novo convite; má conduta vira registro com provas. */
export function KickSheet({ target, onClose }: { target: ModerationTarget; onClose: () => void }) {
  return <ModerateSheet action="kick" target={target} onClose={onClose} />
}
