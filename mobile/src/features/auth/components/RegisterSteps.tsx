import { StyleSheet, Text, View } from 'react-native'
import { night } from '../../../shared/theme/tokens'
import { SignupConsent } from '../../legal/components/LegalLinks'
import { passwordStrength, strengthLabel, type FieldErrors, type RegisterField, type RegisterValues } from '../lib/authForms'
import type { RegisterSteps } from '../hooks/useRegisterSteps'
import { NightBirthday } from './NightBirthday'
import { NightButton, NightField } from './NightControls'
import { ChatPreview, NightAvatar, NightBanner, NightTitle, StrengthBar } from './NightParts'

export interface StepProps {
  values: RegisterValues
  errors: FieldErrors<RegisterField>
  set: RegisterSteps['set']
}

/** Passo 1: nome de exibição e de usuário, com a prévia no chat. */
export function StepYou({ values, errors, set }: StepProps) {
  return (
    <>
      <NightTitle before="Como a turma vai te " mark="chamar" after="?" sub="Dá pra mudar tudo isso depois." />
      <NightField
        label="Nome de exibição"
        value={values.displayName}
        onChangeText={(t) => set('displayName', t)}
        error={errors.displayName}
        help="Aparece nas mensagens e na call."
        autoComplete="nickname"
      />
      <NightField
        label="Nome de usuário"
        prefix="@"
        value={values.username}
        onChangeText={(t) => set('username', t)}
        error={errors.username}
        help="Letras, números ou _. É por ele que te acham."
        autoCapitalize="none"
        autoComplete="username-new"
        autoCorrect={false}
      />
      <ChatPreview name={values.displayName} username={values.username} />
    </>
  )
}

/** Passo 2: e-mail e senha (sem confirmação: o olho mostra a senha). */
export function StepAccess({ values, errors, set }: StepProps) {
  const level = passwordStrength(values.password)
  return (
    <>
      <NightTitle
        before="Agora, pra você "
        mark="entrar"
        after=" depois"
        sub="A gente manda um link pra confirmar seu e-mail."
      />
      <NightField
        label="E-mail"
        value={values.email}
        onChangeText={(t) => set('email', t)}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
      />
      <NightField
        label="Senha"
        value={values.password}
        onChangeText={(t) => set('password', t)}
        error={errors.password}
        reveal
        help="8 caracteres ou mais. Misturar letras, números e símbolos deixa ela forte."
        below={<StrengthBar level={level} label={strengthLabel(level)} />}
        autoComplete="new-password"
      />
    </>
  )
}

/** Passo 3: aniversário (opcional) e o aceite dos termos. */
export function StepBirthday({ values, errors, set }: StepProps) {
  return (
    <>
      <NightTitle
        before="Quando é seu "
        mark="aniversário"
        after="?"
        sub="Opcional. No seu dia a Salinha te dá parabéns, e a idade só você vê."
      />
      <NightBirthday value={values.birthday} onChange={(b) => set('birthday', b)} />
      {errors.birthday ? <NightBanner tone="error" message={errors.birthday} /> : null}
      <SignupConsent />
    </>
  )
}

/** Conta criada: "Luz acesa", o e-mail a confirmar e o botão de entrar. */
export function RegisterDone({ r }: { r: RegisterSteps }) {
  return (
    <>
      <View style={styles.center}>
        <NightAvatar name={r.values.displayName} big />
      </View>
      <NightTitle before="Luz acesa, " mark={r.values.displayName.trim()} after="!" sub="Sua conta tá pronta." />
      <View style={styles.mailBox}>
        <Text style={styles.mailTitle}>Falta confirmar seu e-mail</Text>
        <Text style={styles.mailText}>
          Mandamos um link pra <Text style={styles.mailStrong}>{r.values.email.trim()}</Text>. Confirme pra entrar em
          servidores e mandar convites.
        </Text>
      </View>
      {r.failure ? <NightBanner tone="error" message={r.failure} /> : null}
      <NightButton title="Abrir a Salinha" onPress={() => void r.enter()} loading={r.loading} />
    </>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingTop: 4 },
  mailBox: { gap: 4, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: night.line, backgroundColor: night.surface },
  mailTitle: { color: night.text, fontSize: 16, fontWeight: '700' },
  mailText: { color: night.muted, fontSize: 14, lineHeight: 20 },
  mailStrong: { color: night.text, fontWeight: '700' }
})
