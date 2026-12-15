import { useThemeStore } from '../../settings/store/themeStore'
import { NATAL_THEME_ID } from '../lib/natalSeason'

/** O desenho do gorro (puro): quem decide se ele aparece é quem o usa. */
export function SantaHatArt({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    // design-allow: enfeite do tema de Natal (desenho próprio, não é ícone de UI)
    <svg aria-hidden="true" viewBox="0 0 32 28" className={`natal-hat pointer-events-none ${className}`}>
      <path
        className="natal-hat-red"
        d="M5 20C6 9 13 3 21 4c5 1 8 5 8 10-2-3-5-4-8-3 2 3 3 6 3 9Z"
      />
      <rect className="natal-hat-white" x="2.5" y="18.5" width="24" height="6.5" rx="3.25" />
      <circle className="natal-hat-white" cx="28.8" cy="15.4" r="3.1" />
    </svg>
  )
}

/**
 * Gorro de Natal para pendurar num canto de quem o chama (a marca no trilho de
 * servidores). Só aparece com o tema de Natal em vigor; é decoração.
 */
export function SantaHat({ className = '' }: { className?: string }): React.JSX.Element | null {
  const natal = useThemeStore((s) => s.theme === NATAL_THEME_ID)
  if (!natal) return null
  return <SantaHatArt className={className} />
}
