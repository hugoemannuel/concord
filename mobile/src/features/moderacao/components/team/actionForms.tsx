import { useState } from 'react'
import { Button } from '../../../../shared/ui/Button'
import { SelectField } from '../../../../shared/ui/SelectField'
import { ChipsField, TextAreaField } from '../../../team/components/kit/Fields'
import { cleanProfile, sendNotice, suspendAccount, type ProfileItem, type RuleId } from '../../api/moderacao'
import { DEADLINES, DEFAULT_REASON, DURATIONS, ITEM_IDS, ITEMS, MAX_REASON, MAX_TEXT, readyText, reportedItems, RULE_IDS, RULES, textAfterRule } from '../../lib/rules'
import { ActionSheet, type ActionFormProps } from './ActionSheet'

const toggled = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

const ITEM_OPTIONS = ITEM_IDS.map((value) => ({ value, label: ITEMS[value] }))
const RULE_OPTIONS = RULE_IDS.map((value) => ({ value, label: RULES[value].label }))

function ItemsField({ legend, items, onChange }: { legend: string; items: ProfileItem[]; onChange: (items: ProfileItem[]) => void }) {
  return <ChipsField legend={legend} multiple options={ITEM_OPTIONS} selected={items} onToggle={(i) => onChange(toggled(items, i))} />
}

export function NoticeForm(form: ActionFormProps) {
  const { report, run } = form
  const kind = report.target_type
  const serverName = report.evidence_snapshot.server?.name
  const [rule, setRule] = useState<RuleId>('violencia')
  const [text, setText] = useState(readyText('violencia', kind, serverName))
  const [items, setItems] = useState(() => reportedItems(report))
  const [days, setDays] = useState(3)
  const ready = readyText(rule, kind, serverName)
  const changeRule = (next: string): void => {
    const to = next as RuleId
    setText(textAfterRule(text, rule, to, kind, serverName))
    setRule(to)
  }

  return (
    <ActionSheet
      form={form}
      title={kind === 'server' ? 'Avisar o dono do servidor' : 'Avisar a pessoa'}
      hint="Vai na DM do Salinha Bot. Quem denunciou não é revelado. No fim do prazo nada acontece sozinho: a denúncia volta para “Em aberto” e você decide."
      submit="Enviar aviso"
      disabled={!text.trim()}
      onSubmit={() => run(() => sendNotice(report.id, { rule, items, days, text }), 'Aviso enviado. A denúncia foi para “Aguardando resposta”.')}
    >
      <SelectField label="Motivo (já traz uma mensagem pronta)" value={rule} options={RULE_OPTIONS} onChange={changeRule} />
      {kind === 'profile' ? <ItemsField legend="O que precisa mudar" items={items} onChange={setItems} /> : null}
      <ChipsField legend="Prazo para responder" options={DEADLINES} selected={[days]} onToggle={setDays} />
      <TextAreaField
        label="Mensagem para a pessoa (pode editar)"
        value={text}
        max={MAX_TEXT}
        placeholder="Escreva o que está errado e o que a pessoa precisa fazer"
        onChange={setText}
      />
      {ready && text !== ready ? <Button title="Voltar à mensagem pronta" variant="secondary" onPress={() => setText(ready)} /> : null}
    </ActionSheet>
  )
}

export function CleanForm(form: ActionFormProps) {
  const { report, run } = form
  const [items, setItems] = useState(() => reportedItems(report))
  return (
    <ActionSheet
      form={form}
      title="Remover do perfil"
      hint="A imagem volta à padrão e o texto fica vazio. A pessoa recebe uma DM dizendo o que saiu, e a prova continua guardada aqui."
      submit="Remover do perfil"
      danger
      disabled={items.length === 0}
      onSubmit={() => run(() => cleanProfile(report.id, items), 'Itens removidos do perfil.')}
    >
      <ItemsField legend="O que sai agora" items={items} onChange={setItems} />
    </ActionSheet>
  )
}

export function SuspendForm(form: ActionFormProps) {
  const { report, run } = form
  const [days, setDays] = useState(7)
  const [reason, setReason] = useState(DEFAULT_REASON)
  return (
    <ActionSheet
      form={form}
      title="Suspender a conta"
      hint="Ela sai de todos os aparelhos agora. Quando o prazo acaba, a conta volta sozinha."
      submit="Suspender"
      danger
      disabled={!reason.trim()}
      onSubmit={() => run(() => suspendAccount(report.id, days, reason), 'Conta suspensa.')}
    >
      <ChipsField legend="Por quanto tempo" options={DURATIONS} selected={[days]} onToggle={setDays} />
      <TextAreaField label="Motivo que a pessoa vai ler" value={reason} max={MAX_REASON} onChange={setReason} />
    </ActionSheet>
  )
}
