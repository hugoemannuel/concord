import Button from '../../../shared/ui/Button'
import { Toggle } from '../../settings/components/Toggle'
import { dismissSeasonalTheme, useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../lib/natalSeason'
import { useNatalPrefsStore } from '../store/natalPrefsStore'

export const NATAL_SOUNDS_TITLE = 'Sons de Natal'
export const NATAL_SOUNDS_DESCRIPTION =
  'Troca os sons padrão por sinos e guizos. Quem escolheu outro pacote ou som próprio continua com o seu.'

interface ViewProps {
  /** Ligado pela temporada (por cima do tema da pessoa), não escolhido à mão. */
  seasonal: boolean
  snow: boolean
  sounds: boolean
  fun: boolean
  onSnow: () => void
  onSounds: () => void
  onFun: () => void
  onRestore: () => void
}

/** As opções do tema de Natal (puro, para testar sem os stores). */
export function NatalOptionsView({
  seasonal,
  snow,
  sounds,
  fun,
  onSnow,
  onSounds,
  onFun,
  onRestore
}: ViewProps): React.JSX.Element {
  return (
    <section aria-labelledby="natal-options-title" className="rounded-xl border border-subtle bg-fg/5 p-4">
      <h3 id="natal-options-title" className="mb-3 text-ds-sm font-semibold text-strong">
        Tema de Natal
      </h3>
      <div className="flex flex-col gap-4">
        <Toggle title="Neve caindo" description="Flocos de neve por cima do app." checked={snow} onChange={onSnow} />
        <Toggle
          title="Papai Noel e presentes"
          description="O trenó passa e presentes caem de vez em quando. Clique num presente para estourar."
          checked={fun}
          onChange={onFun}
        />
        <Toggle
          title={NATAL_SOUNDS_TITLE}
          description={NATAL_SOUNDS_DESCRIPTION}
          checked={sounds}
          onChange={onSounds}
        />
        {seasonal && (
          <div className="flex flex-col gap-3 border-t border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-ds-sm text-muted">
              Ligado automaticamente até 5 de janeiro. Depois disso, seu tema de antes volta sozinho.
            </p>
            <Button variant="secondary" className="w-full shrink-0 sm:w-auto" onClick={onRestore}>
              Voltar para o meu tema
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}

/**
 * Configurações → Aparência: aparece só com o tema de Natal em vigor (pela
 * temporada ou escolhido à mão).
 */
export function NatalOptions(): React.JSX.Element | null {
  const natal = useThemeStore((s) => s.theme === NATAL_THEME_ID)
  const seasonal = useThemeStore((s) => s.seasonal)
  const { snow, sounds, fun, setSnow, setSounds, setFun } = useNatalPrefsStore()
  if (!natal) return null
  return (
    <NatalOptionsView
      seasonal={seasonal}
      snow={snow}
      sounds={sounds}
      fun={fun}
      onSnow={() => setSnow(!snow)}
      onSounds={() => setSounds(!sounds)}
      onFun={() => setFun(!fun)}
      onRestore={dismissSeasonalTheme}
    />
  )
}
