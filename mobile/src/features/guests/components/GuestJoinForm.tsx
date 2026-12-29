import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import type { GuestPreview } from '../api/guestInvites'
import { useGuestJoin } from '../hooks/useGuestJoin'
import { GUEST_COPY, joinButtonLabel } from '../lib/guestCopy'
import { GuestCard, GuestText } from './GuestCard'

/** Sem conta: quem convidou, para onde, o nome e o botão de entrar. Embaixo, entrar com a conta. */
export function GuestJoinForm({ token, preview, onSignIn }: { token: string; preview: GuestPreview; onSignIn: () => void }) {
  const { joining, error, join } = useGuestJoin(token)
  const [name, setName] = useState('')
  const submit = (): void => void join(name)
  return (
    <GuestCard title={GUEST_COPY.landingTitle(preview.inviter_name)}>
      <GuestText>{GUEST_COPY.landingPlace(preview.channel_name, preview.server_name)}</GuestText>
      <GuestText>{GUEST_COPY.landingRules}</GuestText>
      <GuestText>{GUEST_COPY.landingPerms(preview.can_speak, preview.can_stream)}</GuestText>
      <Input label={GUEST_COPY.nameLabel} placeholder={GUEST_COPY.namePlaceholder} value={name} onChangeText={setName} maxLength={32} autoComplete="nickname" returnKeyType="go" onSubmitEditing={submit} error={error} />
      <GuestText>{GUEST_COPY.nameHint}</GuestText>
      <Button title={joinButtonLabel(joining)} onPress={submit} disabled={joining} />
      <Button title={GUEST_COPY.haveAccount} variant="secondary" onPress={onSignIn} disabled={joining} />
    </GuestCard>
  )
}
