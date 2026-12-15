import { Link } from 'react-router-dom'
import type { AuditEntry } from '../../api/admin'
import {
  actionLabel,
  actorLabel,
  auditDetailParts,
  auditTarget,
  targetTypeLabel
} from '../../lib/auditLabels'
import { serverLink, userLink } from '../../lib/adminRoute'
import { dateTimeLabel } from '../../lib/format'

const linkClass = 'focus-ring rounded text-brand hover:underline'

/** O alvo com link para a aba dele (conta ou servidor); outro tipo, só o texto. */
function Target({ entry }: { entry: AuditEntry }): React.JSX.Element {
  const label = auditTarget(entry)
  if (entry.target_type === 'usuario')
    return (
      <Link to={userLink(entry.target_id)} className={linkClass}>
        {label}
      </Link>
    )
  if (entry.target_type === 'servidor')
    return (
      <Link to={serverLink(entry.target_id)} className={linkClass}>
        {label}
      </Link>
    )
  return <>{label}</>
}

function Detail({ entry }: { entry: AuditEntry }): React.JSX.Element {
  return <>{auditDetailParts(entry.detail).join(' · ')}</>
}

/** Entradas da auditoria: cartões empilhados no celular, tabela em tela larga. */
export function AuditList({ entries }: { entries: AuditEntry[] }): React.JSX.Element {
  return (
    <>
      <ul className="flex flex-col gap-2 lg:hidden">
        {entries.map((e) => (
          <li key={e.id} className="flex flex-col gap-1 rounded-lg bg-surface p-3 text-ds-sm">
            <span className="text-ds-xs text-muted">{dateTimeLabel(e.created_at)}</span>
            <span className="min-w-0 break-words text-normal">
              <span className="font-medium text-strong">{actorLabel(e.actor)}</span>{' '}
              {actionLabel(e.action)}{' '}
              <span className="text-muted">({targetTypeLabel(e.target_type)})</span>{' '}
              <Target entry={e} />
            </span>
            {auditDetailParts(e.detail).length > 0 && (
              <span className="break-words text-ds-xs text-muted">
                <Detail entry={e} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-lg bg-surface lg:block">
        <table className="w-full text-left text-ds-sm">
          <thead className="text-muted">
            <tr>
              {['Quando', 'Quem', 'Ação', 'Alvo', 'Detalhe'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-t border-subtle align-top text-normal">
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                  {dateTimeLabel(e.created_at)}
                </td>
                <td className="px-3 py-2">{actorLabel(e.actor)}</td>
                <td className="px-3 py-2">{actionLabel(e.action)}</td>
                <td className="break-all px-3 py-2">
                  <span className="text-muted">{targetTypeLabel(e.target_type)}</span>{' '}
                  <Target entry={e} />
                </td>
                <td className="break-words px-3 py-2 text-muted">
                  <Detail entry={e} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
