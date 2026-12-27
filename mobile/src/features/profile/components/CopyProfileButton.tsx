import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { commitMe } from '../../auth/store/accountActions'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { copyProfile } from '../api/copyProfile'
import type { ProfileData } from '../lib/profileTypes'

interface CopyProfileButtonProps {
  profile: ProfileData
  /** O cartão mostra o perfil da pessoa neste servidor (sem ele, o global). */
  serverId?: string
}

async function copyFrom(userId: string, serverId?: string): Promise<void> {
  try {
    commitMe(await copyProfile(userId, serverId))
    showToast('Perfil copiado!')
  } catch {
    showToast('Não foi possível copiar o perfil.', 'error')
  }
}

/** "Copiar perfil" embaixo do cartão de outra pessoa: confirma e troca o meu visual pelo dela. */
export function CopyProfileButton({ profile, serverId }: CopyProfileButtonProps) {
  const [asking, setAsking] = useState(false)
  const name = serverId ? profile.display_name : friendName(profile, friendNicknames())
  return (
    <View style={styles.box}>
      <Button title="Copiar perfil" variant="secondary" onPress={() => setAsking(true)} />
      {asking ? (
        <ConfirmSheet
          title={`Copiar o perfil de ${name}?`}
          confirmLabel="Copiar perfil"
          tone="primary"
          onConfirm={() => copyFrom(profile.id, serverId)}
          onClose={() => setAsking(false)}
        >
          {`A faixa, a moldura, a cor do banner, o tema do perfil e o estilo do nome de ${name} entram no lugar dos seus. Seu nome, sua foto e seu banner continuam os mesmos.`}
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({ box: { width: '100%', maxWidth: 480, alignSelf: 'center' } })
