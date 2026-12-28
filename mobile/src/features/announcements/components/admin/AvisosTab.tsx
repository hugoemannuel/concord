import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import type { UploadFile } from '../../../../shared/api/upload'
import { useNow } from '../../../../shared/hooks/useNow'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { dateTimeLabel } from '../../../admin/lib/format'
import { Card, Section, Tag, type Tone } from '../../../team/components/kit/Blocks'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { useLoad } from '../../../team/hooks/useLoad'
import type { Aviso } from '../../api/avisos'
import { endAviso, fetchAvisoHistory, sendAviso } from '../../api/avisosAdmin'
import { avisoInput, avisoStatus, EMPTY_DRAFT, type AvisoDraft, type AvisoStatus } from '../../lib/avisoDraft'
import { AvisoForm } from './AvisoForm'
import { AvisoPreview } from './AvisoPreview'

const STATUS: Record<AvisoStatus, { label: string; tone: Tone }> = {
  live: { label: 'No ar', tone: 'good' },
  expired: { label: 'Vencido', tone: 'neutral' },
  ended: { label: 'Encerrado', tone: 'neutral' }
}

function SentAviso({ aviso, now, onEnd }: { aviso: Aviso; now: number; onEnd: () => void }) {
  const status = avisoStatus(aviso, now)
  const live = status === 'live'
  return (
    <Card>
      <Text style={styles.title}>{aviso.title}</Text>
      <Tag {...STATUS[status]} />
      <Text style={styles.when}>Enviado em {dateTimeLabel(aviso.created_at)}</Text>
      {live ? <Text style={styles.when}>Sai em {dateTimeLabel(aviso.expires_at)}</Text> : null}
      {live ? <Button title="Encerrar" label={`Encerrar o aviso ${aviso.title}`} variant="secondary" onPress={onEnd} /> : null}
    </Card>
  )
}

type Pending = { kind: 'send' } | { kind: 'end'; aviso: Aviso }

interface ConfirmProps {
  pending: Pending
  title: string
  onSend: () => void
  onEnd: (aviso: Aviso) => void
  onClose: () => void
}

/** Fecha antes de agir: o aviso enviado abre na tela de quem enviou também, e as duas folhas brigariam. */
function Confirm({ pending, title, onSend, onEnd, onClose }: ConfirmProps) {
  if (pending.kind === 'send') {
    return (
      <ConfirmSheet title="Enviar para todo mundo?" confirmLabel="Enviar agora" tone="primary" onConfirm={async () => onSend()} onClose={onClose}>
        O aviso “{title}” aparece agora para quem está online e, para o resto, ao abrir o app. Não dá para editar depois de enviado.
      </ConfirmSheet>
    )
  }
  return (
    <ConfirmSheet title="Encerrar o aviso?" confirmLabel="Encerrar aviso" onConfirm={async () => onEnd(pending.aviso)} onClose={onClose}>
      Quem ainda não viu “{pending.aviso.title}” não vai ver mais. Não dá para colocar no ar de novo.
    </ConfirmSheet>
  )
}

/** Aba Avisos do painel do time: escrever, ver a prévia, enviar para todo mundo e encerrar (ADR 0093). */
export function AvisosTab() {
  const now = useNow(60_000)
  const { state, busy, reload } = useLoad(fetchAvisoHistory, 'avisos')
  const [draft, setDraft] = useState<AvisoDraft>(EMPTY_DRAFT)
  const [image, setImage] = useState<UploadFile | null>(null)
  const [sending, setSending] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)

  /** Enviou: o formulário volta vazio; falhou: fica como estava. */
  const send = async (): Promise<void> => {
    setSending(true)
    try {
      await sendAviso(avisoInput(draft), image)
      setDraft(EMPTY_DRAFT)
      setImage(null)
      showToast('Aviso enviado.')
    } catch {
      showToast('Não foi possível enviar o aviso.', 'error')
    }
    setSending(false)
    reload()
  }
  const end = async (aviso: Aviso): Promise<void> => {
    await endAviso(aviso.id).catch(() => showToast('Não foi possível encerrar o aviso.', 'error'))
    reload()
  }

  return (
    <>
      <ListPane
        items={state.status === 'ready' ? state.data : []}
        keyOf={(a) => a.id}
        renderItem={(a) => <SentAviso aviso={a} now={now} onEnd={() => setPending({ kind: 'end', aviso: a })} />}
        header={
          <>
            <Section title="Novo aviso">
              <AvisoForm draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} image={image} onImage={setImage} sending={sending} onSubmit={() => setPending({ kind: 'send' })} />
            </Section>
            <Section title="Prévia">
              <AvisoPreview draft={draft} imageUri={image?.uri ?? null} />
            </Section>
            <Section title="Enviados" />
          </>
        }
        empty={
          <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os avisos.">
            {() => <Notice>Nenhum aviso enviado ainda.</Notice>}
          </LoadPane>
        }
        busy={busy}
        onReload={reload}
      />
      {pending ? <Confirm pending={pending} title={draft.title.trim()} onSend={() => void send()} onEnd={(a) => void end(a)} onClose={() => setPending(null)} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  when: { color: colors.textMuted, fontSize: fontSize.xs }
})
