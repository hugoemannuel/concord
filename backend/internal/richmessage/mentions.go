package richmessage

import "encoding/json"

// ParseMentions lê o allowed_mentions; ausente ou null, vale o padrão. As listas
// "users" e "roles" do Discord (ids de lá) são ignoradas: na dúvida, ninguém é
// avisado.
func ParseMentions(raw json.RawMessage) (Mentions, error) {
	n, report := root(raw, "allowed_mentions")
	if n.missing() || !n.object() {
		return DefaultMentions(), report.err()
	}
	var m Mentions
	for _, item := range n.get("parse").list(3) {
		switch item.value {
		case "users":
			m.Users = true
		case "roles":
			m.Roles = true
		case "everyone":
			m.Everyone = true
		default:
			item.fail(`precisa ser "users", "roles" ou "everyone"`)
		}
	}
	return m, report.err()
}
