import { useInBackground } from '../../../shared/store/windowActivityStore'
import { selectDraft, useThemeEditorStore } from '../../appearance/store/themeEditorStore'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../lib/natalSeason'
import { useNatalPrefsStore } from '../store/natalPrefsStore'
import { FestiveShow } from './FestiveShow'
import { LightString } from './LightString'
import { Snowfall } from './Snowfall'

/** Os enfeites, dado o que vale agora (puro, para testar sem os stores). */
export function SeasonalDecorView({
  natal,
  snow,
  show,
  paused
}: {
  natal: boolean
  snow: boolean
  /** O trenó que passa e os presentes que caem ("Papai Noel e presentes"). */
  show: boolean
  paused: boolean
}): React.JSX.Element | null {
  if (!natal) return null
  return (
    <>
      <LightString paused={paused} />
      {snow && <Snowfall paused={paused} />}
      {show && <FestiveShow />}
    </>
  )
}

/** O que vale agora, lido dos stores. */
interface DecorState {
  natal: boolean
  /** O editor de tema está mostrando um rascunho. */
  editing: boolean
  snow: boolean
  fun: boolean
  /** Visitante de uma call: não tem a Aparência para desligar nada. */
  visitor: boolean
}

/** O que entra em cena (puro): cada opção desliga a sua parte, e o visitante fica só com o pisca-pisca. */
export function decorScene(s: DecorState): { natal: boolean; snow: boolean; show: boolean } {
  return { natal: s.natal && !s.editing, snow: s.snow && !s.visitor, show: s.fun && !s.visitor }
}

/**
 * Enfeites do tema de Natal por cima do app (montado no App, só na janela
 * principal): pisca-pisca no topo, neve caindo e, de vez em quando, o trenó e os
 * presentes. Fora do tema de Natal, ou com o editor de tema mostrando um
 * rascunho, não desenha nada.
 */
export function SeasonalDecor(): React.JSX.Element | null {
  const natal = useThemeStore((s) => s.theme === NATAL_THEME_ID)
  const editing = useThemeEditorStore((s) => selectDraft(s) !== null)
  const snow = useNatalPrefsStore((s) => s.snow)
  const fun = useNatalPrefsStore((s) => s.fun)
  const visitor = useGuestSessionStore((s) => s.anonymous)
  const paused = useInBackground()
  return <SeasonalDecorView {...decorScene({ natal, editing, snow, fun, visitor })} paused={paused} />
}
