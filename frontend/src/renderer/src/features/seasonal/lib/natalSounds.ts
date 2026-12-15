import type { AppSoundSettings } from '../../appsounds/lib/choice'
import { DEFAULT_PACK_ID } from '../../appsounds/lib/packs'
import { NATAL_PACK_ID } from '../../appsounds/lib/packs/natal'

/**
 * Os sons do tema de Natal: quem está no pacote padrão ouve o pacote Natal
 * enquanto `on` (tema de Natal em vigor e "Sons de Natal" ligado). Só troca o
 * que toca, nunca o que está salvo; outro pacote, e o ajuste por evento (áudio
 * próprio, "Sem som", outro pacote), continuam valendo como a pessoa deixou.
 */
export function withNatalPack(settings: AppSoundSettings, on: boolean): AppSoundSettings {
  if (!on || settings.pack !== DEFAULT_PACK_ID) return settings
  return { ...settings, pack: NATAL_PACK_ID }
}
