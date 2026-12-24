import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { MAX_BIO, MAX_DISPLAY_NAME } from '../../../profile/lib/profileValidation'
import { deleteBotAvatar, updateBot, uploadBotAvatar, type Bot } from '../../api/bots'
import { useBusy } from '../../hooks/useBusy'
import { botTextErrors, botTextPatch, MAX_BOT_DESCRIPTION, textOfBot, type BotText } from '../../lib/botText'
import { useMyBotsStore } from '../../store/myBotsStore'
import { Panel } from '../Panel'
import { BotPhotoField } from './BotPhotoField'

/** O que os outros veem do bot: a foto salva na hora; os textos, no Salvar. */
export function BotProfilePanel({ bot }: { bot: Bot }) {
  const [draft, setDraft] = useState<BotText>(() => textOfBot(bot))
  const photo = useBusy()
  const text = useBusy()
  const errors = botTextErrors(draft)
  const patch = botTextPatch(bot, draft)
  const change = (part: Partial<BotText>): void => setDraft((d) => ({ ...d, ...part }))
  const { replace } = useMyBotsStore.getState()
  const save = (): void =>
    void text.run(async () => {
      const saved = await updateBot(bot.id, patch)
      replace(saved)
      setDraft(textOfBot(saved))
      showToast('Perfil do bot salvo.')
    })
  const dirty = Object.keys(patch).length > 0
  return (
    <Panel title="Perfil">
      <BotPhotoField
        name={bot.name}
        uri={bot.avatar_url}
        busy={photo.busy}
        onPick={(file) => void photo.run(async () => replace(await uploadBotAvatar(bot.id, file)))}
        onRemove={() => void photo.run(async () => replace(await deleteBotAvatar(bot.id)))}
      />
      <Input label="Nome" value={draft.name} maxLength={MAX_DISPLAY_NAME} error={errors.name} onChangeText={(name) => change({ name })} />
      <Input label="Sobre" placeholder="ex.: Cuido da porta. Escreva /regras para ver as regras." value={draft.bio} maxLength={MAX_BIO} error={errors.bio} multiline style={styles.long} onChangeText={(bio) => change({ bio })} />
      <Input
        label="Descrição, para quem for adicionar"
        placeholder="ex.: Dá boas-vindas, sorteia prêmios e lembra dos aniversários."
        value={draft.description}
        maxLength={MAX_BOT_DESCRIPTION}
        error={errors.description}
        multiline
        style={styles.long}
        onChangeText={(description) => change({ description })}
      />
      <Button title="Salvar" loading={text.busy} disabled={!dirty || Object.keys(errors).length > 0} onPress={save} />
    </Panel>
  )
}

const styles = StyleSheet.create({ long: { minHeight: 72, paddingVertical: spacing.sm, textAlignVertical: 'top' } })
