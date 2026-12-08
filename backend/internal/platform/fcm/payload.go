package fcm

import "encoding/json"

// buildPayload monta o corpo do messages:send. Sem categoria, o Android desenha a
// notificação (bloco notification); com categoria, vai só de dados e o
// expo-notifications do app a desenha com as ações da categoria (ADR 0091).
func buildPayload(m Message) map[string]any {
	channel := m.Channel
	if channel == "" {
		channel = androidChanel
	}
	if m.Category != "" {
		return map[string]any{"message": dataOnlyPayload(m, channel)}
	}
	return map[string]any{"message": map[string]any{
		"token":        m.Token,
		"notification": map[string]string{"title": m.Title, "body": m.Body},
		"data":         m.Data,
		"android": map[string]any{
			"priority":     "HIGH",
			"notification": map[string]string{"channel_id": channel},
		},
	}}
}

// dataOnlyPayload usa as chaves que o expo-notifications lê do data (NotificationData.kt):
// title, message, body (JSON que vira o content.data do app), categoryId, channelId e
// tag (o id da notificação no aparelho). As chaves de Data seguem soltas, como antes.
func dataOnlyPayload(m Message, channel string) map[string]any {
	routeJSON, _ := json.Marshal(m.Data)
	data := make(map[string]string, len(m.Data)+6)
	for k, v := range m.Data {
		data[k] = v
	}
	data["title"] = m.Title
	data["message"] = m.Body
	data["body"] = string(routeJSON)
	data["categoryId"] = m.Category
	data["channelId"] = channel
	if id := m.Data["message_id"]; id != "" {
		data["tag"] = id
	}
	return map[string]any{
		"token":   m.Token,
		"data":    data,
		"android": map[string]any{"priority": "HIGH"},
	}
}
