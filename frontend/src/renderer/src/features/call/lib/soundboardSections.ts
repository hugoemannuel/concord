import { normalizeSearch } from '../../emojis/lib/baseEmojis'
import { normalizeLegacyHotkey } from '../../../shared/lib/hotkeys/legacyHotkey'
import { hotkeyLabel } from '../../../shared/lib/hotkeys/hotkey'
import {
  orderServers,
  serverSections,
  withItemServers,
  type PickerServer,
  type ServerSection
} from '../../emojis/lib/pickerSections'
import { DEFAULT_SOUNDS_SERVER } from './defaultSounds'

/**
 * Como a mesa de áudio se monta, igual ao seletor de figurinhas: os favoritos
 * da pessoa e uma seção por servidor dela (o da chamada primeiro e, logo depois,
 * os sons padrão da Salinha), sem repetir nas seções o que já está nos favoritos.
 */
interface NamedSound {
  id: string
  name: string
}

export interface SoundboardLayout<S, F> {
  favorites: F[]
  sections: ServerSection<S>[]
}

export function soundboardLayout<S extends NamedSound, F extends NamedSound>({
  servers,
  extraServers = [],
  soundsByServer,
  favorites,
  currentId,
  search
}: {
  servers: PickerServer[]
  /** Servidores fora da lista (o da visita, para quem é visitante na chamada). */
  extraServers?: PickerServer[]
  soundsByServer: Record<string, S[]>
  favorites: F[]
  currentId: string
  search: string
}): SoundboardLayout<S, F> {
  const query = normalizeSearch(search.trim())
  const favoriteIds = new Set(favorites.map((f) => f.id))
  return {
    favorites: query ? favorites.filter((f) => normalizeSearch(f.name).includes(query)) : favorites,
    sections: serverSections({
      servers: withItemServers([DEFAULT_SOUNDS_SERVER, ...servers], extraServers),
      itemsOf: (id) => (soundsByServer[id] ?? []).filter((s) => !favoriteIds.has(s.id)),
      nameOf: (s: S) => s.name,
      currentId,
      search
    })
  }
}

/** Todos os sons carregados, os do servidor da chamada primeiro (atalhos de teclado). */
export function allServerSounds<S>(soundsByServer: Record<string, S[]>, currentId: string): S[] {
  const ids = orderServers(Object.keys(soundsByServer).map((id) => ({ id })), currentId)
  return ids.flatMap(({ id }) => soundsByServer[id] ?? [])
}

/** O som do primeiro atalho candidato que tem um (ver hotkeyCandidates). */
export function findSoundForCandidates<S extends { id: string }>(
  candidates: string[],
  keybinds: Record<string, string>,
  sounds: S[]
): S | undefined {
  for (const shortcut of candidates) {
    const sound = findSoundForShortcut(shortcut, keybinds, sounds)
    if (sound) return sound
  }
  return undefined
}

/** Nome do atalho salvo para mostrar no som ("Page Down"); o que não vira atalho fica como veio. */
export function soundShortcutLabel(saved: string, isMac: boolean): string {
  const canonical = normalizeLegacyHotkey(saved)
  return canonical ? hotkeyLabel(canonical, isMac) : saved
}

/** Forma de comparar um atalho salvo (o antigo é lido; o que não vira atalho, sem maiúsculas). */
function comparable(saved: string): string {
  return normalizeLegacyHotkey(saved) ?? saved.toLowerCase()
}

/** Os dois atalhos salvos são o mesmo (pelo significado, não pela grafia)? */
export function sameSoundShortcut(a: string, b: string): boolean {
  return comparable(a) === comparable(b)
}

/**
 * O som cujo atalho é este (canônico, de shared/lib/hotkeys). O salvo passa pela
 * leitura do formato antigo da mesa ("Alt+ArrowUp", "Ctrl+Shift+!"), que continua valendo.
 */
export function findSoundForShortcut<S extends { id: string }>(
  shortcut: string,
  keybinds: Record<string, string>,
  sounds: S[]
): S | undefined {
  return sounds.find((s) => {
    const saved = keybinds[s.id]
    return saved !== undefined && sameSoundShortcut(saved, shortcut)
  })
}
