import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { noteMusicSaveError, type NoteMusic } from '../lib/noteMusic'
import type { NoteMusicTarget } from '../lib/target'
import { NoteMusicPlayer } from './NoteMusicPlayer'
import { NoteMusicSheet } from './NoteMusicSheet'

interface NoteMusicRowProps {
  music?: NoteMusic | null
  disabled?: boolean
  /** De qual nota é a música, com o texto que está na tela. */
  target: NoteMusicTarget
  /** Salvou uma música nova. */
  onSaved?: () => void
}

/** A música dentro do editor da nota: adicionar, ouvir, trocar ou tirar. */
export function NoteMusicRow({ music, disabled = false, target, onSaved }: NoteMusicRowProps) {
  const [picking, setPicking] = useState<NoteMusicTarget | null>(null)
  const [removing, setRemoving] = useState(false)

  const remove = async (): Promise<void> => {
    setRemoving(true)
    try {
      await target.remove()
    } catch (err) {
      showToast(noteMusicSaveError(err), 'error')
    } finally {
      setRemoving(false)
    }
  }
  const close = (): void => setPicking(null)

  return (
    <View style={styles.wrap}>
      {music ? <NoteMusicPlayer music={music} /> : null}
      <View style={styles.actions}>
        <Button title={music ? 'Trocar música' : 'Adicionar música'} variant="secondary" disabled={disabled || removing} onPress={() => setPicking(target)} />
        {music ? <Button title="Tirar a música" variant="secondary" loading={removing} disabled={disabled} onPress={() => void remove()} /> : null}
      </View>
      {picking ? <NoteMusicSheet target={{ ...picking, save: (...args) => picking.save(...args).then(onSaved) }} onClose={close} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }
})
