import { useEffect } from 'react'
import { matchPath } from 'react-router-dom'
import { router } from '../../../app/router'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useKeybindStore } from '../store/keybindStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import { useSettingsStore } from '../store/settingsStore'
import { useUIStore } from '../../../shared/store/uiStore'
import { conversationRoute } from '../../chat/lib/conversations'
import { bindingFromKeyEvent, bindingFromMouseButton } from '../lib/keybinds'
import { effectiveBindings, globalBindingList } from '../lib/keybindPrefs'
import { nextTarget } from '../../servers/lib/navOrder'
import { canRunShortcut } from '../lib/shortcutGate'
import {
  SHORTCUT_BY_ID,
  actionForBinding,
  type ShortcutDef,
  type ShortcutId
} from '../lib/shortcuts'

// Rota e navegação direto do router: uma segunda tecla logo após a primeira já
// parte da rota nova (o estado do React ainda não renderizou).
const currentPath = (): string => router.state.location.pathname
const go = (to: string): void => void router.navigate(to)

/** Esta ação está com o main (atalho global registrado): a janela não a trata. */
function ownedByMain(id: ShortcutId): boolean {
  const { global, globalActive } = useKeybindStore.getState()
  return Boolean(global[id] && globalActive[id])
}

/** Vale agora? Gravando, nas configurações ou com a busca/lista por cima, não. */
function canRun(def: ShortcutDef, repeat: boolean): boolean {
  const ui = useUIStore.getState()
  return canRunShortcut(def.id, repeat, {
    recording: useKeybindStore.getState().recording,
    ownedByMain: ownedByMain(def.id),
    settingsOpen: useSettingsStore.getState().open || useServerSettingsStore.getState().open,
    overlayOpen: ui.quickSwitcherOpen || ui.shortcutsModalOpen
  })
}

/** Ação de voz só com a chamada ativa. */
function inActiveCall(): boolean {
  return useCallStore.getState().status === 'active'
}

/**
 * Atalhos de teclado e de botão do mouse do app (estilo Discord). Os de voz
 * podem valer também com o app em segundo plano (o main registra e avisa).
 */
export function useGlobalShortcuts(): void {
  useEffect(() => {
    const goChannel = (dir: 1 | -1, onlyUnread: boolean): void => {
      const chat = useChatStore.getState()
      const path = currentPath()
      const inServer = matchPath({ path: '/servers/:id', end: false }, path)

      if (inServer) {
        const serverId = inServer.params.id
        const channelId = matchPath('/servers/:id/channels/:channelId', path)?.params.channelId
        const text = useServerStore
          .getState()
          .channels.filter((c) => c.server_id === serverId && (c.type ?? 'text') === 'text')
        const target = nextTarget(
          text.map((c) => c.id),
          channelId ?? null,
          dir,
          onlyUnread ? (id) => (chat.unreadByRoom[`channel:${id}`] ?? 0) > 0 : undefined
        )
        if (target) go(`/servers/${serverId}/channels/${target}`)
        return
      }

      // Fora de servidor: percorre as DMs na ordem da barra lateral.
      const meId = useAuthStore.getState().user?.id
      const routes = new Map(
        chat.conversations.map((c) => [conversationRoute(c, meId), c.id] as const)
      )
      const target = nextTarget(
        [...routes.keys()],
        path,
        dir,
        onlyUnread
          ? (route) => (chat.unreadByRoom[`conversation:${routes.get(route)}`] ?? 0) > 0
          : undefined
      )
      if (target) go(target)
    }

    const goServer = (dir: 1 | -1, onlyUnread: boolean): void => {
      const unreadByServer = useChatStore.getState().unreadByServer
      const current = matchPath({ path: '/servers/:id', end: false }, currentPath())
      const target = nextTarget(
        useServerStore.getState().servers.map((s) => s.id),
        current?.params.id ?? null,
        dir,
        onlyUnread ? (id) => (unreadByServer[id] ?? 0) > 0 : undefined
      )
      if (target) go(`/servers/${target}`)
    }

    const actions: Record<ShortcutId, () => void> = {
      quickSwitcher: () => {
        const ui = useUIStore.getState()
        ui.setQuickSwitcherOpen(!ui.quickSwitcherOpen)
      },
      shortcutsList: () => {
        const ui = useUIStore.getState()
        ui.setShortcutsModalOpen(!ui.shortcutsModalOpen)
      },
      openSettings: () => useSettingsStore.getState().openSettings(),
      prevChannel: () => goChannel(-1, false),
      nextChannel: () => goChannel(1, false),
      prevUnreadChannel: () => goChannel(-1, true),
      nextUnreadChannel: () => goChannel(1, true),
      prevServer: () => goServer(-1, false),
      nextServer: () => goServer(1, false),
      prevUnreadServer: () => goServer(-1, true),
      nextUnreadServer: () => goServer(1, true),
      toggleMute: () => {
        if (inActiveCall()) useCallStore.getState().toggleMute()
      },
      toggleDeafen: () => {
        if (inActiveCall()) useCallStore.getState().toggleDeafen()
      },
      uploadFile: () => useUIStore.getState().requestFilePicker()
    }
    const run = (id: ShortcutId): void => actions[id]()

    const findAction = (binding: string | null): ShortcutDef | null =>
      binding
        ? actionForBinding(binding, effectiveBindings(useKeybindStore.getState().overrides))
        : null

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented) return
      const def = findAction(bindingFromKeyEvent(e))
      if (!def || !canRun(def, e.repeat)) return
      e.preventDefault()
      run(def.id)
    }

    // Botões laterais também navegam (voltar/avançar) por padrão: o atalho tem
    // que engolir mousedown, mouseup e auxclick do botão que acionou.
    const swallowed = new Set<number>()
    const onMouseDown = (e: MouseEvent): void => {
      const def = findAction(bindingFromMouseButton(e.button))
      if (!def || !canRun(def, false)) return
      swallowed.add(e.button)
      e.preventDefault()
      run(def.id)
    }
    const onMouseUp = (e: MouseEvent): void => {
      if (!swallowed.has(e.button)) return
      swallowed.delete(e.button)
      e.preventDefault()
    }
    const onAuxClick = (e: MouseEvent): void => {
      if (swallowed.has(e.button) || findAction(bindingFromMouseButton(e.button)))
        e.preventDefault()
    }

    // Atalhos globais (desktop): o main avisa quando um é acionado.
    const keybinds = window.api?.keybinds
    const offFire = keybinds?.onFire((id) => {
      if (id in SHORTCUT_BY_ID && SHORTCUT_BY_ID[id as ShortcutId].canBeGlobal) {
        run(id as ShortcutId)
      }
    })
    const offStatus = keybinds?.onStatus((status) =>
      useKeybindStore.getState().setGlobalActive(status as Partial<Record<ShortcutId, boolean>>)
    )

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onMouseDown, true)
    window.addEventListener('mouseup', onMouseUp, true)
    window.addEventListener('auxclick', onAuxClick, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onMouseDown, true)
      window.removeEventListener('mouseup', onMouseUp, true)
      window.removeEventListener('auxclick', onAuxClick, true)
      offFire?.()
      offStatus?.()
    }
  }, [])

  // Manda ao main os atalhos de voz que valem fora do app e guarda quais registraram.
  const overrides = useKeybindStore((s) => s.overrides)
  const global = useKeybindStore((s) => s.global)
  useEffect(() => {
    const keybinds = window.api?.keybinds
    if (!keybinds) return
    let alive = true
    void keybinds
      .setGlobal(globalBindingList(effectiveBindings(overrides), global))
      .then((result) => {
        if (alive)
          useKeybindStore.getState().setGlobalActive(result as Partial<Record<ShortcutId, boolean>>)
      })
    return () => {
      alive = false
    }
  }, [overrides, global])

  // Gravando um atalho nas configurações: o main solta os globais até terminar.
  const recording = useKeybindStore((s) => s.recording)
  useEffect(() => {
    const keybinds = window.api?.keybinds
    if (!keybinds || !recording) return
    keybinds.suspend(true)
    return () => keybinds.suspend(false)
  }, [recording])
}
