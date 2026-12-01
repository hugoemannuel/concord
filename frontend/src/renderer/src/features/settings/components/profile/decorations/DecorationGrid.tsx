import { useState } from 'react'
import { API_BASE_URL } from '../../../../../shared/lib/config'
import { useHoverActive } from '../../../../../shared/hooks/useHoverActive'
import { ArrowLeftIcon, CircleSlashIcon, SearchIcon, UndoIcon } from '../../../../../shared/ui/icons'
import Button from '../../../../../shared/ui/Button'
import Input from '../../../../../shared/ui/Input'
import SectionHeader from '../../../../../shared/ui/SectionHeader'
import { mediaLayers } from '../../../../profile/lib/cosmetics'
import {
  DECORATION_CATEGORIES,
  DECORATION_NONE_ID,
  DECORATION_PRESETS,
  decorationStillUrl,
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

const SAMPLES_BY_CATEGORY: Record<string, string[]> = {
  all: ['fumaca_neon', 'elo_desafiante', 'luffy_chapeu_palha'],
  animated: ['fumaca_neon', 'fogo_vivo', 'naruto_nove_caudas'],
  lendas_anime: ['luffy_chapeu_palha', 'naruto_nove_caudas', 'zoro_tres_espadas'],
  elos_brasoes: ['elo_ferro', 'elo_bronze', 'elo_desafiante'],
  energia: ['fumaca_neon', 'portal_galactico', 'chamas_violeta'],
  fofo: ['macacao_panda', 'gato_preto', 'gato_branco'],
  elementos: ['fogo_vivo', 'chamas_azuis', 'gelo_cristalino'],
  natureza: ['valsa_borboletas', 'rosas_brancas', 'sakura_caindo'],
  cyberpunk: ['hud_neon_rosa', 'circuito_ciano', 'glitch_rgb'],
  fantasia: ['asas_anjo', 'asas_sombrias', 'coroa_real'],
  sombrio: ['caveiras_fumaca', 'teia_aranha', 'morcegos_noturnos'],
  anime: ['espirito_azul', 'aura_dourada_batalha', 'petalas_batalha'],
  cultura_japonesa: ['portal_torii', 'onda_kanagawa', 'lanternas_chochin'],
  retro: ['moldura_8bit_dourada', 'coracoes_pixel', 'coracoes_pixel_rosa'],
  minimalista: ['gradiente_aurora', 'brilho_sutil', 'confete_festivo']
}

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

function CategoryCard({
  id,
  label,
  count,
  selected,
  onSelect
}: {
  id: string
  label: string
  count: number
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  const sampleIds = SAMPLES_BY_CATEGORY[id] ?? []
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer focus-ring ${
        selected ? CARD_ON : CARD_OFF
      }`}
    >
      <div className="flex items-start justify-between gap-1.5 w-full">
        <span className="font-semibold text-ds-xs text-strong leading-tight truncate">{label}</span>
        <span className="shrink-0 rounded-full bg-floating px-1.5 py-0.5 text-ds-xs font-medium text-muted">
          {count}
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 overflow-hidden">
        {sampleIds.map((sampleId) => {
          const sampleUrl = decorationStillUrl(sampleId)
          if (!sampleUrl) return null
          const src = `${API_BASE_URL}${sampleUrl}`
          return (
            <div
              key={sampleId}
              className="relative size-7 shrink-0 rounded-full border border-subtle bg-floating/60 p-0.5"
            >
              <img
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="h-full w-full object-contain pointer-events-none select-none"
              />
            </div>
          )
        })}
      </div>
    </button>
  )
}

function CategoryNavHeader({
  activeFilter,
  activeLabel,
  count,
  onFilterChange
}: {
  activeFilter: DecorationFilter
  activeLabel: string
  count: number
  onFilterChange: (next: DecorationFilter) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-subtle bg-secondary/60 p-2.5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onFilterChange('all')}
        className="inline-flex items-center gap-1.5 text-ds-xs font-semibold text-strong hover:text-brand"
      >
        <ArrowLeftIcon className="size-4" />
        Todas as categorias
      </Button>
      <div className="flex items-center gap-2">
        <span className="text-ds-xs text-muted">
          {activeLabel} ({count})
        </span>
        <select
          value={activeFilter}
          onChange={(e) => onFilterChange(e.target.value as DecorationFilter)}
          aria-label="Mudar categoria"
          className="rounded-lg border border-subtle bg-floating px-2 py-1 text-ds-xs font-medium text-strong focus-ring cursor-pointer"
        >
          <option value="all">Todas as categorias</option>
          <option value="animated">Animadas</option>
          {DECORATION_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>
    </div>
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

/**
 * Catálogo de molduras com busca, organização em cards com scroll vertical.
 * Cards de categorias exibem contagem e prévias em miniatura.
 * Cards de presets usam o quadro parado em repouso e montam a animação só em hover/foco.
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
  const isSearching = query.trim().length > 0
  const isFiltered = filter !== 'all'

  const activeCategoryLabel =
    filter === 'animated'
      ? 'Animadas'
      : DECORATION_CATEGORIES.find((c) => c.id === filter)?.label ?? 'Todas'

  const categoryCards: { id: DecorationFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Todas', count: DECORATION_PRESETS.length },
    {
      id: 'animated',
      label: 'Animadas',
      count: DECORATION_PRESETS.filter((p) => p.animated).length
    },
    ...DECORATION_CATEGORIES.map((c) => ({
      id: c.id as DecorationFilter,
      label: c.label,
      count: DECORATION_PRESETS.filter((p) => p.category === c.id).length
    }))
  ]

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

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
        {/* Quando filtrado por categoria específica, exibe o card de navegação */}
        {isFiltered && !isSearching && (
          <CategoryNavHeader
            activeFilter={filter}
            activeLabel={activeCategoryLabel}
            count={filtered.length}
            onFilterChange={onFilterChange}
          />
        )}

        {/* Opções especiais: Usar padrão do perfil e Nenhum */}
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

        {/* Seção de Categorias em Cards com scroll vertical (quando em 'all' e sem busca) */}
        {!isFiltered && !isSearching && (
          <section className="flex flex-col gap-2">
            <SectionHeader>Categorias</SectionHeader>
            <div
              role="tablist"
              aria-label="Categorias de molduras"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
            >
              {categoryCards.map((card) => (
                <CategoryCard
                  key={card.id}
                  id={card.id}
                  label={card.label}
                  count={card.count}
                  selected={filter === card.id}
                  onSelect={() => onFilterChange(card.id)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Mensagem de busca vazia */}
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
