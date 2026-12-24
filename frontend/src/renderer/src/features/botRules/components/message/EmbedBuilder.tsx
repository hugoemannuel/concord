import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import IconButton from '../../../../shared/ui/IconButton'
import { PlusIcon, TrashIcon } from '../../../../shared/ui/icons'
import { embedColor } from '../../../botMessages/lib/embedView'
import { ColorSwatch } from '../../../settings/components/profile/controls'
import type { RuleEmbed } from '../../api/rules'
import type { FieldErrors } from '../../lib/problems'
import type { Variable } from '../../lib/variables'
import TemplateField from '../fields/TemplateField'
import TextField from '../fields/TextField'

type EmbedField = NonNullable<RuleEmbed['fields']>[number]

const DEFAULT_COLOR = '#5865f2'
const MAX_FIELDS = 25

/** Campos em duas colunas: nome e valor. */
function FieldList({
  fields,
  errors,
  onChange
}: {
  fields: EmbedField[]
  errors: FieldErrors
  onChange: (fields: EmbedField[]) => void
}): React.JSX.Element {
  const put = (at: number, patch: Partial<EmbedField>): void =>
    onChange(fields.map((f, i) => (i === at ? { ...f, ...patch } : f)))
  return (
    <div className="flex flex-col gap-3">
      {fields.map((f, i) => (
        <div key={i} className="flex items-end gap-2">
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
            <TextField
              label={`Campo ${i + 1}`}
              value={f.name}
              maxLength={256}
              placeholder="ex.: Horário"
              error={errors[`fields[${i}].name`]}
              onChange={(name) => put(i, { name })}
            />
            <TextField
              label={`Valor ${i + 1}`}
              value={f.value}
              maxLength={1024}
              placeholder="ex.: quinta, 20h"
              error={errors[`fields[${i}].value`]}
              onChange={(value) => put(i, { value })}
            />
          </div>
          <IconButton
            icon={TrashIcon}
            size="lg"
            variant="danger"
            label={`Tirar o campo ${i + 1}`}
            onClick={() => onChange(fields.filter((_, n) => n !== i))}
          />
        </div>
      ))}
      {fields.length < MAX_FIELDS && (
        <Button
          variant="ghost"
          size="sm"
          icon={PlusIcon}
          className="self-start max-sm:min-h-10"
          onClick={() => onChange([...fields, { name: '', value: '', inline: true }])}
        >
          Pôr um campo
        </Button>
      )}
    </div>
  )
}

/** Um cartão: título, texto, cor e, para quem quiser, imagem, rodapé e campos. */
export default function EmbedBuilder({
  embed,
  variables,
  serverId,
  errors,
  onChange,
  onRemove
}: {
  embed: RuleEmbed
  variables: Variable[]
  serverId?: string
  /** Caminhos a partir do embed: "title", "fields[0].name". */
  errors: FieldErrors
  onChange: (embed: RuleEmbed) => void
  onRemove: () => void
}): React.JSX.Element {
  const [more, setMore] = useState(Boolean(embed.image || embed.footer || embed.fields?.length))
  const set = (patch: Partial<RuleEmbed>): void => onChange({ ...embed, ...patch })
  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-lg border border-subtle bg-fg/3 p-3">
      <TemplateField
        label="Título do cartão"
        multiline={false}
        value={embed.title ?? ''}
        maxLength={256}
        variables={variables}
        serverId={serverId}
        error={errors.title}
        onChange={(title) => set({ title })}
      />
      <TemplateField
        label="Texto do cartão"
        value={embed.description ?? ''}
        maxLength={4096}
        variables={variables}
        serverId={serverId}
        error={errors.description}
        onChange={(description) => set({ description })}
      />
      <div className="flex flex-wrap items-center gap-2">
        <ColorSwatch label="Cor do cartão" value={embedColor(embed.color) ?? DEFAULT_COLOR} onChange={(color) => set({ color })} />
        {!more && (
          <Button variant="ghost" size="sm" className="min-h-10" onClick={() => setMore(true)}>
            Imagem, rodapé e campos
          </Button>
        )}
        <Button variant="ghost" size="sm" icon={TrashIcon} className="min-h-10 text-danger" onClick={onRemove}>
          Tirar o cartão
        </Button>
      </div>
      {(embed.author || embed.thumbnail || embed.url || embed.timestamp) && (
        <p className="text-ds-xs text-muted">Este cartão tem mais partes (autor, miniatura, link ou data), que ficam como estão.</p>
      )}
      {more && (
        <>
          <TextField
            label="Endereço da imagem"
            type="url"
            inputMode="url"
            value={embed.image?.url ?? ''}
            maxLength={2048}
            placeholder="https://…"
            hint="A Salinha guarda uma cópia: quem lê não carrega nada de fora."
            error={errors['image.url']}
            onChange={(url) => set({ image: url ? { url } : undefined })}
          />
          <TextField
            label="Rodapé"
            value={embed.footer?.text ?? ''}
            maxLength={2048}
            error={errors['footer.text']}
            onChange={(text) => set({ footer: text ? { ...embed.footer, text } : undefined })}
          />
          <FieldList fields={embed.fields ?? []} errors={errors} onChange={(fields) => set({ fields })} />
        </>
      )}
    </div>
  )
}
