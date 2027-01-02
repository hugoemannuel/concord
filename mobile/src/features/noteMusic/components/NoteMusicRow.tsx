import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { noteMusicSaveError, type NoteMusic } from '../lib/noteMusic'
import { NoteMusicPlayer } from './NoteMusicPlayer'

interface NoteMusicRowProps {
  music?: NoteMusic | null
  disabled?: boolean
  onPick: () => void
  onRemove: () => Promise<void>
}

/** A música dentro do editor da nota: adicionar, ouvir, trocar ou tirar. Quem abre a folha é quem mostra a linha. */
export function NoteMusicRow({ music, disabled = false, onPick, onRemove }: NoteMusicRowProps) {
  const [removing, setRemoving] = useState(false)

  const remove = async (): Promise<void> => {
    setRemoving(true)
    try {
      await onRemove()
    } catch (err) {
      showToast(noteMusicSaveError(err), 'error')
    } finally {
      setRemoving(false)
    }
  }

  return (
    <View style={styles.wrap}>
      {music ? <NoteMusicPlayer music={music} /> : null}
      <View style={styles.actions}>
        <Button title={music ? 'Trocar música' : 'Adicionar música'} variant="secondary" disabled={disabled || removing} onPress={onPick} />
        {music ? <Button title="Tirar a música" variant="secondary" loading={removing} disabled={disabled} onPress={() => void remove()} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }
})
