import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Server } from '../../servers/api/servers'
import type { MatchKind, MatchView } from '../api/salinhas'
import { usePublishForm, type PublishForm } from '../hooks/usePublishForm'
import { dayOptions, shiftTime } from '../lib/publishPickers'
import { MAX_GAME, MAX_NOTE, maxFilled, withKind, withSize } from '../lib/publishForm'
import { Chip } from './Chip'
import { Stepper } from './Stepper'

const KINDS: { id: MatchKind; label: string }[] = [
  { id: 'vagas', label: 'Completar o time' },
  { id: 'duelo', label: 'Lançar um desafio' }
]

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  )
}

/** Os campos (sem dados: recebe o formulário pronto, testável sem rede). */
export function PublishFields({ form, servers }: { form: PublishForm; servers: Server[] }) {
  const { draft, set } = form
  const vagas = draft.kind === 'vagas'
  return (
    <>
      <Field label="O que você quer?">
        {KINDS.map((k) => (
          <Chip key={k.id} label={k.label} selected={draft.kind === k.id} onPress={() => set(withKind(draft, k.id))} />
        ))}
      </Field>
      {servers.length > 1 ? (
        <Field label="Servidor">
          {servers.map((s) => (
            <Chip key={s.id} label={s.name} selected={draft.serverId === s.id} onPress={() => set({ ...draft, serverId: s.id, channelId: '', postChannelId: '' })} />
          ))}
        </Field>
      ) : null}
      <Field label="Call da partida">
        {form.voiceChannels.length === 0 ? <Text style={styles.muted}>Nenhuma call neste servidor.</Text> : null}
        {form.voiceChannels.map((c) => (
          <Chip key={c.id} label={c.name} selected={draft.channelId === c.id} onPress={() => set({ ...draft, channelId: c.id })} />
        ))}
      </Field>
      <Field label="Avisar o time em">
        {form.textChannels.length === 0 ? <Text style={styles.muted}>Nenhum canal de texto</Text> : null}
        {form.textChannels.map((c) => (
          <Chip key={c.id} label={`# ${c.name}`} selected={draft.postChannelId === c.id} onPress={() => set({ ...draft, postChannelId: c.id })} />
        ))}
      </Field>
      <Text style={styles.help}>O Salinha Bot posta a partida nesse canal marcando @all, e o time confirma ali.</Text>
      <Input label="Jogo" value={draft.game} maxLength={MAX_GAME} placeholder="Valorant, CS2, LoL…" autoComplete="off" onChangeText={(game) => set({ ...draft, game })} />
      <Field label="Dia">
        {dayOptions(new Date()).map((d) => (
          <Chip key={d.date} label={d.label} selected={draft.date === d.date} onPress={() => set({ ...draft, date: d.date })} />
        ))}
      </Field>
      <Field label="Horário">
        <Stepper label="Horário" value={draft.time} onMinus={() => set({ ...draft, time: shiftTime(draft.time, -15) })} onPlus={() => set({ ...draft, time: shiftTime(draft.time, 15) })} />
      </Field>
      <Field label={vagas ? 'Tamanho do time' : 'Jogadores por lado'}>
        <Stepper label="Tamanho" value={String(draft.teamSize)} onMinus={() => set(withSize(draft, draft.teamSize - 1))} onPlus={() => set(withSize(draft, draft.teamSize + 1))} />
      </Field>
      {vagas ? (
        <Field label="Já temos">
          <Stepper
            label="Já temos"
            value={String(draft.filled)}
            onMinus={() => set({ ...draft, filled: Math.max(0, draft.filled - 1) })}
            onPlus={() => set({ ...draft, filled: Math.min(maxFilled(draft), draft.filled + 1) })}
          />
        </Field>
      ) : null}
      <Text style={styles.help}>
        {vagas
          ? `Você e quem já está na call contam como vagas preenchidas. Sobram ${draft.teamSize - 1 - draft.filled} para outros servidores.`
          : 'O primeiro servidor parceiro que aceitar vira o adversário. Depois, cada jogador dos dois times confirma presença.'}
      </Text>
      <Input label="Recado (opcional)" value={draft.note} maxLength={MAX_NOTE} placeholder="Rank, função, se precisa de microfone…" autoComplete="off" onChangeText={(note) => set({ ...draft, note })} error={form.error} />
    </>
  )
}

/** Publicar vagas ou lançar desafio (folha de baixo do celular). */
export function PublishSheet({ servers, onClose, onPublished }: { servers: Server[]; onClose: () => void; onPublished: (match: MatchView) => void }) {
  const form = usePublishForm(servers[0]?.id ?? '')
  const send = async (): Promise<void> => {
    const match = await form.submit()
    if (match) onPublished(match)
  }
  return (
    <ModalSheet title="Publicar em Salinhas em Jogo" onClose={form.sending ? undefined : onClose}>
      <PublishFields form={form} servers={servers} />
      <Button title={form.draft.kind === 'vagas' ? 'Publicar vagas' : 'Lançar desafio'} variant="contrast" loading={form.sending} onPress={() => void send()} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  help: { color: colors.textSecondary, fontSize: fontSize.sm }
})
