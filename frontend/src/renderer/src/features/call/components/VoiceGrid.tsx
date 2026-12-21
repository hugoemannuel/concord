import type { CallPerson } from '../lib/callParticipants'
import type { CallUserInfo } from '../store/callStore'
import { MeTile, PersonTile } from './StageTiles'

/** Daqui em diante os tiles grandes não cabem na tela: grade de tiles menores (até 25 no grupo). */
const DENSE_FROM = 10

/** Voz pura: ninguém com tela nem câmera — grid de avatares. */
function VoiceGrid({
  gap,
  meInfo,
  people,
  speaking
}: {
  gap: string
  meInfo: CallUserInfo
  people: CallPerson[]
  speaking?: Set<string>
}): React.JSX.Element {
  if (people.length + 1 >= DENSE_FROM) {
    return (
      <div className="grid w-full max-w-6xl grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2 sm:gap-3">
        <MeTile info={meInfo} speaking={speaking} size="cell" />
        {people.map((p) => (
          <PersonTile key={p.id} user={p} speaking={speaking} size="cell" />
        ))}
      </div>
    )
  }
  return (
    <div className={`flex flex-wrap items-center justify-center ${gap}`}>
      <MeTile info={meInfo} speaking={speaking} />
      {people.map((p) => (
        <PersonTile key={p.id} user={p} speaking={speaking} />
      ))}
    </div>
  )
}

export default VoiceGrid
