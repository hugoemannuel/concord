import Avatar from '../../../shared/ui/Avatar'
import type { ApoioView } from '../api/apoio'
import { deadlineLabel, formatBRL, positionLabel } from '../lib/apoio'

/** O top 10 (só nomes e posições) e a linha de quem vê, com a própria soma. */
function ApoioRanking({ view }: { view: ApoioView }): React.JSX.Element {
  return (
    <section aria-labelledby="apoio-ranking" className="flex flex-col gap-2 border-t border-subtle pt-4">
      <h3 id="apoio-ranking" className="text-ds-xs font-semibold uppercase tracking-wide text-muted">
        Top 10 · ganham a badge Coração da Salinha
      </h3>
      {view.closed && (
        <p className="text-ds-sm text-normal">A campanha fechou. Estes são os 10 que ganharam a badge Coração da Salinha.</p>
      )}
      <ol className="flex flex-col gap-1">
        {view.top.map((e) => (
          <li key={e.user_id} className="flex min-w-0 items-center gap-3 rounded-lg px-2 py-1.5">
            <span className="w-6 shrink-0 text-right text-ds-sm font-bold text-warning">{e.position}</span>
            <Avatar userId={e.user_id} name={e.display_name || e.username} avatarUrl={e.avatar_url || null} size={28} />
            <span className="min-w-0 truncate text-ds-sm font-medium text-strong">{e.display_name || e.username}</span>
          </li>
        ))}
      </ol>
      <MyLine view={view} />
      {view.open && view.ends_at && (
        <p className="text-ds-xs text-muted">
          Fecha em {deadlineLabel(view.ends_at)}. Quem estiver no top 10 nessa hora ganha a badge para sempre.
        </p>
      )}
    </section>
  )
}

/** Fechada, quem apoiou e ficou fora do top 10 não tem posição: é agradecido. */
function myLabel(view: ApoioView): string {
  if (view.closed && view.my_position === 0 && view.my_total_cents > 0) {
    return 'Obrigado por ter apoiado a Salinha: sem gente assim, ela não existiria.'
  }
  return positionLabel(view.my_position)
}

function MyLine({ view }: { view: ApoioView }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-dashed border-warning/50 bg-warning/10 px-3 py-2 text-ds-sm">
      <span className="font-semibold text-strong">{myLabel(view)}</span>
      {view.my_total_cents > 0 && (
        <span className="text-muted">Seu apoio até agora: {formatBRL(view.my_total_cents)}</span>
      )}
    </div>
  )
}

export default ApoioRanking
