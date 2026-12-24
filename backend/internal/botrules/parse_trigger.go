package botrules

import (
	"regexp"
	"slices"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
)

// triggerFields: os campos de cada gatilho.
var triggerFields = map[string][]string{
	OnCommand:     {"type", "name", "description", "options"},
	OnMessage:     {"type", "match", "text"},
	OnMention:     {"type"},
	OnMemberJoin:  {"type"},
	OnMemberLeave: {"type"},
	OnReaction:    {"type", "emoji", "message_id"},
	OnButton:      {"type", "custom_id"},
	OnSchedule:    {"type", "every_minutes", "daily_at", "weekdays"},
}

// trigger lê o gatilho; Type vazio se ele não serve (já anotado).
func (r *reader) trigger(n richmessage.Node) Trigger {
	if n.Missing() {
		n.Fail("é obrigatório: o que dispara a regra")
		return Trigger{}
	}
	if !n.Object() {
		return Trigger{}
	}
	t := Trigger{Type: choose(n.Get("type"), triggerTypes)}
	if t.Type == "" {
		return t
	}
	only(n, t.Type, triggerFields[t.Type]...)
	switch t.Type {
	case OnCommand:
		c := botcommand.ParseOne(n)
		t.Name, t.Description, t.Options = c.Name, c.Description, c.Options
		once(r.commands, n.Get("name"), t.Name, "já existe outra regra com este comando")
	case OnMessage:
		t.Match, t.Text = choose(n.Get("match"), matchKinds), n.Get("text").Required(maxMatchText)
		if t.Text != "" && fold(t.Text) == "" {
			n.Get("text").Fail("precisa ter ao menos uma letra, número ou símbolo")
		}
	case OnReaction:
		t.Emoji, t.MessageID = readEmoji(n.Get("emoji")), readID(n.Get("message_id"), "uma mensagem")
	case OnButton:
		t.CustomID = n.Get("custom_id").Required(maxCustomID)
		once(r.buttons, n.Get("custom_id"), t.CustomID, "já existe outra regra para este botão")
	case OnSchedule:
		readSchedule(n, &t)
		if r.schedules++; r.schedules == MaxSchedules+1 {
			n.Get("type").Fail("cada bot tem no máximo %d regras de horário", MaxSchedules)
		}
	}
	return t
}

func readEmoji(n richmessage.Node) string {
	emoji := n.Text(100)
	if message.ValidateEmoji(emoji) != nil {
		n.Fail(`precisa ser um emoji, como "🎉", ou um emoji do servidor no formato "<:id>"`)
		return ""
	}
	return emoji
}

var validTime = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)

func readSchedule(n richmessage.Node, t *Trigger) {
	every, daily := n.Get("every_minutes"), n.Get("daily_at")
	if every.Missing() == daily.Missing() {
		n.Fail(`schedule precisa de every_minutes (de tempos em tempos) ou de daily_at ("HH:MM"), um dos dois`)
		return
	}
	if minutes := every.Integer(MinEveryMinutes, MaxEveryMinutes); minutes != nil {
		t.EveryMinutes = *minutes
	}
	if !daily.Missing() {
		if t.DailyAt = daily.Text(20); !validTime.MatchString(t.DailyAt) {
			daily.Fail(`precisa ser uma hora de 00:00 a 23:59 com dois dígitos, como "09:00" (horário de Brasília)`)
		}
	}
	t.Weekdays = readWeekdays(n.Get("weekdays"), daily.Missing())
}

func readWeekdays(n richmessage.Node, unused bool) []int {
	var days []int
	for _, item := range n.Items(7) {
		if item.Missing() {
			item.Fail("precisa ser um número de 0 (domingo) a 6 (sábado)")
		}
		if day := item.Integer(0, 6); day != nil && !slices.Contains(days, *day) {
			days = append(days, *day)
		}
	}
	if unused && len(days) > 0 {
		n.Fail("só vale junto com daily_at")
	}
	slices.Sort(days)
	return days
}
