import { useId, useState } from 'react'
import type { InputHTMLAttributes } from 'react'
import { AlertCircleIcon, CheckIcon, EyeIcon, EyeOffIcon } from '../../../shared/ui/icons'
import IconButton from '../../../shared/ui/IconButton'
import { authInputClass, avatarFor } from '../lib/authScene'

/** Título das telas de conta, com a faixa de luz sob uma palavra. */
export function AuthTitle({
  before,
  mark,
  after = '',
  sub,
  center = false
}: {
  before: string
  mark: string
  after?: string
  sub?: React.ReactNode
  center?: boolean
}): React.JSX.Element {
  return (
    <div className={center ? 'text-center' : ''}>
      {/* design-allow: título de marca, no peso da landing (aprovado no protótipo) */}
      <h1 className="text-ds-xl font-bold tracking-tight text-balance text-strong sm:text-[1.875rem] sm:leading-tight">
        {before}
        <span className="auth-mark">{mark}</span>
        {after}
      </h1>
      {sub && <p className="mt-2 text-ds-md text-secondary">{sub}</p>}
    </div>
  )
}

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string | null
  /** Marca o campo como errado sem texto próprio (o aviso fica no cartão). */
  invalid?: boolean
  help?: string
  /** Campo de senha com o olho de mostrar/esconder. */
  reveal?: boolean
  /** Texto fixo antes do valor (ex.: "@" do nome de usuário). */
  prefix?: string
  /** Algo ao lado do rótulo (ex.: "Esqueci a senha"). */
  aside?: React.ReactNode
  /** Abaixo do campo, antes da ajuda (ex.: força da senha). */
  below?: React.ReactNode
}

/** Olho que mostra/esconde a senha. */
function RevealButton({
  shown,
  toggle
}: {
  shown: boolean
  toggle: () => void
}): React.JSX.Element {
  return (
    <IconButton
      icon={shown ? EyeOffIcon : EyeIcon}
      label={shown ? 'Esconder senha' : 'Mostrar senha'}
      size="sm"
      onClick={toggle}
      className="absolute top-1/2 right-1.5 -translate-y-1/2"
    />
  )
}

/** Texto embaixo do campo: o erro, se houver, senão a ajuda. */
function FieldNote({
  id,
  error,
  help
}: {
  id: string
  error?: string | null
  help?: string
}): React.JSX.Element | null {
  if (!error && !help) return null
  return (
    <p id={id} className={`text-ds-sm ${error ? 'text-danger' : 'text-muted'}`}>
      {error || help}
    </p>
  )
}

/** Campo das telas de conta: rótulo, ajuda e erro embaixo, olho na senha. */
export function AuthField({
  label,
  error,
  invalid = false,
  help,
  reveal = false,
  prefix,
  aside,
  below,
  type = 'text',
  id,
  ...input
}: AuthFieldProps): React.JSX.Element {
  const autoId = useId()
  const inputId = id ?? autoId
  const noteId = `${inputId}-nota`
  const [shown, setShown] = useState(false)
  const bad = Boolean(error) || invalid
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-ds-sm font-semibold text-secondary">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        {prefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ds-md font-semibold text-muted"
          >
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          type={shown ? 'text' : type}
          aria-invalid={bad || undefined}
          aria-describedby={error || help ? noteId : undefined}
          className={authInputClass(Boolean(prefix), reveal, bad)}
          {...input}
        />
        {reveal && <RevealButton shown={shown} toggle={() => setShown((v) => !v)} />}
      </div>
      {below}
      <FieldNote id={noteId} error={error} help={help} />
    </div>
  )
}

const BANNER = {
  error: { role: 'alert', Icon: AlertCircleIcon, cls: 'border-danger/40 bg-danger/10 text-danger' },
  success: { role: 'status', Icon: CheckIcon, cls: 'border-success/40 bg-success/10 text-success' }
} as const

/** Aviso dentro do cartão: erro (vermelho) ou sucesso (verde). */
export function AuthBanner({
  tone,
  children
}: {
  tone: keyof typeof BANNER
  children: React.ReactNode
}): React.JSX.Element {
  const { role, Icon, cls } = BANNER[tone]
  return (
    <div
      role={role}
      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-ds-sm ${cls}`}
    >
      <Icon size={16} className="mt-px shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

// Cor de cada nível de força: dado (a barrinha), da paleta da landing.
const STRENGTH_COLORS = ['', '#ff8f88', '#fcb529', '#c9b2ff', '#5eb479']

/** Barrinha da força da senha (não bloqueia nada). */
export function PasswordStrength({
  level,
  label
}: {
  level: number
  label: string
}): React.JSX.Element | null {
  if (level === 0) return null
  const color = STRENGTH_COLORS[level]
  return (
    <div className="flex items-center gap-2.5" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="h-1.5 flex-1 rounded-full bg-fg/15 transition-colors"
            style={i <= level ? { background: color } : undefined}
          />
        ))}
      </div>
      <span className="w-18 text-right text-ds-sm font-bold" style={{ color }}>
        {label}
      </span>
    </div>
  )
}

const STEPS = ['Você', 'Acesso', 'Seu dia']

/** Varal de luzinhas do cadastro: cada passo feito fica aceso. */
export function StepLights({ step }: { step: 1 | 2 | 3 }): React.JSX.Element {
  return (
    <ol aria-label={`Passo ${step} de 3`} className="flex items-center gap-4">
      {STEPS.map((label, i) => {
        const n = i + 1
        const on = n <= step
        return (
          <li
            key={label}
            aria-current={n === step ? 'step' : undefined}
            className={`flex items-center gap-1.5 text-ds-sm font-semibold ${
              n === step ? 'text-strong' : on ? 'text-secondary' : 'text-faint'
            }`}
          >
            <span
              className={`auth-step-bulb ${on ? 'is-on' : ''} ${n === step ? 'is-current' : ''}`}
            />
            {label}
          </li>
        )
      })}
    </ol>
  )
}

/** Avatar provisório: inicial do nome num degradê da landing. */
export function AuthAvatar({
  name,
  size = 'md'
}: {
  name: string
  size?: 'md' | 'lg'
}): React.JSX.Element {
  const { initial, gradient } = avatarFor(name)
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center rounded-full font-bold text-white ${
        size === 'lg' ? 'auth-avatar-lit size-22 text-ds-xxl' : 'size-10 text-ds-lg'
      }`}
      style={{ background: gradient }}
    >
      {initial}
    </span>
  )
}

/** Prévia ao vivo: como a pessoa vai aparecer numa mensagem do chat. */
export function ChatPreview({
  name,
  username
}: {
  name: string
  username: string
}): React.JSX.Element {
  const shown = name.trim() || 'Seu nome'
  const user = (username.trim() || 'usuario').toLowerCase()
  return (
    <div className="flex flex-col gap-2">
      <span className="text-ds-sm font-semibold text-secondary">Assim você aparece no chat</span>
      {/* A prévia usa as cores do app (fora da noite): é o chat de verdade. */}
      <div
        data-theme="discord-dark"
        className="flex items-start gap-3 rounded-lg border border-subtle bg-primary px-3.5 py-3"
      >
        <AuthAvatar name={name} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <b className="truncate text-ds-md text-strong">{shown}</b>
            <span className="text-ds-xs text-faint">@{user} · hoje às 21:04</span>
          </div>
          <span className="text-ds-md text-normal">cheguei, gente!</span>
        </div>
      </div>
    </div>
  )
}

/** Três bolinhas pulando: carregando. */
export function LoadingDots(): React.JSX.Element {
  return (
    <div aria-hidden="true" className="flex gap-2">
      <span className="auth-dot" />
      <span className="auth-dot" style={{ animationDelay: '.15s' }} />
      <span className="auth-dot" style={{ animationDelay: '.3s' }} />
    </div>
  )
}
