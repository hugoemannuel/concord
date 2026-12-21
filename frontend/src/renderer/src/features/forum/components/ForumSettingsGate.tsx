import { useEffect, useState, type ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import type { ForumSettings } from '../api/forum'
import { useForumSettingsStore } from '../store/forumSettingsStore'

type Status = 'loading' | 'ready' | 'failed'

/**
 * Os ajustes do fórum lidos agora, para um formulário que grava por cima deles:
 * com uma cópia velha, salvar apagaria a etiqueta que outra pessoa acabou de criar.
 */
function ForumSettingsGate({
  channelId,
  children
}: {
  channelId: string
  children: (settings: ForumSettings) => ReactNode
}): React.JSX.Element {
  const settings = useForumSettingsStore((s) => s.byForum[channelId])
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let left = false
    const done = (next: Status) => () => {
      if (!left) setStatus(next)
    }
    void useForumSettingsStore.getState().load(channelId).then(done('ready'), done('failed'))
    return () => {
      left = true
    }
  }, [channelId, attempt])

  if (status === 'ready' && settings) return <>{children(settings)}</>
  if (status !== 'failed') {
    return (
      <div className="flex justify-center py-10 text-muted">
        <Spinner />
      </div>
    )
  }
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-ds-sm text-secondary">Não foi possível abrir os ajustes do fórum.</p>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setStatus('loading')
          setAttempt((n) => n + 1)
        }}
      >
        Tentar de novo
      </Button>
    </div>
  )
}

export default ForumSettingsGate
