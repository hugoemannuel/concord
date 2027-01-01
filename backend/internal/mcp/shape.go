package mcp

import (
	"fmt"
	"regexp"
	"strings"
)

// Respostas enxutas: a IA paga por letra. Os nomes dos campos continuam os da
// API, que são os mesmos dos argumentos.

// noise: campos que a IA nunca usa.
var noise = map[string]bool{
	"avatar_url": true, "banner_url": true, "icon_url": true, "name_style": true, "nameplate_url": true, "avatar_decoration_url": true,
	"avatar_decoration_id": true, "updated_at": true, "server_icon_url": true, "actor_avatar_url": true, "gif_metadata": true,
	"profile_theme": true, "entrance_sound_url": true, "exit_sound_url": true, "live_sound_url": true, "uploader_id": true, "color_style": true,
	"size_bytes": true, "content_type": true, "icon_hash": true, "sender_id": true,
}

// prune tira o ruído e o que está vazio, nulo, falso ou zero: campo ausente quer
// dizer isso (o texto de apresentação do servidor avisa).
func prune(v any) any {
	switch value := v.(type) {
	case map[string]any:
		out := map[string]any{}
		for k, item := range value {
			if noise[k] {
				continue
			}
			if kept := prune(item); kept != nil {
				out[k] = kept
			}
		}
		if len(out) == 0 {
			return nil
		}
		return out
	case []any:
		out := make([]any, 0, len(value))
		for _, item := range value {
			if kept := prune(item); kept != nil {
				out = append(out, kept)
			}
		}
		if len(out) == 0 {
			return nil
		}
		return out
	}
	return scalar(v)
}

func scalar(v any) any {
	switch value := v.(type) {
	case string:
		if value == "" {
			return nil
		}
		return shortTime(value)
	case bool:
		if !value {
			return nil
		}
	case float64:
		if value == 0 {
			return nil
		}
	case int:
		if value == 0 {
			return nil
		}
	}
	return v
}

var timestamp = regexp.MustCompile(`^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)\.\d+(Z|[+-]\d\d:\d\d)$`)

// shortTime tira a fração de segundo.
func shortTime(s string) string { return timestamp.ReplaceAllString(s, "$1$2") }

// each aplica a forma a cada item de uma lista.
func each(shape func(map[string]any) any) func(any) any {
	return func(v any) any {
		list := items(v)
		out := make([]any, len(list))
		for i, item := range list {
			out[i] = shape(obj(item))
		}
		return out
	}
}

// under aplica a forma às listas destes campos de um objeto.
func under(shape func(map[string]any) any, fields ...string) func(any) any {
	return func(v any) any {
		m := obj(v)
		for _, field := range fields {
			if l, ok := m[field].([]any); ok {
				m[field] = each(shape)(l)
			}
		}
		return m
	}
}

// keep fica só com estes campos.
func keep(fields ...string) func(map[string]any) any {
	return func(m map[string]any) any { return args(m).only(fields...) }
}

func one(shape func(map[string]any) any) func(any) any {
	return func(v any) any { return shape(obj(v)) }
}

// done: a resposta não interessa, só que deu certo.
func done(any) any { return map[string]any{"ok": true} }

// person é "Nome (@usuario)".
func person(v any) string {
	m := obj(v)
	name, username := str(m, "display_name"), str(m, "username")
	switch {
	case name == "" && username == "":
		return ""
	case username == "":
		return name
	case name == "":
		return "@" + username
	}
	return name + " (@" + username + ")"
}

// shapeMessage: quem, o quê e quando; o resto só se houver.
func shapeMessage(m map[string]any) any {
	out := args(m).only("id", "author_id", "content", "system_kind", "mention_everyone", "gif_url", "created_at", "channel_id", "channel_name",
		"conversation_id", "topic_parent_id", "webhook_id", "embeds", "components", "deleted_sticker_name", "ephemeral")
	out["author"] = person(m["author"])
	out["edited"] = m["edited_at"] != nil
	out["pinned"] = m["pinned_at"] != nil
	out["attachments"] = each(keep("id", "kind", "filename", "width", "height", "duration_ms"))(m["attachments"])
	out["reactions"] = shapeReactions(m["reactions"])
	out["sticker"] = str(obj(m["sticker"]), "name")
	out["topic"] = args(obj(m["topic"])).only("id", "name", "message_count")
	out["forwarded_from"] = args(obj(m["forwarded_from"])).only("author_name", "channel_name", "server_name")
	if reply := obj(m["reply_to"]); reply != nil {
		out["reply_to"] = map[string]any{"id": reply["id"], "author": person(reply["author"]), "content": excerpt(str(reply, "content"), 120)}
	}
	if poll := obj(m["poll"]); poll != nil {
		out["poll"] = shapePoll(poll)
	}
	return out
}

func shapeReactions(v any) any {
	var out []any
	for _, item := range items(v) {
		r := obj(item)
		out = append(out, fmt.Sprintf("%s %v", str(r, "emoji"), r["count"]))
	}
	return out
}

func shapePoll(poll map[string]any) any {
	return under(keep("answer_id", "text", "emoji", "count", "me_voted"), "answers")(
		args(poll).only("question", "answers", "allow_multiselect", "expires_at", "ended_at", "total_voters"))
}

func excerpt(s string, limit int) string {
	letters := []rune(s)
	if len(letters) <= limit {
		return s
	}
	return string(letters[:limit]) + "…"
}

// sent: a mensagem que acabou de sair. Um comando do Maestro não vira mensagem.
func sent(v any) any {
	m := obj(v)
	if m["command"] == true {
		return map[string]any{"ok": true, "aviso": "o texto é um comando do Maestro e foi para ele; nenhuma mensagem foi criada"}
	}
	if inner := obj(m["message"]); inner != nil {
		m = inner
	}
	return args(m).only("id", "channel_id", "conversation_id", "created_at")
}

// shapeUser: gente numa lista.
func shapeUser(m map[string]any) any {
	out := args(m).only("username", "display_name", "status_text", "direction", "nickname", "joined_at", "is_bot")
	out["user_id"] = m["user_id"]
	if out["user_id"] == nil {
		out["user_id"] = m["id"]
	}
	return out
}

// shapeProfile tira só as imagens; estilo e tema ficam, para dar para editar.
func shapeProfile(m map[string]any) any {
	out := args(m).without("email", "nameplate_url", "avatar_decoration_url", "updated_at")
	for _, field := range []string{"avatar_url", "banner_url"} {
		out["has_"+strings.TrimSuffix(field, "_url")] = str(m, field) != ""
	}
	// A IA não ouve: da música da nota só interessa o nome.
	out["note_music"] = str(obj(m["note_music"]), "title")
	out["name_style_atual"], out["profile_theme_atual"], out["moldura"] = m["name_style"], m["profile_theme"], m["avatar_decoration_id"]
	return map[string]any(out)
}
