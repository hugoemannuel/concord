import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useServerStore } from '../../servers/store/serverStore'
import type { ServerPlugin } from '../api/plugins'
import { findOpenPlugin, pruneOpen, type OpenPlugin } from '../lib/openPlugin'
import { missingPermissions } from '../lib/permissions'
import { toggleAction } from '../lib/pluginSettingsActions'
import { usePluginsStore } from '../store/pluginsStore'
import { usePluginTestStore } from '../store/pluginTestStore'
import { useAsk } from './useAsk'

const NONE: ServerPlugin[] = []

export interface HeaderPlugins {
  serverId: string | undefined
  /** Os instalados no servidor aberto. */
  list: ServerPlugin[]
  /** O plugin que o autor está testando. */
  testing: ServerPlugin | null
  /** O que está no painel agora. */
  current: ServerPlugin | undefined
  /** Botão que abriu o painel (o foco volta para ele). */
  anchor: RefObject<HTMLElement | null>
  open: (p: ServerPlugin, trigger: HTMLElement | null) => Promise<void>
  close: () => void
  /** Liga um plugin perguntando antes; false = a pessoa não quis. */
  enable: (p: ServerPlugin) => Promise<boolean>
  asking: ServerPlugin | null
  answer: (accepted: boolean) => void
}

/** Os plugins da barra do canal: a lista do servidor, o teste do autor e o painel aberto. */
export function useHeaderPlugins(): HeaderPlugins {
  const serverId = useServerStore((s) => s.currentServer?.id)
  const list = usePluginsStore((s) => (serverId ? s.byServer[serverId] : undefined)) ?? NONE
  const load = usePluginsStore((s) => s.load)
  const testing = usePluginTestStore((s) => s.testing)
  const [opened, setOpened] = useState<OpenPlugin | null>(null)
  const anchor = useRef<HTMLElement | null>(null)
  const { question: asking, ask, answer } = useAsk<ServerPlugin>()

  useEffect(() => {
    if (serverId) void load(serverId).catch(() => undefined)
  }, [serverId, load])

  const installed = findOpenPlugin(opened, serverId, list)
  const kept = pruneOpen(opened, serverId, list)
  useEffect(() => {
    if (kept !== opened) setOpened(kept)
  }, [kept, opened])

  const close = useCallback(() => {
    setOpened(null)
    usePluginTestStore.getState().stop()
    anchor.current?.focus()
  }, [])

  const enable = async (p: ServerPlugin): Promise<boolean> => {
    if (!serverId || !(await ask(p))) return false
    await toggleAction(serverId, p.id, true, p.permissions)
    return true
  }

  return {
    serverId,
    list,
    testing,
    current: testing ?? installed,
    anchor,
    asking,
    answer,
    enable,
    close,
    async open(p, trigger) {
      if (!serverId) return
      anchor.current = trigger ?? anchor.current
      if (missingPermissions(p).length > 0 && !(await enable(p))) return
      usePluginTestStore.getState().stop()
      setOpened({ serverId, pluginId: p.id })
    }
  }
}
