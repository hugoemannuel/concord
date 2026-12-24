import { useEffect, useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { onWsEvent } from '../../../shared/api/ws'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { useSavedProfiles, type SavedProfilesView } from '../hooks/useSavedProfiles'
import { handleSavedProfilesEvent } from '../lib/savedProfilesEvents'
import { MAX_SAVED_PROFILE_NAME, MAX_SAVED_PROFILES, savedProfileNameError, SAVING_NEW, submitSavedName, suggestSavedName, type SavedProfile } from '../lib/savedProfiles'
import { useSavedProfilesStore } from '../store/savedProfilesStore'
import { SavedProfileCard } from './SavedProfileCard'

type Dialog = { kind: 'create' } | { kind: 'rename' | 'update' | 'delete'; item: SavedProfile }

/** O nome do perfil salvo: ao salvar o de agora e ao renomear. */
function NameSheet({ view, item, onClose }: { view: SavedProfilesView; item?: SavedProfile; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? suggestSavedName(view.items))
  const [touched, setTouched] = useState(false)
  const error = savedProfileNameError(name, view.items, item?.id)
  const busy = view.busy !== null
  const submit = async (): Promise<void> => {
    setTouched(true)
    if (await submitSavedName(name, error, busy, (n) => (item ? view.rename(item.id, n) : view.save(n)))) onClose()
  }
  return (
    <ModalSheet title={item ? 'Renomear perfil' : 'Salvar perfil atual'} onClose={busy ? undefined : onClose}>
      <Input label="Nome do perfil" value={name} maxLength={MAX_SAVED_PROFILE_NAME * 2} error={touched ? (error ?? undefined) : undefined} onChangeText={setName} />
      <Button title={item ? 'Renomear' : 'Salvar'} variant="contrast" loading={busy} disabled={touched && error !== null} onPress={() => void submit()} />
    </ModalSheet>
  )
}

function Dialogs({ view, dialog, onClose }: { view: SavedProfilesView; dialog: Dialog; onClose: () => void }) {
  if (dialog.kind === 'create') return <NameSheet view={view} onClose={onClose} />
  const { item } = dialog
  if (dialog.kind === 'rename') return <NameSheet view={view} item={item} onClose={onClose} />
  if (dialog.kind === 'delete') {
    return (
      <ConfirmSheet title={`Excluir "${item.name}"?`} confirmLabel="Excluir" onClose={onClose} onConfirm={async () => void (await view.remove(item.id))}>
        O perfil salvo some da lista. Seu perfil atual não muda.
      </ConfirmSheet>
    )
  }
  return (
    <ConfirmSheet title={`Atualizar "${item.name}"?`} confirmLabel="Atualizar" onClose={onClose} onConfirm={async () => void (await view.update(item.id))}>
      O perfil salvo fica igual ao seu perfil atual (foto, banner e textos). O que estava guardado nele se perde; o nome continua o mesmo.
    </ConfirmSheet>
  )
}

/** Perfis salvos (Configurações › Perfis): guarda o perfil como está e troca entre os salvos com um toque. */
export function SavedProfilesPanel() {
  const view = useSavedProfiles()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  useEffect(() => onWsEvent((event) => handleSavedProfilesEvent({ type: event.type, payload: event.payload }, { refresh: () => void useSavedProfilesStore.getState().sync() })), [])
  if (!view.user) return null
  return (
    <SettingsBlock title={`Perfis salvos (${view.items.length}/${MAX_SAVED_PROFILES})`} hint="Guarde o perfil como está agora e troque com um toque.">
      <Button title="Salvar perfil atual" variant="secondary" loading={view.busy === SAVING_NEW} disabled={!view.canSave || view.busy !== null} onPress={() => setDialog({ kind: 'create' })} />
      {view.canSave ? null : <Text style={styles.muted}>Exclua um perfil salvo para salvar outro.</Text>}
      {view.loaded && view.items.length === 0 ? <Text style={styles.muted}>Nenhum perfil salvo ainda.</Text> : null}
      {view.items.map((item) => (
        <SavedProfileCard
          key={item.id}
          item={item}
          current={item.id === view.currentId}
          busy={view.busy !== null}
          onApply={() => view.choose(item)}
          onRename={() => setDialog({ kind: 'rename', item })}
          onUpdate={() => setDialog({ kind: 'update', item })}
          onDelete={() => setDialog({ kind: 'delete', item })}
        />
      ))}
      {dialog ? <Dialogs view={view} dialog={dialog} onClose={() => setDialog(null)} /> : null}
      {view.pendingApply ? (
        <ConfirmSheet title={`Usar "${view.pendingApply.name}"?`} confirmLabel="Usar perfil" onClose={view.cancelApply} onConfirm={view.confirmApply}>
          Seu perfil atual não está salvo e vai ser substituído. Para voltar a ele depois, cancele e use “Salvar perfil atual” antes.
        </ConfirmSheet>
      ) : null}
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({ muted: { color: colors.textMuted, fontSize: fontSize.sm } })
