import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { ArrowLeftIcon, EnvelopeIcon } from '../../../shared/ui/icons'
import BirthdayFields from '../../profile/components/BirthdayFields'
import { SignupConsent } from '../../legal/components/LegalLinks'
import {
  passwordStrength,
  strengthLabel,
  type FieldErrors,
  type RegisterField,
  type RegisterValues
} from '../lib/authForms'
import type { Step } from '../hooks/useRegisterSteps'
import {
  AuthAvatar,
  AuthField,
  AuthTitle,
  ChatPreview,
  PasswordStrength,
  StepLights
} from './AuthParts'

export interface StepProps {
  values: RegisterValues
  errors: FieldErrors<RegisterField>
  set: <K extends keyof RegisterValues>(field: K, value: RegisterValues[K]) => void
}

/** Passo 1: nome de exibição e de usuário, com a prévia no chat. */
export function StepYou({ values, errors, set }: StepProps): React.JSX.Element {
  return (
    <>
      <AuthTitle
        before="Como a turma vai te "
        mark="chamar"
        after="?"
        sub="Dá pra mudar tudo isso depois."
      />
      <AuthField
        label="Nome de exibição"
        name="display_name"
        autoComplete="nickname"
        value={values.displayName}
        error={errors.displayName}
        help="Aparece nas mensagens e na call."
        onChange={(e) => set('displayName', e.target.value)}
        autoFocus
      />
      <AuthField
        label="Nome de usuário"
        name="username"
        prefix="@"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={values.username}
        error={errors.username}
        help="Letras, números ou _. É por ele que te acham."
        onChange={(e) => set('username', e.target.value)}
      />
      <ChatPreview name={values.displayName} username={values.username} />
    </>
  )
}

/** Passo 2: e-mail e senha (sem confirmação: o olho mostra a senha). */
export function StepAccess({ values, errors, set }: StepProps): React.JSX.Element {
  const level = passwordStrength(values.password)
  return (
    <>
      <AuthTitle
        before="Agora, pra você "
        mark="entrar"
        after=" depois"
        sub="A gente manda um link pra confirmar seu e-mail."
      />
      <AuthField
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        value={values.email}
        error={errors.email}
        onChange={(e) => set('email', e.target.value)}
        autoFocus
      />
      <AuthField
        label="Senha"
        name="new-password"
        type="password"
        reveal
        autoComplete="new-password"
        value={values.password}
        error={errors.password}
        help="8 caracteres ou mais. Misturar letras, números e símbolos deixa ela forte."
        below={<PasswordStrength level={level} label={strengthLabel(level)} />}
        onChange={(e) => set('password', e.target.value)}
      />
    </>
  )
}

/** Passo 3: aniversário (opcional) e o aceite dos termos. */
export function StepBirthday({ values, errors, set }: StepProps): React.JSX.Element {
  return (
    <>
      <AuthTitle
        before="Quando é seu "
        mark="aniversário"
        after="?"
        sub="Opcional. No seu dia a Salinha te dá parabéns, e a idade só você vê."
      />
      <BirthdayFields
        label="Data de aniversário"
        value={values.birthday}
        onChange={(birthday) => set('birthday', birthday)}
      />
      {errors.birthday && <p className="text-ds-sm text-danger">{errors.birthday}</p>}
      <SignupConsent />
    </>
  )
}

/** Conta criada: "Luz acesa", o e-mail a confirmar e o botão de entrar. */
export function RegisterDone({
  name,
  email,
  inviteName,
  entering,
  onEnter
}: {
  name: string
  email: string
  inviteName: string | null
  entering: boolean
  onEnter: () => void
}): React.JSX.Element {
  return (
    <div className="auth-screen flex flex-1 flex-col gap-4.5">
      <div className="flex justify-center pt-2">
        <AuthAvatar name={name} size="lg" />
      </div>
      <AuthTitle
        before="Luz acesa, "
        mark={name.trim()}
        after="!"
        sub="Sua conta tá pronta."
        center
      />
      <div className="flex items-start gap-3 rounded-lg border border-normal bg-surface p-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--text-link)] text-[var(--bg-floating)]">
          <EnvelopeIcon size={20} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <b className="text-ds-md text-strong">Falta confirmar seu e-mail</b>
          <p className="text-ds-sm text-muted">
            Mandamos um link pra <b className="break-all text-strong">{email.trim()}</b>.{' '}
            {inviteName
              ? `Confirme pra entrar em ${inviteName}.`
              : 'Confirme pra entrar em servidores e mandar convites.'}
          </p>
        </div>
      </div>
      <div className="mt-auto pt-1">
        <Button variant="lamp" size="lg" className="w-full" onClick={onEnter} loading={entering}>
          Abrir a Salinha
        </Button>
      </div>
    </div>
  )
}

/** Seta de voltar para uma rota (login), no mesmo tamanho do IconButton. */
export function BackLink({ to, label }: { to: string; label: string }): React.JSX.Element {
  return (
    <Link
      to={to}
      aria-label={label}
      className="focus-ring grid size-10 place-items-center rounded-md text-interactive-normal hover:bg-fg/10 hover:text-interactive-hover sm:size-8"
    >
      <ArrowLeftIcon size={20} />
    </Link>
  )
}

/** Topo do cadastro: voltar (ao login no passo 1) e o varal de luzinhas. */
export function RegisterHeader({
  step,
  loginPath,
  onBack
}: {
  step: Step
  loginPath: string
  onBack: () => void
}): React.JSX.Element {
  return (
    <div className="-mt-2 -ml-2.5 flex min-h-10 items-center gap-2">
      {step > 1 ? (
        <IconButton icon={ArrowLeftIcon} label="Voltar" onClick={onBack} />
      ) : (
        <BackLink to={loginPath} label="Voltar para o login" />
      )}
      <StepLights step={step} />
    </div>
  )
}

const SUBMIT_LABEL: Record<Step, string> = { 1: 'Continuar', 2: 'Continuar', 3: 'Criar conta' }

/** Rodapé do cadastro: continuar/criar, pular o aniversário e o "já tem conta". */
export function RegisterActions({
  step,
  loading,
  loginPath,
  onSkip
}: {
  step: Step
  loading: boolean
  loginPath: string
  onSkip: () => void
}): React.JSX.Element {
  return (
    <div className="mt-auto flex flex-col gap-3 pt-1">
      <Button type="submit" variant="lamp" size="lg" className="w-full" loading={loading}>
        {SUBMIT_LABEL[step]}
      </Button>
      {step === 3 && (
        <Button
          type="button"
          variant="ghost"
          className="self-center"
          disabled={loading}
          onClick={onSkip}
        >
          Pular e criar sem aniversário
        </Button>
      )}
      {step === 1 && (
        <p className="text-center text-ds-sm text-muted">
          Já tem conta?{' '}
          <Link to={loginPath} className="font-semibold text-link underline underline-offset-3">
            Entrar
          </Link>
        </p>
      )}
    </div>
  )
}
