import { DEFAULT_PACK_ID } from '../../appsounds/lib/packs'
import { Toggle } from '../../settings/components/Toggle'
import { useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../lib/natalSeason'
import { useNatalPrefsStore } from '../store/natalPrefsStore'
import { NATAL_SOUNDS_DESCRIPTION, NATAL_SOUNDS_TITLE } from './NatalOptions'

interface ViewProps {
  /** O tema de Natal está em vigor. */
  natal: boolean
  /** A pessoa está no pacote padrão (o único que o Natal troca). */
  defaultPack: boolean
  sounds: boolean
  onSounds: () => void
}

/** O aviso em si (puro, para testar sem os stores). */
export function NatalSoundsNoticeView({ natal, defaultPack, sounds, onSounds }: ViewProps): React.JSX.Element | null {
  if (!natal || !defaultPack) return null
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-subtle bg-fg/5 p-3">
      {sounds && (
        <p className="text-ds-sm text-secondary">
          Com o tema de Natal, o pacote Padrão Salinha toca os sons natalinos.
        </p>
      )}
      <Toggle title={NATAL_SOUNDS_TITLE} description={NATAL_SOUNDS_DESCRIPTION} checked={sounds} onChange={onSounds} />
    </div>
  )
}

/**
 * Configurações → Notificações → Sons: explica por que o pacote padrão está
 * tocando sinos (tema de Natal) e deixa desligar ali mesmo.
 */
export function NatalSoundsNotice({ pack }: { pack: string }): React.JSX.Element | null {
  const natal = useThemeStore((s) => s.theme === NATAL_THEME_ID)
  const sounds = useNatalPrefsStore((s) => s.sounds)
  const setSounds = useNatalPrefsStore((s) => s.setSounds)
  return (
    <NatalSoundsNoticeView
      natal={natal}
      defaultPack={pack === DEFAULT_PACK_ID}
      sounds={sounds}
      onSounds={() => setSounds(!sounds)}
    />
  )
}
