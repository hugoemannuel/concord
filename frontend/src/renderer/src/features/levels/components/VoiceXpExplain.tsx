import Fold from '../../../shared/ui/Fold'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { BoltIcon, PauseIcon } from '../../../shared/ui/icons'
import type { LevelProgress } from '../api/levels'
import { useVoiceXpView } from '../hooks/useVoiceXpView'
import {
  CHAT_XP_HOW,
  VOICE_XP_GROUP_NOTE,
  VOICE_XP_HOW,
  VOICE_XP_LISTENER_NOTE,
  VOICE_XP_PARTIAL_MINUTE,
  VOICE_XP_STOPS,
  type VoiceXpView
} from '../lib/voiceXpExplain'
import type { XpPauseReason } from '../lib/xpPause'

/** Ganhando agora (e quanto) ou pausado (por quê e como voltar). */
function Status({ status }: { status: VoiceXpView['status'] }): React.JSX.Element {
  const Icon = status.paused ? PauseIcon : BoltIcon
  return (
    <div
      role="status"
      className={`flex gap-2 rounded-md p-2 ${status.paused ? 'bg-warning/10' : 'bg-fg/5'}`}
    >
      <Icon size={16} className={`mt-0.5 shrink-0 ${status.paused ? 'text-warning' : 'text-brand'}`} />
      <div className="min-w-0">
        <p className="font-semibold text-strong">{status.text}</p>
        {status.hint && <p className="mt-0.5 text-ds-xs text-secondary">{status.hint}</p>}
      </div>
    </div>
  )
}

/** Uma linha "rótulo … valor" das listas de bônus. */
function BonusRow({
  label,
  value,
  strong = false
}: {
  label: string
  value: string
  strong?: boolean
}): React.JSX.Element {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={`min-w-0 ${strong ? 'font-semibold text-strong' : ''}`}>{label}</dt>
      <dd className="shrink-0 font-semibold tabular-nums text-strong">{value}</dd>
    </div>
  )
}

function Bonuses({ view }: { view: VoiceXpView }): React.JSX.Element {
  return (
    <section>
      <SectionHeader as="h3" className="mb-1">
        O que aumenta agora
      </SectionHeader>
      {view.bonuses.length > 0 && (
        <dl className="mb-1 flex flex-col gap-0.5">
          {view.bonuses.map((b) => (
            <BonusRow key={b.label} {...b} />
          ))}
          {view.total && <BonusRow label="Tudo junto" value={view.total} strong />}
        </dl>
      )}
      <p className="text-ds-xs text-muted">
        {view.nextBonus ?? 'É o maior bônus por pessoas na call.'}
      </p>
    </section>
  )
}

function GroupTable({ rows }: { rows: VoiceXpView['groupTable'] }): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-0.5">
      {rows.map((row) => (
        <li
          key={row.people}
          aria-current={row.current ? 'true' : undefined}
          className={`flex justify-between gap-3 rounded px-1.5 py-0.5 ${
            row.current ? 'bg-brand/15 font-semibold text-strong' : ''
          }`}
        >
          <span>{row.people}</span>
          <span className="tabular-nums">{row.value}</span>
        </li>
      ))}
    </ul>
  )
}

/** O cartão em camadas: o essencial aberto, as tabelas nas dobras. */
export function VoiceXpExplainView({ view }: { view: VoiceXpView }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 text-ds-sm text-normal">
      <Status status={view.status} />
      <div>
        <p>{view.remaining}</p>
        <p className="text-ds-xs text-muted">{view.voiceTime}</p>
      </div>
      <section>
        <SectionHeader as="h3" className="mb-1">
          Como ganhar
        </SectionHeader>
        <p>{VOICE_XP_HOW}</p>
        <p className="mt-1">{CHAT_XP_HOW}</p>
      </section>
      <Bonuses view={view} />
      <section>
        <SectionHeader as="h3" className="mb-1">
          O que faz parar
        </SectionHeader>
        <ul className="flex list-disc flex-col gap-0.5 pl-4">
          {VOICE_XP_STOPS.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p className="mt-1 text-ds-xs text-muted">{VOICE_XP_PARTIAL_MINUTE}</p>
      </section>
      <div>
        <Fold title="Bônus por pessoas na call">
          <GroupTable rows={view.groupTable} />
          <p className="mt-1.5 text-ds-xs text-muted">{VOICE_XP_GROUP_NOTE}</p>
        </Fold>
        <Fold title="Mais detalhes">
          <div className="flex flex-col gap-1.5 text-ds-xs text-secondary">
            <p>{VOICE_XP_LISTENER_NOTE}</p>
            <p>{view.levelCost}</p>
          </div>
        </Fold>
      </div>
    </div>
  )
}

/** Como funciona o XP de voz e o que está acontecendo com o seu agora. */
function VoiceXpExplain({
  me,
  pauseReason
}: {
  me: LevelProgress
  pauseReason: XpPauseReason | null
}): React.JSX.Element {
  return <VoiceXpExplainView view={useVoiceXpView(me, pauseReason)} />
}

export default VoiceXpExplain
