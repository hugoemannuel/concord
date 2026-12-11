import { BanSheet } from '../../servers/components/moderation/BanSheet'
import { KickSheet } from '../../servers/components/moderation/KickSheet'
import { NicknameSheet } from '../../servers/components/moderation/NicknameSheet'
import type { ServerPanel } from './PersonServerSection'

/** A folha que o item de moderação abre (as mesmas da aba Membros). */
export function ServerPanelSheet({ panel, onClose }: { panel: ServerPanel; onClose: () => void }) {
  if (panel.kind === 'nickname') return <NicknameSheet target={panel.target} onClose={onClose} />
  if (panel.kind === 'kick') return <KickSheet target={panel.target} onClose={onClose} />
  return <BanSheet target={panel.target} onClose={onClose} />
}
