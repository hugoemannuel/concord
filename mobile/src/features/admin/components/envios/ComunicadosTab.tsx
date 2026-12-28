import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Card, Section, Tag, type Tone } from '../../../team/components/kit/Blocks'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import type { ComunicadoEnvio, ComunicadoInput } from '../../api/envios/comunicados'
import { useComunicadoOverview } from '../../hooks/envios/useComunicadoOverview'
import { useComunicadoSend } from '../../hooks/envios/useComunicadoSend'
import { audienceLabel, authorLabel, resultLabel, retryInput } from '../../lib/envios/comunicado'
import { comunicadoTabView, confirmedInput, type PendingSend } from '../../lib/envios/comunicadoTab'
import { useComunicadoDraftStore } from '../../store/comunicadoDraftStore'
import { ComunicadoComposer } from './ComunicadoComposer'
import { ConfirmSend } from './ConfirmSend'
import { SendStatus } from './SendStatus'

const when = (iso: string): string => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function toneOf(e: ComunicadoEnvio): Tone {
  if (!e.finished_at) return 'neutral'
  return e.failed.length > 0 ? 'warning' : 'good'
}

/** Um comunicado enviado; tocar mostra o texto inteiro. */
function Sent({ envio, sendingId }: { envio: ComunicadoEnvio; sendingId: string | null }) {
  const [open, setOpen] = useState(false)
  return (
    <Card label={`${authorLabel(envio)}, ${when(envio.started_at)}. ${resultLabel(envio, sendingId)}. ${envio.text}`} onPress={() => setOpen(!open)}>
      <Text style={styles.author}>{authorLabel(envio)}</Text>
      <Text style={styles.detail}>
        {when(envio.started_at)} · {audienceLabel(envio)}
      </Text>
      <Tag label={resultLabel(envio, sendingId)} tone={toneOf(envio)} />
      <Text numberOfLines={open ? undefined : 1} style={styles.text}>
        {envio.text}
      </Text>
    </Card>
  )
}

/** Aba Comunicados do painel do time (ADR 0098): DM do Salinha Bot, sempre depois de mandar só para si. */
export function ComunicadosTab() {
  const sender = useComunicadoSend()
  const { state, overview, progress, busy, reload } = useComunicadoOverview(sender.busy === 'send')
  const [asked, setAsked] = useState<PendingSend | null>(null)
  const draft = useComunicadoDraftStore((s) => s.draft)
  const view = comunicadoTabView(overview, progress, sender, asked)
  const { pending } = view

  const send = async (input: ComunicadoInput): Promise<void> => {
    await sender.send(input, new Set(view.history?.map((e) => e.id)))
    reload()
  }
  const confirm = (kind: PendingSend): void => {
    setAsked(null)
    void send(confirmedInput(kind, sender.repeat, draft, view.accounts))
  }
  const cancel = (): void => {
    setAsked(null)
    sender.dismissRepeat()
  }

  return (
    <>
      <ListPane
        items={view.history ?? []}
        keyOf={(e) => e.id}
        renderItem={(e) => <Sent envio={e} sendingId={view.sendingId} />}
        header={
          <>
            <Notice>Mensagem na DM de cada conta, em nome do Salinha Bot: chega com notificação e fica na conversa. Para um cartão em destaque dentro do app, use a aba Avisos.</Notice>
            <Section title="Novo comunicado">
              <ComunicadoComposer accounts={view.accounts} busy={sender.busy} sendingElsewhere={view.sendingElsewhere} onTest={() => void sender.test(draft.text)} onSend={() => setAsked(draft.audience)} />
            </Section>
            <Section title="Andamento">
              <SendStatus progress={progress} busy={sender.busy === 'send'} last={sender.last} onRetry={(last) => void send(retryInput(last.input.text, last.result.failed))} />
            </Section>
            <Section title="Enviados" />
          </>
        }
        empty={
          <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os comunicados.">
            {() => <Notice>Nenhum comunicado enviado ainda.</Notice>}
          </LoadPane>
        }
        busy={busy}
        onReload={reload}
      />
      {pending ? <ConfirmSend pending={pending} draft={draft} accounts={view.accounts ?? 0} onConfirm={() => confirm(pending)} onCancel={cancel} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  author: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 }
})
