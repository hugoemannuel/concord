import { useState } from 'react'
import { API_BASE_URL } from '../../../../../shared/lib/config'
import { useHoverActive } from '../../../../../shared/hooks/useHoverActive'
import { CircleSlashIcon, SearchIcon, UndoIcon } from '../../../../../shared/ui/icons'
import Input from '../../../../../shared/ui/Input'
import SectionHeader from '../../../../../shared/ui/SectionHeader'
import { mediaLayers } from '../../../../profile/lib/cosmetics'
import {
  DECORATION_CATEGORIES,
  DECORATION_NONE_ID,
  decorationUrl,
  filterDecorations,
  groupDecorationsByCategory,
  type DecorationFilter,
  type DecorationPreset
} from '../../../../profile/lib/decorationCatalog'

const CARD_BASE =
  'group relative flex flex-col items-center justify-center rounded-xl border p-2.5 transition-colors cursor-pointer focus-ring'
const CARD_ON = 'border-brand bg-brand/15 text-strong'
const CARD_OFF = 'border-subtle bg-secondary text-secondary hover:border-normal hover:bg-fg/10'

function SpecialOptionCard({
  label,
  selected,
  icon,
  onSelect
}: {
  label: string
  selected: boolean
  icon: React.ReactNode
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`${CARD_BASE} min-h-24 gap-2 ${selected ? CARD_ON : CARD_OFF}`}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-floating text-strong">
        {icon}
      </span>
      <span className="text-center text-ds-xs font-semibold leading-tight">{label}</span>
    </button>
  )
}

function PresetCard({
  preset,
  selected,
  onSelect
}: {
  preset: DecorationPreset
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  const { active, bind } = useHoverActive()
  const [loadedMoving, setLoadedMoving] = useState<string | null>(null)
  const url = decorationUrl(preset.id)
  const { still, moving } = mediaLayers(url, API_BASE_URL, {
    animate: 'hover',
    active
  })
  const hideStill = Boolean(moving && loadedMoving === moving)

  return (
    <button
      type="button"
      aria-label={preset.name}
      aria-pressed={selected}
      title={preset.name}
      onClick={onSelect}
      {...bind}
      className={`${CARD_BASE} aspect-square ${selected ? CARD_ON : CARD_OFF}`}
    >
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="size-[53px] rounded-full border border-subtle bg-floating/80"
        />
        {still && (
          <img
            src={still}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className={`pointer-events-none absolute inset-0 h-full w-full object-contain select-none${hideStill ? ' invisible' : ''}`}
          />
        )}
        {moving && (
          <img
            src={moving}
            alt=""
            draggable={false}
            onLoad={() => setLoadedMoving(moving)}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain select-none"
          />
        )}
      </div>
      <span className="mt-1 w-full truncate text-center text-ds-xs font-medium text-strong">
        {preset.name}
      </span>
    </button>
  )
}

function CategoryChips({
  filter,
  onFilter
}: {
  filter: DecorationFilter
  onFilter: (next: DecorationFilter) => void
}): React.JSX.Element {
  const chips: { id: DecorationFilter; label: string }[] = [
    { id: 'all', label: 'Todas' },
    { id: 'animated', label: 'Animadas' },
    ...DECORATION_CATEGORIES.map((c) => ({ id: c.id as DecorationFilter, label: c.label }))
  ]
  return (
    <div
      role="tablist"
      aria-label="Categorias de molduras"
      className="flex gap-1.5 overflow-x-auto pb-1"
    >
      {chips.map((chip) => {
        const active = filter === chip.id
        return (
          <button
            key={chip.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onFilter(chip.id)}
            className={`min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-3 text-ds-xs font-semibold transition-colors focus-ring ${
              active
                ? 'border-brand bg-brand text-white'
                : 'border-subtle bg-secondary text-secondary hover:border-normal hover:text-strong'
            }`}
          >
            {chip.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Busca, chips de categoria e grade 3 colunas de presets de moldura.
 * Cards usam o quadro parado em repouso e montam a animação só em hover/foco.
 */
export default function DecorationGrid({
  selectedId,
  allowInherit,
  query,
  filter,
  onQueryChange,
  onFilterChange,
  onSelect
}: {
  selectedId: string | null
  allowInherit: boolean
  query: string
  filter: DecorationFilter
  onQueryChange: (value: string) => void
  onFilterChange: (next: DecorationFilter) => void
  onSelect: (id: string | null) => void
}): React.JSX.Element {
  const filtered = filterDecorations(query, filter)
  const groups = groupDecorationsByCategory(filtered)
  const noneValue = allowInherit ? DECORATION_NONE_ID : null

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Buscar moldura..."
          aria-label="Buscar moldura"
          className="pl-9"
        />
      </div>
      <CategoryChips filter={filter} onFilter={onFilterChange} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {allowInherit && (
            <SpecialOptionCard
              label="Usar padrão do perfil"
              selected={selectedId === null}
              icon={<UndoIcon className="size-5" />}
              onSelect={() => onSelect(null)}
            />
          )}
          <SpecialOptionCard
            label="Nenhum"
            selected={selectedId === noneValue}
            icon={<CircleSlashIcon className="size-5" />}
            onSelect={() => onSelect(noneValue)}
          />
        </div>
        {groups.length === 0 ? (
          <p className="py-6 text-center text-ds-sm text-muted">
            Nenhuma moldura encontrada para essa busca.
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.category} className="flex flex-col gap-2">
              <SectionHeader>{group.label}</SectionHeader>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {group.items.map((preset) => (
                  <PresetCard
                    key={preset.id}
                    preset={preset}
                    selected={selectedId === preset.id}
                    onSelect={() => onSelect(preset.id)}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  )
}
