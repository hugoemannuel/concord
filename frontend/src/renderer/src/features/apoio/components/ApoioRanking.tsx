import Avatar from '../../../shared/ui/Avatar'
import { EyeOffIcon } from '../../../shared/ui/icons'
import BadgeIcon from '../../levels/components/BadgeIcon'
import { HIDDEN_PERSON_NAME } from '../../rankprivacy/lib/rankPrivacy'
import type { ApoioRankEntry, ApoioView } from '../api/apoio'
import { deadlineLabel, formatBRL, positionLabel } from '../lib/apoio'

/** A badge com a medalha da posição (a mesma que o top 10 ganha). */
const PlaceBadge = ({ place, size }: { place: number; size: number }): React.JSX.Element => (
  <BadgeIcon category="coracao" tier={1} size={size} value={place} />
)

function Person({ e }: { e: ApoioRankEntry }): React.JSX.Element {
  if (e.hidden) {
    return (
      <>
        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-muted">
          <EyeOffIcon className="size-4" />
        </span>
        <span className="min-w-0 truncate text-ds-sm font-medium italic text-secondary">{HIDDEN_PERSON_NAME}</span>
      </>
    )
  }
  const name = e.display_name || e.username
  return (
    <>
      <Avatar userId={e.user_id} name={name} avatarUrl={e.avatar_url || null} size={28} />
      <span className="min-w-0 truncate text-ds-sm font-semibold text-strong">{name}</span>
    </>
  )
}

/** Uma linha do top 10; a de quem vê ganha a moldura dourada (o cartão de baixo some). */
function RankRow({ e, mine }: { e: ApoioRankEntry; mine: boolean }): React.JSX.Element {
  return (
    <li
      aria-current={mine || undefined}
      className={`mb-1 flex min-w-0 break-inside-avoid items-center gap-2 rounded-lg border px-2 py-1.5 ${
        mine ? 'border-warning/55 bg-warning/10' : 'border-transparent'
      }`}
    >
      <PlaceBadge place={e.position} size={30} />
      <Person e={e} />
    </li>
  )
}

/** Quem vê está na lista: a linha já mostra a posição. */
const inTop = (view: ApoioView): boolean => view.my_position > 0 && view.top.some((e) => e.position === view.my_position)

function MyTotal({ cents }: { cents: number }): React.JSX.Element {
  return <p className="text-ds-xs text-secondary">Seu apoio até agora: {formatBRL(cents)}</p>
}

/** O top 10 (só nomes e posições) e a linha de quem vê, com a própria soma. */
function ApoioRanking({ view }: { view: ApoioView }): React.JSX.Element {
  return (
    <section aria-labelledby="apoio-ranking" className="flex flex-col gap-2 rounded-xl border border-subtle bg-surface p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
        <h3 id="apoio-ranking" className="text-ds-xs font-bold uppercase tracking-wide text-warning">
          Top 10 agora
        </h3>
        <span className="text-ds-xs text-muted">cada um ganha a badge com o seu número</span>
      </div>
      {view.closed && (
        <p className="text-ds-sm text-normal">A campanha fechou. Estes são os 10 que ganharam a badge Coração da Salinha.</p>
      )}
      {/* Duas colunas (1–5 e 6–10) a partir do sm: em uma só, a janela passava da altura da tela. */}
      <ol className="columns-1 gap-x-2 sm:columns-2">
        {view.top.map((e) => (
          <RankRow key={e.position} e={e} mine={e.position === view.my_position} />
        ))}
      </ol>
      {inTop(view) ? <MyTotal cents={view.my_total_cents} /> : <MyLine view={view} />}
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
    <div className="flex items-center gap-3 rounded-lg border border-warning/55 bg-warning/10 px-3 py-2.5">
      {view.my_position > 0 && <PlaceBadge place={view.my_position} size={34} />}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ds-sm font-bold text-strong">{myLabel(view)}</span>
        {view.my_total_cents > 0 && (
          <span className="text-ds-xs text-secondary">Seu apoio até agora: {formatBRL(view.my_total_cents)}</span>
        )}
      </div>
    </div>
  )
}

export default ApoioRanking
