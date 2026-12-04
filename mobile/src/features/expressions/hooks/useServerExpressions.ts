import { useCallback, useEffect, useState } from 'react'
import type { UploadFile } from '../../../shared/api/upload'
import {
  deleteServerEmoji,
  deleteServerSticker,
  fetchServerEmojis,
  updateServerEmoji,
  updateServerSticker,
  uploadServerEmoji,
  uploadServerSticker
} from '../api/expressions'
import { fetchServerStickers } from '../../chat/api/stickers'
import { startLoad, type LoadStatus } from '../lib/loadStatus'

export type ManagedKind = 'emoji' | 'sticker'

export interface ManagedExpression {
  id: string
  uploader_id: string
  uploader_name?: string
  name: string
}

/** As chamadas de cada tipo (emoji ou figurinha) com a mesma forma. */
const API: Record<ManagedKind, {
  list: (serverId: string) => Promise<ManagedExpression[]>
  upload: (serverId: string, name: string, file: UploadFile) => Promise<ManagedExpression>
  rename: (serverId: string, id: string, name: string) => Promise<ManagedExpression>
  remove: (serverId: string, id: string) => Promise<void>
}> = {
  emoji: { list: fetchServerEmojis, upload: uploadServerEmoji, rename: updateServerEmoji, remove: deleteServerEmoji },
  sticker: { list: fetchServerStickers, upload: uploadServerSticker, rename: updateServerSticker, remove: deleteServerSticker }
}

/** A lista de um tipo de expressão do servidor e o que muda nela (enviar, renomear, apagar). */
export function useServerExpressions(kind: ManagedKind, serverId: string) {
  const [items, setItems] = useState<ManagedExpression[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [attempt, setAttempt] = useState(0)
  const api = API[kind]
  const load = useCallback(async (): Promise<boolean> => {
    setItems((await api.list(serverId)) ?? [])
    return true
  }, [api, serverId])
  useEffect(() => startLoad(load, setStatus), [load, attempt])
  return {
    items,
    status,
    retry: () => {
      setStatus('loading')
      setAttempt((n) => n + 1)
    },
    upload: async (name: string, file: UploadFile): Promise<void> => {
      const created = await api.upload(serverId, name, file)
      setItems((list) => [...list.filter((i) => i.id !== created.id), created])
    },
    rename: async (id: string, name: string): Promise<void> => {
      const updated = await api.rename(serverId, id, name)
      setItems((list) => list.map((i) => (i.id === id ? { ...i, ...updated } : i)))
    },
    remove: async (id: string): Promise<void> => {
      await api.remove(serverId, id)
      setItems((list) => list.filter((i) => i.id !== id))
    }
  }
}
