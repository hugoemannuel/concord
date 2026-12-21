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
import { bindingFromMouseButton } from '../lib/keybinds'
import { hotkeyCandidates } from '../../../shared/lib/hotkeys/captureHotkey'
import { isEditableElement } from '../../../shared/lib/hotkeys/editableTarget'
import { effectiveBindings, globalBindingList, sanitizeGlobalStatus } from '../lib/keybindPrefs'
import { nextTarget } from '../../servers/lib/navOrder'
import { serverNavTargets } from '../../topics/lib/topicNav'
import { useTopicStore } from '../../topics/store/topicStore'
import {
  acceptsMainFire,
  canRunShortcut,
  windowKeyOutcome,
  type WindowKeyOutcome
} from '../lib/shortcutGate'
import {
  actionForBinding,
  actionForCandidates,
  globalShortcutDef,
  isMacPlatform,
  type ShortcutDef,
  type ShortcutId
} from '../lib/shortcuts'

// Rota e navegação direto do router: uma segunda tecla logo após a primeira já
// parte da rota nova (o estado do React ainda não renderizou).
const currentPath = (): string => router.state.location.pathname
const go = (to: string): void => void router.navigate(to)

/** Esta ação está com o main (atalho global registrado): a janela não a trata. */
function ownedByMain(id: ShortcutId): boolean {
  const { global, globalStatus } = useKeybindStore.getState()
  return Boolean(global[id]) && globalStatus[id] === 'ok'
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

/** O atalho em vigor de uma ação. */
function bindingOf(id: ShortcutId): string | null {
  return effectiveBindings(useKeybindStore.getState().overrides)[id]
}

/** A janela está na frente com o foco num campo de texto. */
function focusedTextField(): boolean {
  return document.hasFocus() && isEditableElement(document.activeElement)
}

/** O que fazer com a tecla deste atalho na janela (ver windowKeyOutcome). */
function outcomeFor(binding: string | null, def: ShortcutDef, e: KeyboardEvent): WindowKeyOutcome {
  return windowKeyOutcome(binding, isEditableElement(e.target), ownedByMain(def.id), canRun(def, e.repeat))
}

/** A ação do atalho global que o main disparou, se ela vale agora (ver acceptsMainFire). */
function mainFireTarget(id: string): ShortcutId | null {
  const def = globalShortcutDef(id)
  if (!def) return null
  const { recording } = useKeybindStore.getState()
  return acceptsMainFire(bindingOf(def.id), focusedTextField(), recording) ? def.id : null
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
        const hasNews = (room: string): boolean => (chat.unreadByRoom[room] ?? 0) > 0
        const rooms = new Map(
          serverNavTargets({
            serverId: inServer.params.id ?? '',
            channels: useServerStore.getState().channels,
            topics: useTopicStore.getState().byId,
            hasNews: (id) => hasNews(`channel:${id}`),
            now: Date.now()
          }).map((target) => [target.path, target.room] as const)
        )
        const unread = (to: string): boolean => hasNews(rooms.get(to) ?? '')
        const target = nextTarget([...rooms.keys()], path, dir, onlyUnread ? unread : undefined)
        if (target) go(target)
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

    const isMac = isMacPlatform()
    // Com o main (hook global, que não engole a tecla) quem dispara é ele: aqui só segura a tecla.
    const onOutcome: Record<WindowKeyOutcome, (e: KeyboardEvent, id: ShortcutId) => void> = {
      ignore: () => {},
      hold: (e) => e.preventDefault(),
      run: (e, id) => {
        e.preventDefault()
        run(id)
      }
    }
    // Numérico: primeiro o atalho dele, depois o do caractere (o que valia antes).
    const findKeyAction = (e: KeyboardEvent): ReturnType<typeof actionForCandidates> =>
      actionForCandidates(
        hotkeyCandidates(e, isMac),
        effectiveBindings(useKeybindStore.getState().overrides)
      )
    const onKeyDown = (e: KeyboardEvent): void => {
      const found = e.defaultPrevented ? null : findKeyAction(e)
      if (found) onOutcome[outcomeFor(found.binding, found.def, e)](e, found.def.id)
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
      const target = mainFireTarget(id)
      if (target) run(target)
    })
    const offStatus = keybinds?.onStatus((status) =>
      useKeybindStore.getState().setGlobalStatus(sanitizeGlobalStatus(status))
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
        if (alive) useKeybindStore.getState().setGlobalStatus(sanitizeGlobalStatus(result))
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
