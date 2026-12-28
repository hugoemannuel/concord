import { Link } from 'react-router-dom'
import { copyText } from '../../../shared/lib/clipboard'
import Button from '../../../shared/ui/Button'
import { CopyIcon } from '../../../shared/ui/icons'
import { serverLink } from '../../admin/lib/adminRoute'
import type { ServerSnapshot } from '../api/reports'
import SensitiveImage from './SensitiveImage'

const membersLabel = (count: number): string => `${count} ${count === 1 ? 'membro' : 'membros'}`

/** Os fatos do retrato em uma linha cada; o que o servidor não tinha não aparece. */
function Facts({ server }: { server: ServerSnapshot }): React.JSX.Element {
  const facts: [string, string | undefined][] = [
    ['Tag', server.tag],
    ['Traços', server.traits?.join(', ')],
    ['Jogos', server.games?.join(', ')]
  ]
  return (
    <>
      {facts.map(
        ([label, value]) =>
          value && (
            <p key={label} className="break-words text-ds-xs text-muted">
              {label}: {value}
            </p>
          )
      )}
    </>
  )
}

/** O id fica no retrato: continua aqui mesmo se o servidor for apagado. */
function ServerId({ id, exists }: { id: string; exists: boolean }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-ds-xs">
      <code className="min-w-0 break-all text-muted">{id}</code>
      <Button size="sm" variant="ghost" icon={CopyIcon} onClick={() => void copyText(id)}>
        Copiar ID
      </Button>
      {exists ? (
        <Link to={serverLink(id)} className="focus-ring rounded text-brand hover:underline">
          Ver no painel
        </Link>
      ) : (
        <span className="text-muted">Este servidor não existe mais.</span>
      )}
    </div>
  )
}

/** O servidor como quem denunciou o via na hora. */
function ServerEvidence({
  server,
  sensitive,
  exists
}: {
  server: ServerSnapshot
  sensitive: boolean
  exists: boolean
}): React.JSX.Element {
  const images: [string, string | null | undefined][] = [
    ['Imagem do servidor denunciado', server.icon_url],
    ['Capa do servidor denunciado', server.banner_url],
    ['Faixa do servidor denunciado', server.strip_url],
    ['Fundo do servidor denunciado', server.theme_url]
  ]
  return (
    <div className="flex flex-col gap-2.5 rounded-md border border-subtle bg-input p-3">
      <div className="flex flex-wrap items-center gap-2 text-ds-xs">
        <span className="min-w-0 break-words font-semibold text-strong">{server.name}</span>
        {Boolean(server.member_count) && (
          <span className="text-muted">{membersLabel(server.member_count ?? 0)}</span>
        )}
      </div>
      {server.limited && (
        <p className="text-ds-xs text-muted">
          Perfil privado, visto pelo rank: só o nome e a imagem estavam à vista de quem denunciou.
        </p>
      )}
      <Facts server={server} />
      {server.description && (
        <p className="break-words text-ds-sm text-normal">{server.description}</p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {images.map(([label, url]) => (
          <SensitiveImage key={label} url={url} label={label} sensitive={sensitive} />
        ))}
      </div>
      <ServerId id={server.server_id} exists={exists} />
    </div>
  )
}

export default ServerEvidence
