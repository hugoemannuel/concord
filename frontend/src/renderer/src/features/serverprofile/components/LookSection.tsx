import { showToast } from '../../../shared/store/toastStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useProfileDraft } from '../hooks/useProfileDraft'
import LookPreview from './look/LookPreview'
import StarterPicker from './look/StarterPicker'
import ThemeImageField from './look/ThemeImageField'
import ProfileEditorLayout, { EditorField, EditorLoading, UnsavedBar } from './ProfileEditorLayout'

/** Seção "Fundo": o que quem está no servidor vê. */
export default function LookSection(): React.JSX.Element {
  const serverId = useServerStore((s) => s.currentServer?.id)
  return serverId ? <LookForm key={serverId} serverId={serverId} /> : <EditorLoading />
}

function LookForm({ serverId }: { serverId: string }): React.JSX.Element {
  const serverName = useServerStore((s) => s.currentServer?.name ?? '')
  const form = useProfileDraft(serverId)
  const { draft } = form
  if (!draft) return <EditorLoading />
  const save = async (): Promise<void> => {
    if (await form.save()) showToast.success('Fundo atualizado!')
  }
  return (
    <ProfileEditorLayout
      previewLabel="Topo da lista de canais"
      preview={<LookPreview banner={draft.banner} serverName={serverName} />}
      bar={form.dirty && <UnsavedBar saving={form.saving} onReset={form.reset} onSave={() => void save()} />}
    >
      <EditorField
        title="Tema de fundo"
        hint="Cada membro vê este fundo enquanto está no servidor; quem preferir desliga em Aparência, nas Configurações."
      >
        <StarterPicker value={draft.theme.starter} onChange={(starter) => form.change({ theme: { ...draft.theme, starter } })} />
      </EditorField>
      <EditorField title="Imagem de fundo">
        <ThemeImageField serverId={serverId} theme={draft.theme} onChange={(theme) => form.change({ theme })} />
      </EditorField>
    </ProfileEditorLayout>
  )
}
