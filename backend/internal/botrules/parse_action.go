package botrules

import (
	"slices"

	"gin-quickstart/backend/internal/richmessage"
)

// actionFields: os campos de cada ação.
var actionFields = map[string][]string{
	DoReply:         {"type", "content", "embeds", "components", "ephemeral"},
	DoRandomReply:   {"type", "options", "ephemeral"},
	DoSendMessage:   {"type", "channel_id", "content", "embeds", "components"},
	DoDM:            {"type", "content", "embeds", "components"},
	DoReact:         {"type", "emoji"},
	DoAddRole:       {"type", "role_id"},
	DoRemoveRole:    {"type", "role_id"},
	DoToggleRole:    {"type", "role_id"},
	DoDeleteMessage: {"type"},
	DoOpenTicket:    {"type", "role_ids", "content", "embeds", "components"},
	DoCloseTicket:   {"type"},
}

var (
	// withPlace: há onde responder.
	withPlace = []string{OnCommand, OnMessage, OnMention, OnReaction, OnButton}
	// withPerson: há alguém, e a pessoa ainda está no servidor.
	withPerson = []string{OnCommand, OnMessage, OnMention, OnMemberJoin, OnReaction, OnButton}
	// withMessage: há a mensagem de uma pessoa para reagir.
	withMessage = []string{OnMessage, OnMention, OnReaction}
	// private: a resposta pode ser só para quem usou.
	private = []string{OnCommand, OnButton}
)

// actionTriggers: em que gatilhos a ação vale (send_message vale em todos).
var actionTriggers = map[string][]string{
	DoReply: withPlace, DoRandomReply: withPlace,
	DoDM: withPerson, DoAddRole: withPerson, DoRemoveRole: withPerson, DoToggleRole: withPerson,
	DoReact: withMessage, DoDeleteMessage: {OnMessage, OnMention},
	DoOpenTicket: private, DoCloseTicket: private,
}

func readActions(n richmessage.Node, trigger Trigger) []Action {
	actions := []Action{}
	if items, isList := n.Value().([]any); n.Missing() || isList && len(items) == 0 {
		n.Fail("precisa ter de 1 a %d ações: o que o bot faz", MaxActions)
		return actions
	}
	answered := false
	for _, item := range n.Items(MaxActions) {
		if !item.Object() {
			continue
		}
		a := readAction(item, trigger)
		if a.answers() && answered {
			item.Get("type").Fail("a regra já tem uma resposta: junte os textos numa só ou use send_message")
		}
		answered = answered || a.answers()
		actions = append(actions, a)
	}
	return actions
}

func readAction(n richmessage.Node, trigger Trigger) Action {
	a := Action{Type: choose(n.Get("type"), actionTypes)}
	if a.Type == "" {
		return a
	}
	only(n, a.Type, actionFields[a.Type]...)
	checkTrigger(n, a.Type, trigger.Type)
	if a.Ephemeral = n.Get("ephemeral").Boolean(); a.Ephemeral && trigger.Type != "" && !slices.Contains(private, trigger.Type) {
		n.Get("ephemeral").Fail("só vale em command e button")
	}
	switch a.Type {
	case DoSendMessage:
		a.ChannelID = requiredID(n.Get("channel_id"), "um canal")
		readBody(n, &a, trigger)
	case DoReply, DoDM:
		readBody(n, &a, trigger)
	case DoRandomReply:
		a.Options = readChoices(n.Get("options"), trigger)
	case DoReact:
		a.Emoji = readEmoji(n.Get("emoji"))
	case DoAddRole, DoRemoveRole, DoToggleRole:
		a.RoleID = requiredID(n.Get("role_id"), "um cargo")
	case DoOpenTicket:
		a.RoleIDs = readIDs(n.Get("role_ids"), "um cargo")
		readBody(n, &a, trigger)
	}
	return a
}

func checkTrigger(n richmessage.Node, action, trigger string) {
	allowed, limited := actionTriggers[action]
	if trigger == "" || !limited || slices.Contains(allowed, trigger) {
		return
	}
	n.Get("type").Fail("%s não vale em %s (só em %s)%s", action, trigger, oneOf(allowed), instead(action))
}

// instead: o que usar no lugar.
func instead(action string) string {
	if action == DoReply || action == DoRandomReply {
		return "; use send_message com channel_id"
	}
	return ""
}

// readBody lê a mensagem: content, embeds e components.
func readBody(n richmessage.Node, a *Action, trigger Trigger) {
	a.Content, a.Embeds, a.Components = n.Get("content").Text(maxContent), n.Get("embeds").Embeds(), n.Get("components").Components()
	if isBlank(n.Get("content")) && emptyList(n.Get("embeds")) {
		n.Get("content").Fail("escreva um texto ou mande ao menos um embed")
	}
	checkText(n.Get("content"), trigger)
	for _, embed := range listOf(n.Get("embeds")) {
		checkEmbed(embed, trigger)
	}
	for _, row := range a.Components {
		if slices.ContainsFunc(row.Components, func(c richmessage.Component) bool { return c.Type == richmessage.TypeSelect }) {
			n.Get("components").Fail("lista de escolha (type 3) só funciona em bot com código: use botões")
			return
		}
	}
}

func isBlank(n richmessage.Node) bool {
	s, isText := n.Value().(string)
	return n.Missing() || isText && fold(s) == ""
}

func emptyList(n richmessage.Node) bool {
	items, isList := n.Value().([]any)
	return n.Missing() || isList && len(items) == 0
}

// listOf: os itens de uma lista que outro leitor já conferiu.
func listOf(n richmessage.Node) []richmessage.Node {
	items, isList := n.Value().([]any)
	if !isList || len(items) > richmessage.MaxFields {
		return nil
	}
	return n.Items(len(items))
}

func checkEmbed(n richmessage.Node, trigger Trigger) {
	for _, field := range []richmessage.Node{n.Get("title"), n.Get("description"), n.Get("author").Get("name"), n.Get("footer").Get("text")} {
		checkText(field, trigger)
	}
	for _, field := range listOf(n.Get("fields")) {
		checkText(field.Get("name"), trigger)
		checkText(field.Get("value"), trigger)
	}
}

func readChoices(n richmessage.Node, trigger Trigger) []string {
	if emptyList(n) {
		n.Fail("precisa ter de 1 a %d textos para sortear", maxChoices)
		return nil
	}
	var out []string
	for _, item := range n.Items(maxChoices) {
		out = append(out, item.Required(maxContent/2))
		checkText(item, trigger)
	}
	return out
}
