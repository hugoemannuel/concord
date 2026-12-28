import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { formatBRL } from '../../../apoio/lib/apoio'
import { Section, Tag, TileGrid } from '../../../team/components/kit/Blocks'
import { ChipsField, SearchField } from '../../../team/components/kit/Fields'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import { useLoad } from '../../../team/hooks/useLoad'
import { fetchApoioReport, type ApoioReport, type ApoioSupporter } from '../../api/envios/apoio'
import { DEFAULT_SORT, nextSort, supporterName, visibleSupporters, type ApoioSort, type ApoioSortKey } from '../../lib/envios/apoio'

const SORTS: { key: ApoioSortKey; label: string }[] = [
  { key: 'position', label: 'Posição' },
  { key: 'total', label: 'Valor' },
  { key: 'last', label: 'Data' },
  { key: 'name', label: 'Nome' }
]

const day = (iso: string): string => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

function campaignLabel(r: ApoioReport): string {
  if (r.closed_at) return `Encerrada em ${day(r.closed_at)}`
  return r.ends_at ? `Aberta até ${day(r.ends_at)}` : 'Sem data de fim'
}

function Supporter({ s }: { s: ApoioSupporter }) {
  const name = supporterName(s)
  return (
    <View accessible style={styles.row}>
      <Text style={styles.position}>{s.position}º</Text>
      <Avatar name={name} uri={s.avatar_url} size={32} />
      <View style={styles.texts}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.detail}>
          @{s.username} · {s.donations === 1 ? '1 Pix' : `${s.donations} Pix`} · último em {day(s.last_at)}
        </Text>
        {s.hidden ? <Tag label="Oculto no top 10" /> : null}
      </View>
      <Text style={styles.value}>{formatBRL(s.total_cents)}</Text>
    </View>
  )
}

interface ReportHeadProps {
  report: ApoioReport
  query: string
  onQuery: (query: string) => void
  sort: ApoioSort
  onSort: (key: ApoioSortKey) => void
}

/** Os números, a busca e a ordem. Tocar na ordem escolhida inverte o sentido. */
function ReportHead({ report, query, onQuery, sort, onSort }: ReportHeadProps) {
  const direction = sort.desc ? 'do maior para o menor' : 'do menor para o maior'
  return (
    <>
      <TileGrid
        tiles={[
          { label: 'Arrecadado', value: formatBRL(report.total_cents) },
          { label: 'Apoiadores', value: String(report.supporters.length) },
          { label: 'Campanha', value: campaignLabel(report) }
        ]}
      />
      <Section title={`Apoiadores (${report.supporters.length})`}>
        <SearchField value={query} onChange={onQuery} placeholder="Buscar por nome ou usuário" />
        <ChipsField legend="Ordenar por" options={SORTS.map(({ key, label }) => ({ value: key, label: key === sort.key ? `${label} (${direction})` : label }))} selected={[sort.key]} onToggle={onSort} />
      </Section>
    </>
  )
}

/** Aba Apoio do painel do time (ADR 0098): só leitura, com nome e valor de cada apoiador. */
export function ApoioTab() {
  const { state, busy, reload } = useLoad(fetchApoioReport, 'apoio')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(DEFAULT_SORT)
  const report = state.status === 'ready' ? state.data : null
  return (
    <ListPane
      items={report ? visibleSupporters(report.supporters, query, sort) : []}
      keyOf={(s) => s.user_id}
      renderItem={(s) => <Supporter s={s} />}
      header={
        <>
          <Notice>Quem apoiou a campanha Coração da Salinha por Pix, com o valor somado. Só o time vê esta lista; a tela pública mostra o top 10 sem valores.</Notice>
          {report ? <ReportHead report={report} query={query} onQuery={setQuery} sort={sort} onSort={(key) => setSort((s) => nextSort(s, key))} /> : null}
        </>
      }
      empty={
        <LoadPane state={state} onRetry={reload} failedText="Não foi possível carregar os apoiadores.">
          {() => <Notice>Ninguém encontrado.</Notice>}
        </LoadPane>
      }
      busy={busy}
      onReload={reload}
    />
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  position: { minWidth: 28, color: colors.textMuted, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs },
  value: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700', fontVariant: ['tabular-nums'] }
})
