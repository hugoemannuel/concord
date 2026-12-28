import { memo, useEffect, useMemo, useState } from 'react'
import type { Message } from '../../chat/api/messages'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { previewLinks } from '../lib/previewLinks'
import { useLinkPreviewStore } from '../store/linkPreviewStore'
import { EmbedFailed, EmbedLoading } from './EmbedPlaceholder'
import { LinkEmbed } from './LinkEmbed'

/** Um cartão: pede a prévia ao aparecer e guarda o lugar dela; página sem prévia não mostra nada. */
function LinkEmbedSlot({ url, onRemove }: { url: string; onRemove?: () => void }) {
  const entry = useLinkPreviewStore((s) => s.entries[url])
  const load = (): void => useLinkPreviewStore.getState().ensure(url)
  useEffect(() => useLinkPreviewStore.getState().ensure(url), [url])
  if (!entry || entry.status === 'loading') return <EmbedLoading />
  if (entry.status === 'error') return <EmbedFailed onRetry={load} />
  if (entry.status === 'none') return null
  return <LinkEmbed preview={entry.preview} onRemove={onRemove} />
}

interface MessageEmbedsProps {
  message: Message
  /** Só para o autor: tira as prévias da mensagem para todo mundo. */
  onRemove?: (message: Message) => Promise<void>
}

/** Prévias dos links de uma mensagem (até 3), embaixo do texto e dos anexos. Nada quando o autor as removeu. */
function MessageEmbedsView({ message, onRemove }: MessageEmbedsProps) {
  const [confirming, setConfirming] = useState(false)
  const urls = useMemo(() => (message.embeds_suppressed || !message.content ? [] : previewLinks(message.content)), [message.content, message.embeds_suppressed])
  if (urls.length === 0) return null
  return (
    <>
      {urls.map((url) => (
        <LinkEmbedSlot key={url} url={url} onRemove={onRemove ? () => setConfirming(true) : undefined} />
      ))}
      {confirming && onRemove ? (
        <ConfirmSheet title="Remover prévias?" confirmLabel="Remover" onConfirm={() => onRemove(message)} onClose={() => setConfirming(false)}>
          As prévias de link desta mensagem somem para todo mundo.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

export const MessageEmbeds = memo(MessageEmbedsView)
