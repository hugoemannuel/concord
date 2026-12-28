import { ModerateSheet } from '../../../conduta/components/ModerateSheet'
import type { ModerationTarget } from './moderationTarget'

/** "Banir {nome}": sai e não volta até ser desbanido, com o motivo (má conduta vira registro com provas). */
export function BanSheet({ target, onClose }: { target: ModerationTarget; onClose: () => void }) {
  return <ModerateSheet action="ban" target={target} onClose={onClose} />
}
