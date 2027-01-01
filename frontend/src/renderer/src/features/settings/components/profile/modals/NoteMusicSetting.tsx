import { useState } from 'react'
import type { User } from '../../../../auth/store/authStore'
import NoteMusicModal from '../../../../noteMusic/components/NoteMusicModal'
import NoteMusicRow from '../../../../noteMusic/components/NoteMusicRow'
import { globalNoteMusic, type NoteMusicTarget } from '../../../../noteMusic/lib/target'
import { Field } from '../ProfileField'

/** De onde sai a música da nota: a do perfil global ou a de um servidor. */
export type NoteMusicSource = (text: string) => NoteMusicTarget

/** Configurações → Perfis → Nota: a música. Adicionar, trocar e tirar salvam na hora. */
export default function NoteMusicSetting({
  user,
  source
}: {
  user: User
  source?: NoteMusicSource
}): React.JSX.Element {
  const [target, setTarget] = useState<NoteMusicTarget | null>(null)
  const text = user.status_text ?? ''
  const current = (): NoteMusicTarget => (source ? source(text) : globalNoteMusic(text, text))
  return (
    <Field label="Música" hint="Toca quando alguém clica no seu balão.">
      <NoteMusicRow
        music={user.note_music}
        onPick={() => setTarget(current())}
        onRemove={() => current().remove()}
      />
      {target && <NoteMusicModal target={target} onClose={() => setTarget(null)} />}
    </Field>
  )
}
