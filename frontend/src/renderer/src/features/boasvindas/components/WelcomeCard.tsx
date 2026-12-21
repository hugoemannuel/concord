import type { ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import { CheckIcon, ForumIcon, HashIcon, VolumeIcon } from '../../../shared/ui/icons'
import type { WelcomeAnswers, WelcomeQuestion } from '../api/boasVindas'
import type { StepButton, WelcomeStep } from '../lib/steps'

export interface WelcomeChannel {
  id: string
  name: string
  type?: string
}

/** O que os passos mostram: o mesmo desenho na tela de quem entra e na prévia do dono. */
export interface WelcomeCardProps {
  step: WelcomeStep
  index: number
  total: number
  message: string
  rules: string[]
  channels: WelcomeChannel[]
  answers: WelcomeAnswers
  onAnswer: (question: WelcomeQuestion, optionId: string) => void
  /** null: as regras só para ler (rever). */
  agreed: boolean | null
  onAgree: (agreed: boolean) => void
  onChannel: (channelId: string) => void
  button: StepButton
  busy: boolean
  onNext: () => void
  /** Sem passo anterior: sem o botão. */
  onBack?: () => void
}

function Heading({ children }: { children: ReactNode }): React.JSX.Element {
  return <h3 className="text-ds-md font-semibold break-words text-strong">{children}</h3>
}

function Rules({ rules, agreed, onAgree }: Pick<WelcomeCardProps, 'rules' | 'agreed' | 'onAgree'>): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <Heading>Regras do servidor</Heading>
      <ol className="flex flex-col gap-2">
        {rules.map((rule, i) => (
          <li key={i} className="flex gap-3 rounded-lg border border-subtle bg-fg/5 px-3 py-2.5 text-ds-sm text-normal">
            <span aria-hidden="true" className="shrink-0 font-semibold tabular-nums text-muted">
              {i + 1}
            </span>
            <span className="min-w-0 whitespace-pre-wrap break-words">{rule}</span>
          </li>
        ))}
      </ol>
      {agreed !== null && (
        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-ds-sm font-medium text-strong">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => onAgree(e.target.checked)}
            className="size-5 shrink-0 cursor-pointer accent-[var(--brand)]"
          />
          Li e aceito as regras
        </label>
      )}
    </div>
  )
}

function OptionRow({
  question,
  option,
  chosen,
  onPick
}: {
  question: WelcomeQuestion
  option: { id: string; text: string }
  chosen: boolean
  onPick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      role={question.multiple ? 'checkbox' : 'radio'}
      aria-checked={chosen}
      onClick={onPick}
      className={`focus-ring flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left text-ds-sm transition-colors ${
        chosen ? 'border-brand bg-brand/15 text-strong' : 'border-subtle bg-fg/5 text-normal hover:bg-fg/10'
      }`}
    >
      <span className="min-w-0 flex-1 break-words">{option.text}</span>
      <span
        aria-hidden="true"
        className={`flex size-5 shrink-0 items-center justify-center border ${question.multiple ? 'rounded' : 'rounded-full'} ${
          chosen ? 'border-brand bg-brand text-white' : 'border-strong'
        }`}
      >
        {chosen && <CheckIcon size={12} />}
      </span>
    </button>
  )
}

/** "Obrigatória · Escolha uma" embaixo da pergunta. */
function questionHint(q: WelcomeQuestion): string {
  return `${q.required ? 'Obrigatória' : 'Opcional'} · ${q.multiple ? 'Escolha quantas quiser' : 'Escolha uma'}`
}

function Question({
  question,
  answers,
  onAnswer
}: { question: WelcomeQuestion } & Pick<WelcomeCardProps, 'answers' | 'onAnswer'>): React.JSX.Element {
  const chosen = answers[question.id] ?? []
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Heading>{question.text}</Heading>
        <p className="mt-0.5 text-ds-xs text-muted">{questionHint(question)}</p>
      </div>
      <div role={question.multiple ? 'group' : 'radiogroup'} aria-label={question.text} className="flex flex-col gap-2">
        {question.options.map((o) => (
          <OptionRow
            key={o.id}
            question={question}
            option={o}
            chosen={chosen.includes(o.id)}
            onPick={() => onAnswer(question, o.id)}
          />
        ))}
      </div>
    </div>
  )
}

const CHANNEL_ICON: Record<string, typeof HashIcon> = { voice: VolumeIcon, forum: ForumIcon }

function Channels({ channels, onChannel }: Pick<WelcomeCardProps, 'channels' | 'onChannel'>): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <Heading>Por onde começar</Heading>
      <ul className="flex flex-col gap-2">
        {channels.map((c) => {
          const Icon = CHANNEL_ICON[c.type ?? 'text'] ?? HashIcon
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onChannel(c.id)}
                className="focus-ring flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border border-subtle bg-fg/5 px-3 py-2 text-left text-ds-sm text-normal transition-colors hover:bg-fg/10"
              >
                <Icon size={20} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function StepBody(p: WelcomeCardProps): React.JSX.Element {
  switch (p.step.kind) {
    case 'message':
      return <p className="whitespace-pre-wrap break-words text-ds-md text-normal">{p.message}</p>
    case 'rules':
      return <Rules rules={p.rules} agreed={p.agreed} onAgree={p.onAgree} />
    case 'question':
      return <Question question={p.step.question} answers={p.answers} onAnswer={p.onAnswer} />
    case 'channels':
      return <Channels channels={p.channels} onChannel={p.onChannel} />
  }
}

export default function WelcomeCard(p: WelcomeCardProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      {p.total > 1 && (
        <p role="status" className="text-ds-xs text-muted">
          Passo {p.index + 1} de {p.total}
        </p>
      )}
      <StepBody {...p} />
      <div className="flex justify-end gap-2">
        {p.onBack && (
          <Button type="button" variant="ghost" onClick={p.onBack} disabled={p.busy}>
            Voltar
          </Button>
        )}
        <Button type="button" onClick={p.onNext} disabled={p.button.disabled} loading={p.busy}>
          {p.button.label}
        </Button>
      </div>
    </div>
  )
}
