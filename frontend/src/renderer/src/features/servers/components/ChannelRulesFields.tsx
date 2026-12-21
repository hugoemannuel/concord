import type { ChannelType } from '../api/channels'
import type { ChannelRules } from '../lib/channelForm'
import ChannelUserLimitField from './ChannelUserLimitField'

/** Quem cabe e quem entra no canal: vale ao criar e ao editar. */
function ChannelRulesFields({
  type,
  value,
  onChange
}: {
  type: ChannelType
  value: ChannelRules
  onChange: (value: ChannelRules) => void
}): React.JSX.Element | null {
  if (type !== 'voice') return null
  return (
    <ChannelUserLimitField
      value={value.userLimit}
      onChange={(userLimit) => onChange({ ...value, userLimit })}
    />
  )
}

export default ChannelRulesFields
