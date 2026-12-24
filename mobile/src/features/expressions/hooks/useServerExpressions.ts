import { useCallback, useEffect, useState } from 'react'
import type { UploadFile } from '../../../shared/api/upload'
import {
  deleteServerEmoji,
  deleteServerSound,
  deleteServerSticker,
  fetchServerEmojis,
  fetchServerSounds,
  updateServerEmoji,
  updateServerSticker,
  updateServerSound,
  uploadServerEmoji,
  uploadServerSound,
  uploadServerSticker
} from '../api/expressions'
import { fetchServerStickers } from '../../chat/api/stickers'
import type { ExpressionEditValues } from '../lib/expressionEdit'
import { startLoad, type LoadStatus } from '../lib/loadStatus'

export type ManagedKind = 'emoji' | 'sticker' | 'sound'

export interface ManagedExpression {
  id: string
  uploader_id: string
  uploader_name?: string
  name: string
  /** Só nos sons. */
  emoji?: string | null
  duration_ms?: number
}

/** O que o envio leva além do arquivo (emoji e duração, só nos sons). */
export interface NewExpression {
  name: string
  emoji?: string
  duration_ms?: number
}

/** As chamadas de cada tipo (emoji, figurinha ou som) com a mesma forma. */
const API: Record<ManagedKind, {
  list: (serverId: string) => Promise<ManagedExpression[]>
  upload: (serverId: string, input: NewExpression, file: UploadFile) => Promise<ManagedExpression>
  edit: (serverId: string, id: string, values: ExpressionEditValues) => Promise<ManagedExpression>
  remove: (serverId: string, id: string) => Promise<void>
}> = {
  emoji: { list: fetchServerEmojis, upload: (s, i, f) => uploadServerEmoji(s, i.name, f), edit: (s, id, v) => updateServerEmoji(s, id, v.name), remove: deleteServerEmoji },
  sticker: { list: fetchServerStickers, upload: (s, i, f) => uploadServerSticker(s, i.name, f), edit: (s, id, v) => updateServerSticker(s, id, v.name), remove: deleteServerSticker },
  sound: { list: fetchServerSounds, upload: (s, i, f) => uploadServerSound(s, f, { name: i.name, emoji: i.emoji ?? '', duration_ms: i.duration_ms ?? 0 }), edit: updateServerSound, remove: deleteServerSound }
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
    upload: async (input: NewExpression, file: UploadFile): Promise<void> => {
      const created = await api.upload(serverId, input, file)
      setItems((list) => [...list.filter((i) => i.id !== created.id), created])
    },
    edit: async (id: string, values: ExpressionEditValues): Promise<void> => {
      const updated = await api.edit(serverId, id, values)
      setItems((list) => list.map((i) => (i.id === id ? { ...i, ...updated } : i)))
    },
    remove: async (id: string): Promise<void> => {
      await api.remove(serverId, id)
      setItems((list) => list.filter((i) => i.id !== id))
    }
  }
}
