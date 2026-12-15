import { useInBackground } from '../../../shared/store/windowActivityStore'
import { selectDraft, useThemeEditorStore } from '../../appearance/store/themeEditorStore'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../lib/natalSeason'
import { useNatalPrefsStore } from '../store/natalPrefsStore'
import { LightString } from './LightString'
import { Snowfall } from './Snowfall'

/** Os enfeites, dado o que vale agora (puro, para testar sem os stores). */
export function SeasonalDecorView({
  natal,
  snow,
  paused
}: {
  natal: boolean
  snow: boolean
  paused: boolean
}): React.JSX.Element | null {
  if (!natal) return null
  return (
    <>
      <LightString paused={paused} />
      {snow && <Snowfall paused={paused} />}
    </>
  )
}

/**
 * Enfeites do tema de Natal por cima do app (montado no App, só na janela
 * principal): pisca-pisca no topo e neve caindo. Fora do tema de Natal, ou com
 * o editor de tema mostrando um rascunho, não desenha nada. O visitante de uma
 * call não tem a Aparência para desligar a neve, então fica sem ela.
 */
export function SeasonalDecor(): React.JSX.Element | null {
  const natal = useThemeStore((s) => s.theme === NATAL_THEME_ID)
  const editing = useThemeEditorStore((s) => selectDraft(s) !== null)
  const snow = useNatalPrefsStore((s) => s.snow)
  const visitor = useGuestSessionStore((s) => s.anonymous)
  const paused = useInBackground()
  return <SeasonalDecorView natal={natal && !editing} snow={snow && !visitor} paused={paused} />
}
