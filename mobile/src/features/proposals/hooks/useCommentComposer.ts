import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { ApiError } from '../../../shared/api/client'
import { useAttachmentDraft, type DraftUploader } from '../../chat/hooks/useAttachmentDraft'
import { useComposerText } from '../../chat/hooks/useComposerText'
import { canSubmit, draftStatus, LARGE_FILE_BYTES, uploadErrorMessage, type PickedFile } from '../../chat/lib/attachments'
import { mentionQuery, type MentionSuggestion } from '../../chat/lib/mentions'
import { searchUsers, type FoundUser } from '../../profile/api/searchUsers'
import { uploadCommentAttachment, type ProposalComment } from '../api/proposals'
import { commentError } from '../lib/proposalErrors'
import { mentionIdsIn } from '../lib/proposals'
import { useCommentStore } from '../store/commentStore'

const SEARCH_DELAY_MS = 200

// Os anexos do comentário sobem para a rota própria das propostas (a "sala" do rascunho é a proposta).
const uploadForComment: DraftUploader = (_proposalId, file, opts) => uploadCommentAttachment(file, opts)

/** Pessoas achadas para o "@" (a proposta é de toda a Salinha): um pedido por pausa na digitação, não por tecla. */
function usePeopleSearch(term: string): FoundUser[] {
  const [found, setFound] = useState<FoundUser[]>([])
  useEffect(() => {
    if (!term) return
    let cancelled = false
    const timer = setTimeout(() => {
      searchUsers(term)
        .catch(() => [])
        .then((users) => {
          if (!cancelled) setFound(users)
        })
    }, SEARCH_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [term])
  return found
}

/** O áudio não subiu, ou subiu e o comentário foi recusado: cada um com o seu aviso. */
const voiceError = (err: unknown): string => (err instanceof ApiError && err.status !== 400 ? uploadErrorMessage(err.status, err.code, LARGE_FILE_BYTES) : commentError(err))

/**
 * Campo de comentário: texto com "@", resposta, anexos e áudio, como no chat. As pessoas escolhidas ficam
 * guardadas (nick -> id) para o servidor avisar quem foi marcado.
 */
export function useCommentComposer(proposalId: string, replyingTo: ProposalComment | null, onSent: () => void) {
  const [term, setTerm] = useState('')
  const found = usePeopleSearch(term)
  const directory = useMemo(() => ({ people: found.map(({ username, display_name }) => ({ username, display_name })), labels: {}, roles: [], roleColors: {} }), [found])
  // Ninguém vê "digitando" numa proposta.
  const composer = useComposerText({ room: null, directory })
  const attachments = useAttachmentDraft(proposalId, uploadForComment, LARGE_FILE_BYTES)
  const picked = useRef(new Map<string, string>())
  const [sending, setSending] = useState(false)
  const replyToId = replyingTo?.id ?? null
  const { text, select, pick } = composer

  const onSelect = useCallback(
    (caret: number) => {
      select(caret)
      setTerm(mentionQuery(text, caret)?.query ?? '')
    },
    [select, text]
  )

  const onPick = (item: MentionSuggestion): number | null => {
    const user = found.find((u) => u.username === item.username)
    if (user) picked.current.set(user.username, user.id)
    setTerm('')
    return pick(item)
  }

  /** true = saiu; false = não saiu, e o aviso já apareceu. */
  const run = async (action: () => Promise<void>, errorText: (err: unknown) => string): Promise<boolean> => {
    setSending(true)
    try {
      await action()
      onSent()
      return true
    } catch (err) {
      showToast(errorText(err), 'error')
      return false
    } finally {
      setSending(false)
    }
  }

  const send = async (): Promise<void> => {
    const body = text.trim()
    if (sending || !canSubmit(text, attachments.drafts)) return
    const sent = attachments.drafts
    const { readyIds } = draftStatus(sent)
    await run(async () => {
      await useCommentStore.getState().add(proposalId, { body, mentions: mentionIdsIn(body, picked.current), replyToId, attachmentIds: readyIds })
      composer.sent()
      picked.current.clear()
      sent.forEach((d) => attachments.remove(d.localId))
    }, commentError)
  }

  /** Gravação de voz: sobe e comenta na hora, como no chat. */
  const sendVoice = (file: PickedFile): Promise<boolean> =>
    run(async () => {
      const attachment = await uploadCommentAttachment(file)
      await useCommentStore.getState().add(proposalId, { body: '', mentions: [], replyToId, attachmentIds: [attachment.id] })
    }, voiceError)

  return {
    text,
    change: composer.change,
    select: onSelect,
    suggestions: composer.suggestions,
    pick: onPick,
    attachments,
    sending,
    uploading: draftStatus(attachments.drafts).uploading,
    canSend: !sending && canSubmit(text, attachments.drafts),
    /** Nada escrito nem anexado: o microfone fica no lugar do botão. */
    empty: text.trim() === '' && attachments.drafts.length === 0,
    send,
    sendVoice
  }
}
