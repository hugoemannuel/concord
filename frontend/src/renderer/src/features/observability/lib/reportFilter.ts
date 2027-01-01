import type { AppCount, LiveReport } from '../api/observability'
import { platformName } from './reportFormat'

// O filtro do relatório por app e versão (docs/adr/0168): uma média de tudo mistura o
// Android, o navegador e dezenas de versões. Puro.

export const TARGET_OPTIONS = [
  { value: '', label: 'Todos' },
  ...['desktop', 'web', 'android'].map((value) => ({ value, label: platformName(value) }))
]

/** As versões do app escolhido, da mais nova para a mais velha (a ordem do backend); a escolhida sempre está. */
export function versionChoices(
  apps: AppCount[],
  target: string,
  selected: string
): { value: string; label: string }[] {
  const seen = apps
    .filter((a) => a.target === target && a.version !== '')
    .map((a) => ({
      value: a.version,
      label: `${a.version} (${a.people} ${a.people === 1 ? 'pessoa' : 'pessoas'})`
    }))
  const missing = selected !== '' && !seen.some((v) => v.value === selected)
  return missing ? [{ value: selected, label: selected }, ...seen] : seen
}

/** "13.624 sessões de 1.099 pessoas"; null num backend de antes. */
export function sizeLabel(report: LiveReport | null): string | null {
  if (report?.sessions === undefined || report.people === undefined) return null
  const n = (v: number, one: string, many: string): string =>
    `${v.toLocaleString('pt-BR')} ${v === 1 ? one : many}`
  return `${n(report.sessions, 'sessão', 'sessões')} de ${n(report.people, 'pessoa', 'pessoas')}`
}
