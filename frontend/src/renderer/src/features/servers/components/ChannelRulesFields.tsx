import type { ChannelType } from '../api/channels'
import type { ChannelRules } from '../lib/channelForm'
import Switch from '../../../shared/ui/Switch'
import ChannelUserLimitField from './ChannelUserLimitField'

/** Quem cabe (canal de voz) e quem entra (18+) no canal: vale ao criar e ao editar. */
function ChannelRulesFields({
  type,
  value,
  onChange
}: {
  type: ChannelType
  value: ChannelRules
  onChange: (value: ChannelRules) => void
}): React.JSX.Element {
  return (
    <>
      {type === 'voice' && (
        <ChannelUserLimitField
          value={value.userLimit}
          onChange={(userLimit) => onChange({ ...value, userLimit })}
        />
      )}
      <div className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-fg/3 p-3">
        <div className="min-w-0">
          <p className="text-ds-md font-medium text-strong">Canal 18+</p>
          <p className="text-ds-sm text-muted">
            Antes de abrir, cada pessoa confirma que tem 18 anos ou mais. O canal continua na lista,
            com o selo 18+, e não aceita visitantes.
          </p>
        </div>
        <Switch
          checked={value.ageRestricted}
          label="Canal 18+"
          onChange={(ageRestricted) => onChange({ ...value, ageRestricted })}
        />
      </div>
    </>
  )
}

export default ChannelRulesFields
