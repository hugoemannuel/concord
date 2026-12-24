import Button from '../../../../shared/ui/Button'
import { ListIcon, PlusIcon } from '../../../../shared/ui/icons'
import type { RuleAction, RuleEmbed } from '../../api/rules'
import { errorsUnder, type FieldErrors } from '../../lib/problems'
import type { Variable } from '../../lib/variables'
import TemplateField from '../fields/TemplateField'
import ButtonsBuilder from './ButtonsBuilder'
import EmbedBuilder from './EmbedBuilder'

const MAX_EMBEDS = 10

/** Texto, cartões e botões de uma mensagem do bot. */
export default function MessageEditor({
  action,
  variables,
  serverId,
  errors,
  onChange
}: {
  action: RuleAction
  variables: Variable[]
  serverId?: string
  errors: FieldErrors
  onChange: (patch: Partial<RuleAction>) => void
}): React.JSX.Element {
  const embeds = action.embeds ?? []
  const putEmbed = (at: number, next: RuleEmbed | null): void =>
    onChange({ embeds: embeds.flatMap((e, i) => (i !== at ? [e] : next ? [next] : [])) })
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <TemplateField
        label="Mensagem"
        value={action.content ?? ''}
        maxLength={4000}
        variables={variables}
        serverId={serverId}
        error={errors.content}
        onChange={(content) => onChange({ content })}
      />
      {embeds.map((embed, i) => (
        <EmbedBuilder
          key={i}
          embed={embed}
          variables={variables}
          serverId={serverId}
          errors={errorsUnder(errors, `embeds[${i}]`)}
          onChange={(next) => putEmbed(i, next)}
          onRemove={() => putEmbed(i, null)}
        />
      ))}
      {embeds.length < MAX_EMBEDS && (
        <Button
          variant="secondary"
          size="sm"
          icon={embeds.length ? PlusIcon : ListIcon}
          className="self-start max-sm:min-h-10"
          onClick={() => onChange({ embeds: [...embeds, { title: '', description: '', color: '#5865f2' }] })}
        >
          {embeds.length ? 'Pôr outro cartão' : 'Pôr um cartão colorido'}
        </Button>
      )}
      <ButtonsBuilder
        rows={action.components ?? []}
        serverId={serverId}
        errors={errorsUnder(errors, 'components')}
        onChange={(components) => onChange({ components })}
      />
    </div>
  )
}
