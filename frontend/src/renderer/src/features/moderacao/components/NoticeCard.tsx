import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { ChatBubbleIcon, UserIcon } from '../../../shared/ui/icons'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { fetchNotice, sendExplanation, type NoticeView } from '../api/moderacao'
import { moderacaoError } from '../lib/errors'
import { deadlineText } from '../lib/noticeLink'
import { itemNames, MAX_TEXT } from '../lib/rules'
import { TextAreaField } from './fields'

function ExplainForm({
  busy,
  onCancel,
  onSend
}: {
  busy: boolean
  onCancel: () => void
  onSend: (text: string) => void
}): React.JSX.Element {
  const [text, setText] = useState('')
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSend(text)
      }}
    >
      <TextAreaField label="Sua explicação" value={text} max={MAX_TEXT} rows={4} placeholder="Conte o contexto para o time" onChange={setText} />
      <p className="text-ds-sm text-muted">Só o time da Salinha lê. Uma explicação por aviso.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="contrast" loading={busy} disabled={!text.trim()}>
          Enviar explicação
        </Button>
      </div>
    </form>
  )
}

/** Em que pé o aviso está, para quem o recebeu. */
export function noticeStatus(notice: NoticeView): string {
  if (notice.closed) return 'O time já finalizou este aviso.'
  if (notice.explanation) return 'Explicação enviada ao time.'
  if (!notice.can_explain) return 'Este aviso foi trocado por um mais novo.'
  return `Responda até ${deadlineText(notice.deadline)}.`
}

export function NoticeCardView({
  notice,
  full,
  busy = false,
  onExplain,
  onEditProfile
}: {
  notice: NoticeView
  /** Na página do aviso; na DM o texto, o motivo e os itens já estão na mensagem. */
  full: boolean
  busy?: boolean
  onExplain: (text: string) => void
  onEditProfile: () => void
}): React.JSX.Element {
  const [writing, setWriting] = useState(false)
  return (
    <section
      aria-label="Aviso do time da Salinha"
      className="mt-2 flex w-full max-w-xl flex-col gap-3 rounded-lg border border-subtle bg-surface p-4"
    >
      <h2 className="text-ds-md font-semibold text-strong">Aviso do time da Salinha</h2>
      {full && <p className="whitespace-pre-wrap break-words text-ds-sm text-normal">{notice.text}</p>}
      <div className="flex flex-col gap-0.5 text-ds-sm text-muted">
        {full && <p>Motivo: {notice.rule}</p>}
        {full && notice.items.length > 0 && <p>O que precisa mudar: {itemNames(notice.items)}</p>}
        <p>{noticeStatus(notice)}</p>
      </div>
      {notice.explanation && (
        <blockquote className="whitespace-pre-wrap break-words rounded-md bg-fg/5 px-3 py-2 text-ds-sm text-strong">
          {notice.explanation}
        </blockquote>
      )}
      {writing && notice.can_explain ? (
        <ExplainForm busy={busy} onCancel={() => setWriting(false)} onSend={onExplain} />
      ) : (
        !notice.closed && (
          <div className="flex flex-wrap gap-2">
            {notice.can_explain && (
              <Button variant="contrast" icon={ChatBubbleIcon} onClick={() => setWriting(true)}>
                Me explicar
              </Button>
            )}
            {notice.items.length > 0 && (
              <Button variant="ghost" icon={UserIcon} onClick={onEditProfile}>
                Ajustar perfil
              </Button>
            )}
          </div>
        )
      )}
    </section>
  )
}

/** O aviso de verdade: busca, explica e abre o próprio perfil. */
function NoticeCard({ id, full = false }: { id: string; full?: boolean }): React.JSX.Element | null {
  const [notice, setNotice] = useState<NoticeView | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    fetchNotice(id)
      .then((n) => alive && setNotice(n))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [id])
  if (failed && full) return <p className="text-ds-sm text-muted">Este aviso não existe ou não é para a sua conta.</p>
  if (!notice) return null
  const explain = (text: string): void => {
    setBusy(true)
    sendExplanation(id, text)
      .then(setNotice)
      .catch((err: unknown) => showToast.error(moderacaoError(err)))
      .finally(() => setBusy(false))
  }
  return (
    <NoticeCardView
      notice={notice}
      full={full}
      busy={busy}
      onExplain={explain}
      onEditProfile={() => useSettingsStore.getState().openSettings('profiles')}
    />
  )
}

export default NoticeCard
