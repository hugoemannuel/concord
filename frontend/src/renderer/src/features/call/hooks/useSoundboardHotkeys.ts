import { useEffect } from 'react'
import { useCallStore } from '../store/callStore'
import { useSoundboardStore } from '../store/soundboardStore'
import { useSoundFavoritesStore } from '../store/soundFavoritesStore'
import { allServerSounds, findSoundForCandidates } from '../lib/soundboardSections'
import { isEditableElement } from '../../../shared/lib/hotkeys/editableTarget'
import { hotkeyCandidates } from '../../../shared/lib/hotkeys/captureHotkey'
import { isMacPlatform } from '../../settings/lib/shortcuts'

/** Chamada ativa num canal de servidor (a única com mesa de áudio). */
export function channelCallServer(
  status: string,
  type: string | null,
  serverId: string | null
): string | null {
  return status === 'active' && type === 'channel' ? serverId : null
}

/**
 * O som do atalho apertado (qualquer tecla, sozinha ou combinada): entre os dos
 * servidores da pessoa (o da chamada primeiro) e os favoritos. Nada se a tecla
 * repete ou cai num campo (a mesa só vale com a janela na frente).
 */
export function soundForKeyEvent(e: KeyboardEvent, serverId: string): { id: string } | undefined {
  if (e.repeat || isEditableElement(e.target)) return undefined
  const candidates = hotkeyCandidates(e, isMacPlatform())
  if (candidates.length === 0) return undefined
  const { keybinds, soundsByServer } = useSoundboardStore.getState()
  const sounds = [...allServerSounds(soundsByServer, serverId), ...useSoundFavoritesStore.getState().favorites]
  return findSoundForCandidates(candidates, keybinds, sounds)
}

/** Tudo o que pode ter atalho: o da chamada, o dos outros servidores, os padrões da Salinha e os favoritos. */
export function loadHotkeySounds(serverId: string): void {
  const { loadServerSounds, loadMine } = useSoundboardStore.getState()
  void loadServerSounds(serverId)
  void loadMine()
  void useSoundFavoritesStore.getState().load()
}

export function useSoundboardHotkeys(): void {
  const serverId = useCallStore((s) => channelCallServer(s.status, s.type, s.serverId))

  useEffect(() => {
    if (serverId) loadHotkeySounds(serverId)
  }, [serverId])

  useEffect(() => {
    if (!serverId) return

    const onKeyDown = (e: KeyboardEvent): void => {
      const match = soundForKeyEvent(e, serverId)
      if (!match) return
      e.preventDefault()
      useSoundboardStore.getState().triggerSound(match.id)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [serverId])
}
