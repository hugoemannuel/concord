import type { EngineNote } from '../../api/engine/engineReport'
import { noteCells } from '../../lib/engine/engineFormat'
import { Empty, Panel, ScrollTable } from '../Panel'

const TITLE = 'Quedas e recusas'

/** Por que as lives caíram do motor nativo ou nem o usaram, do que atingiu mais gente a menos. */
export function EngineNotes({ notes }: { notes: EngineNote[] }): React.JSX.Element {
  return (
    <Panel title={TITLE}>
      {notes.length === 0 ? (
        <Empty>Nenhuma queda nem recusa no período.</Empty>
      ) : (
        <ScrollTable
          label={TITLE}
          head={['O que houve', 'Quando ou qual', 'Motivo', 'Pessoas', 'Lives']}
        >
          {notes.map((note) => {
            const [happened, what, reason] = noteCells(note)
            return (
              <tr key={`${note.type}-${note.what}-${note.reason}`}>
                <td className="text-strong">{happened}</td>
                <td>{what}</td>
                <td className="max-w-72 whitespace-normal break-words">{reason}</td>
                <td>{note.people}</td>
                <td>{note.lives}</td>
              </tr>
            )
          })}
        </ScrollTable>
      )}
    </Panel>
  )
}
