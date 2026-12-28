import { COMING_BACK } from '../../oficial/lib/officialCopy'
import type { Server } from '../api/servers'

/** O que sair significa: só o servidor oficial aceita a volta sem convite. */
export default function LeaveServerWarning({ server }: { server: Pick<Server, 'name' | 'official'> }): React.JSX.Element {
  return (
    <p>
      Você sai de <b className="text-strong">{server.name}</b>
      {server.official ? `. ${COMING_BACK}` : ' e só volta com um novo convite.'}
    </p>
  )
}
