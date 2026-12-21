import StyledName from '../../profile/components/StyledName'
import { ChipGroup, ColorSwatch } from '../../settings/components/profile/controls'
import { parseColorCss, roleColorCss } from '../lib/permissions'
import { styleEdits, type RoleDraft, type RoleEdits } from '../lib/roleEdits'
import { rolePaint, type RoleColorStyle } from '../lib/rolePaint'

const SWATCHES = [
  0x1abc9c, 0x2ecc71, 0x3498db, 0x9b59b6, 0xe91e63, 0xf1c40f, 0xe67e22, 0xe74c3c, 0x95a5a6, 0x607d8b
]

const STYLES: { id: RoleColorStyle; label: string }[] = [
  { id: 'solid', label: 'Lisa' },
  { id: 'gradient', label: 'Degradê' },
  { id: 'holographic', label: 'Holográfica' }
]

const FALLBACK_COLOR = '#99aab5'

type Change = <K extends keyof RoleEdits>(field: K, value: RoleEdits[K]) => void

/** Cor lisa: sem cor, as prontas ou qualquer outra. */
function SolidColors({ color, onChange }: { color: number | null; onChange: Change }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onChange('color', null)}
        aria-label="Sem cor"
        title="Sem cor"
        className={`h-7 w-7 cursor-pointer rounded-full border text-ds-xs text-muted ${
          color === null ? 'border-[var(--text-strong)]' : 'border-normal'
        }`}
      >
        ∅
      </button>
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange('color', c)}
          aria-label={`Cor ${roleColorCss(c)}`}
          className={`h-7 w-7 cursor-pointer rounded-full border-2 ${
            color === c ? 'border-[var(--text-strong)]' : 'border-transparent'
          }`}
          style={{ background: roleColorCss(c) }}
        />
      ))}
      <input
        type="color"
        aria-label="Escolher outra cor"
        value={roleColorCss(color) ?? FALLBACK_COLOR}
        onChange={(e) => onChange('color', parseColorCss(e.target.value))}
        className="h-7 w-9 cursor-pointer rounded border border-normal bg-transparent p-0"
      />
    </div>
  )
}

/** As duas cores do degradê. */
function GradientColors({ draft, onChange }: { draft: RoleDraft; onChange: Change }): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-2">
      <ColorSwatch
        label="Primeira cor"
        value={roleColorCss(draft.color) ?? FALLBACK_COLOR}
        onChange={(css) => onChange('color', parseColorCss(css))}
      />
      <ColorSwatch
        label="Segunda cor"
        value={roleColorCss(draft.colorSecondary) ?? FALLBACK_COLOR}
        onChange={(css) => onChange('colorSecondary', parseColorCss(css))}
      />
    </div>
  )
}

/** Cor do cargo no editor: o estilo, as cores dele e a prévia do nome. */
export default function RoleColorField({
  draft,
  onChange
}: {
  draft: RoleDraft
  onChange: Change
}): React.JSX.Element {
  const paint = rolePaint({
    color: draft.color ?? (draft.colorStyle === 'holographic' ? 0 : null),
    color_style: draft.colorStyle,
    color_secondary: draft.colorSecondary
  })
  const pickStyle = (style: RoleColorStyle): void => {
    const edits = styleEdits(draft, style)
    onChange('colorStyle', edits.colorStyle)
    if (edits.color !== undefined) onChange('color', edits.color)
    if (edits.colorSecondary !== undefined) onChange('colorSecondary', edits.colorSecondary)
  }
  return (
    <div>
      <p className="mb-2 text-ds-sm font-medium text-secondary">Cor do cargo</p>
      <ChipGroup
        label="Estilo da cor"
        className="mb-3 max-w-md grid-cols-[repeat(auto-fit,minmax(6rem,1fr))]"
        options={STYLES}
        value={draft.colorStyle}
        onPick={(id) => pickStyle(id as RoleColorStyle)}
      />
      {draft.colorStyle === 'solid' && <SolidColors color={draft.color} onChange={onChange} />}
      {draft.colorStyle === 'gradient' && <GradientColors draft={draft} onChange={onChange} />}
      <p
        className="mt-3 truncate text-ds-md font-medium text-strong"
        style={paint && { color: paint.color }}
      >
        <StyledName name={draft.name.trim() || 'Nome'} style={null} rolePaint={paint} />
      </p>
      <p className="mt-2 text-ds-xs text-muted">
        O nome de quem tem o cargo aparece com essa cor (vale a do cargo mais alto que tem cor).
        {draft.colorStyle !== 'solid' &&
          ' O degradê se move ao passar o mouse. Quem usa uma versão antiga do app vê só a primeira cor.'}
      </p>
    </div>
  )
}
