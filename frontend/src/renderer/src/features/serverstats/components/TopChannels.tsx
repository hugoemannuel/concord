import type { StatChannel } from '../api/serverStats'
import { voiceLabel } from '../lib/statsFormat'
import { numberLabel } from '../../../shared/lib/numberLabel'
import { ForumIcon, HashIcon, VolumeIcon } from '../../../shared/ui/icons'
import { ScrollTable } from '../../../shared/ui/ScrollTable'
import { StatsBlock, StatsNote } from './StatsBlock'

/** O ícone de cada tipo; o que não está aqui é canal de texto. */
const TYPE_ICONS: Record<string, typeof HashIcon> = { voice: VolumeIcon, forum: ForumIcon }

/** Os canais com mais gente, entre os que quem olha pode ver. */
export function TopChannels({ channels, minPeople }: { channels: StatChannel[]; minPeople: number }): React.JSX.Element {
  return (
    <StatsBlock title="Canais mais usados">
      {channels.length > 0 && (
        <ScrollTable label="Canais mais usados" head={['Canal', 'Pessoas', 'Mensagens', 'Voz']}>
          {channels.map((c) => {
            const Icon = TYPE_ICONS[c.type] ?? HashIcon
            return (
              <tr key={c.id}>
                <th scope="row" className="px-3 py-2 font-medium">
                  <span className="flex max-w-28 items-center gap-1.5 sm:max-w-40 lg:max-w-xs">
                    <Icon size={16} className="shrink-0 text-muted" />
                    <span className="truncate" title={c.name}>
                      {c.name}
                    </span>
                  </span>
                </th>
                <td>{numberLabel(c.people)}</td>
                <td>{numberLabel(c.messages)}</td>
                <td>{c.type === 'voice' ? voiceLabel(c.voice_seconds) : '—'}</td>
              </tr>
            )
          })}
        </ScrollTable>
      )}
      <StatsNote>
        Só aparecem canais que você vê e em que pelo menos {minPeople} pessoas participaram no período.
      </StatsNote>
    </StatsBlock>
  )
}
