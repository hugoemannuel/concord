import type { User } from '../../../../auth/store/authStore'
import Avatar from '../../../../../shared/ui/Avatar'
import { decorationSummary } from '../../../lib/profileTiles'
import { Tile, TileSection } from '../tiles/Tile'

/** O bloco "Moldura de avatar": miniatura do avatar com a moldura parada e o nome dela. */
export default function DecorationTile({
  user,
  serverMode = false,
  selectedId,
  onOpen
}: {
  user: User
  serverMode?: boolean
  /** No modo servidor, o valor bruto sobrescrito (null = herdado, 'none' = desligado). */
  selectedId?: string | null
  onOpen: () => void
}): React.JSX.Element {
  const name = user.display_name || user.username
  const summary = decorationSummary(
    serverMode ? selectedId : user.avatar_decoration_id,
    serverMode
  )
  return (
    <TileSection title="Moldura de avatar" field="decoration">
      <Tile label="Mudar moldura de avatar" onClick={onOpen} className="h-12 w-full gap-3 px-3 pr-9">
        <Avatar
          name={name}
          avatarUrl={user.avatar_url}
          decorationUrl={user.avatar_decoration_url}
          animate="never"
          size={28}
        />
        <span className="min-w-0 truncate text-ds-sm font-medium text-strong">{summary}</span>
      </Tile>
    </TileSection>
  )
}
