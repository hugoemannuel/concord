import { useRef } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { profileSoundUrl, type ProfileSoundKind } from '../../call/lib/profileSound'
import { previewProfileSound } from '../../call/lib/profileSoundStart'
import { PROFILE_SOUND_ACCEPT, profileSoundStatus } from '../lib/profileSoundFile'
import { profileSoundStores } from '../store/profileSoundStore'

const primary =
  'min-h-10 cursor-pointer rounded-md bg-brand px-4 py-2 text-ds-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50'
const secondary =
  'min-h-10 cursor-pointer rounded-md bg-fg/10 px-4 py-2 text-ds-sm font-medium text-strong transition-colors hover:bg-fg/15 disabled:cursor-not-allowed disabled:opacity-50'

/** Os textos de cada som: quando ele toca e o nome do campo de arquivo. */
const TEXT: Record<ProfileSoundKind, { when: string; fileLabel: string }> = {
  entrance: {
    when: 'Toca para quem já está na call quando você entra.',
    fileLabel: 'Arquivo do som de entrada'
  },
  exit: {
    when: 'Toca para quem continua na call quando você sai.',
    fileLabel: 'Arquivo do som de saída'
  },
  live: {
    when: 'Toca para quem está na call quando você abre uma live.',
    fileLabel: 'Arquivo do som da live'
  }
}

/**
 * Configurações → Perfis → um som do perfil (no modal dele): o som que toca
 * para os outros na call. Cada botão já salva.
 */
function ProfileSoundSettings({ kind }: { kind: ProfileSoundKind }): React.JSX.Element {
  const store = profileSoundStores[kind]
  const url = useAuthStore((s) => (s.user ? profileSoundUrl(kind, s.user) : null))
  const busy = store((s) => s.busy)
  const error = store((s) => s.error)
  const pick = store((s) => s.pick)
  const remove = store((s) => s.remove)
  const input = useRef<HTMLInputElement>(null)
  const status = profileSoundStatus(busy, url)

  return (
    <div>
      <p className="text-ds-sm text-muted">
        {TEXT[kind].when} Um áudio de até 5 segundos (MP3, WAV, OGG, M4A ou WebM, até 2 MB).
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={primary}
          disabled={busy !== null}
          onClick={() => input.current?.click()}
        >
          {url ? 'Trocar som' : 'Escolher som'}
        </button>
        <button type="button" className={secondary} onClick={() => previewProfileSound(kind, url)}>
          Ouvir
        </button>
        {url && (
          <button
            type="button"
            className={secondary}
            disabled={busy !== null}
            onClick={() => void remove()}
          >
            Usar o som padrão
          </button>
        )}
      </div>
      <p className="mt-2 text-ds-xs text-faint" aria-live="polite">
        {status}
      </p>
      {error && <p className="mt-1 text-ds-xs text-danger">{error}</p>}
      <input
        ref={input}
        type="file"
        accept={PROFILE_SOUND_ACCEPT}
        className="hidden"
        aria-label={TEXT[kind].fileLabel}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void pick(file)
        }}
      />
    </div>
  )
}

export default ProfileSoundSettings
