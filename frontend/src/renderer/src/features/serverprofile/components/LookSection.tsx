import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { UndoIcon } from '../../../shared/ui/icons'
import { useServerStore } from '../../servers/store/serverStore'
import type { ServerTheme } from '../api/serverProfile'
import { useProfileDraft } from '../hooks/useProfileDraft'
import { DEFAULT_SERVER_THEME, sameTheme } from '../lib/themeCustom'
import CustomColorsField from './look/CustomColorsField'
import LookPreview from './look/LookPreview'
import StarterPicker from './look/StarterPicker'
import ThemeImageField from './look/ThemeImageField'
import ProfileEditorLayout, { EditorField, EditorLoading, UnsavedBar } from './ProfileEditorLayout'

/** Seção "Fundo": o que quem está no servidor vê. */
export default function LookSection(): React.JSX.Element {
  const serverId = useServerStore((s) => s.currentServer?.id)
  return serverId ? <LookForm key={serverId} serverId={serverId} /> : <EditorLoading />
}

/** Volta tudo (tema, cores e imagem) no rascunho; como o resto, só vale ao salvar. */
function RestoreDefault({ theme, onChange }: { theme: ServerTheme; onChange: (next: ServerTheme) => void }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Button
        variant="ghost"
        icon={UndoIcon}
        disabled={sameTheme(theme, DEFAULT_SERVER_THEME)}
        onClick={() => onChange(DEFAULT_SERVER_THEME)}
      >
        Restaurar padrão
      </Button>
      <p className="min-w-0 text-ds-xs text-muted">Tira o tema, as cores e a imagem. Só vale depois de salvar.</p>
    </div>
  )
}

function LookForm({ serverId }: { serverId: string }): React.JSX.Element {
  const serverName = useServerStore((s) => s.currentServer?.name ?? '')
  const form = useProfileDraft(serverId)
  const { draft } = form
  if (!draft) return <EditorLoading />
  const { theme } = draft
  const change = (next: ServerTheme): void => form.change({ theme: next })
  const save = async (): Promise<void> => {
    if (await form.save()) showToast.success('Fundo atualizado!')
  }
  return (
    <ProfileEditorLayout
      preview={<LookPreview theme={theme} banner={draft.banner} serverName={serverName} />}
      bar={form.dirty && <UnsavedBar saving={form.saving} onReset={form.reset} onSave={() => void save()} />}
    >
      <EditorField
        title="Tema de fundo"
        hint="Cada membro vê este fundo enquanto está no servidor; quem preferir desliga em Aparência, nas Configurações."
      >
        <StarterPicker theme={theme} onChange={change} />
        <CustomColorsField theme={theme} onChange={change} />
      </EditorField>
      <EditorField title="Imagem de fundo">
        <ThemeImageField serverId={serverId} theme={theme} onChange={change} />
      </EditorField>
      <EditorField>
        <RestoreDefault theme={theme} onChange={change} />
      </EditorField>
    </ProfileEditorLayout>
  )
}
