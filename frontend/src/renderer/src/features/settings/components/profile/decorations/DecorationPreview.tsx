import Avatar from '../../../../../shared/ui/Avatar'
import {
  DECORATION_CATEGORIES,
  type DecorationPreset
} from '../../../../profile/lib/decorationCatalog'

const SURFACE = 'var(--bg-floating)'

function categoryLabel(preset: DecorationPreset): string {
  return DECORATION_CATEGORIES.find((c) => c.id === preset.category)?.label ?? ''
}

function PreviewInfoCard({
  preset,
  mode
}: {
  preset?: DecorationPreset
  mode: 'none' | 'inherit' | 'preset'
}): React.JSX.Element {
  const title =
    mode === 'inherit'
      ? 'Usar padrão do perfil'
      : (preset?.name ?? 'Nenhum')
  const subtitle =
    mode === 'inherit'
      ? 'Este servidor herda a moldura configurada no seu perfil global.'
      : (preset?.description ?? 'Seu avatar aparece sem nenhuma moldura ao redor.')

  return (
    <div className="rounded-xl border border-subtle bg-secondary p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ds-md font-bold text-strong">{title}</span>
        {preset && (
          <span className="rounded-full border border-subtle bg-floating px-2.5 py-0.5 text-ds-xs font-medium text-secondary">
            {preset.animated ? 'Animada' : 'Estática'}
          </span>
        )}
      </div>
      {preset && (
        <p className="mt-0.5 text-ds-xs font-medium text-muted">{categoryLabel(preset)}</p>
      )}
      <p className="mt-1.5 text-ds-sm text-secondary">{subtitle}</p>
    </div>
  )
}

/**
 * Prévia ao vivo estilo Discord: avatar grande animando + coluna lateral com
 * 4 tamanhos reais (com e sem status) + cartão com nome e tipo da moldura.
 */
export default function DecorationPreview({
  name,
  avatarUrl,
  decorationUrl,
  preset,
  mode
}: {
  name: string
  avatarUrl?: string | null
  decorationUrl: string | null
  preset?: DecorationPreset
  mode: 'none' | 'inherit' | 'preset'
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-stretch gap-3">
        <div className="flex min-h-[148px] flex-1 items-center justify-center rounded-xl border border-subtle bg-floating p-4 md:min-h-[196px]">
          <Avatar
            name={name}
            avatarUrl={avatarUrl}
            decorationUrl={decorationUrl}
            animate="always"
            size={96}
            cutoutColor={SURFACE}
          />
        </div>
        <div
          aria-label="Tamanhos em miniatura"
          className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-subtle bg-floating px-3 py-3"
        >
          <Avatar
            name={name}
            avatarUrl={avatarUrl}
            decorationUrl={decorationUrl}
            animate="hover"
            size={40}
            cutoutColor={SURFACE}
          />
          <Avatar
            name={name}
            avatarUrl={avatarUrl}
            decorationUrl={decorationUrl}
            animate="hover"
            size={28}
            cutoutColor={SURFACE}
          />
          <Avatar
            name={name}
            avatarUrl={avatarUrl}
            decorationUrl={decorationUrl}
            animate="hover"
            size={40}
            status="online"
            cutoutColor={SURFACE}
          />
          <Avatar
            name={name}
            avatarUrl={avatarUrl}
            decorationUrl={decorationUrl}
            animate="hover"
            size={28}
            status="online"
            cutoutColor={SURFACE}
            className="max-md:hidden"
          />
        </div>
      </div>
      <PreviewInfoCard preset={preset} mode={mode} />
    </div>
  )
}
