package botrules

import "gin-quickstart/backend/internal/richmessage"

// review acha o que é válido mas provavelmente não vai funcionar como se espera.
func review(rules []Rule, readsMessages bool) []richmessage.Problem {
	warnings := []richmessage.Problem{}
	warn := func(rule int, field, text string) {
		warnings = append(warnings, richmessage.Problem{Path: "rules[" + itoa(rule) + "]." + field, Message: text})
	}
	handled := map[string]bool{}
	for _, r := range rules {
		if r.Enabled && r.Trigger.Type == OnButton {
			handled[r.Trigger.CustomID] = true
		}
	}
	warnUnclosable(rules, warn)
	for i, r := range rules {
		if r.Trigger.Type == OnMessage && !readsMessages {
			warn(i, "trigger", "o bot não lê as mensagens: a regra só vale quando falam com ele. Ligue Ler todas as mensagens, em Acesso, e aceite no servidor")
		}
		for j, a := range r.Actions {
			for _, id := range customIDs(a.Components) {
				if !handled[id] {
					warn(i, "actions["+itoa(j)+"].components", "nenhuma regra ligada tem o gatilho button com custom_id \""+id+"\": o botão não vai fazer nada")
				}
			}
		}
	}
	return warnings
}

// warnUnclosable: abre ticket e nenhuma regra ligada fecha.
func warnUnclosable(rules []Rule, warn func(rule int, field, text string)) {
	opens, at := -1, 0
	for i, r := range rules {
		for j, a := range r.Actions {
			switch {
			case a.Type == DoCloseTicket && r.Enabled:
				return
			case a.Type == DoOpenTicket && opens < 0:
				opens, at = i, j
			}
		}
	}
	if opens >= 0 {
		warn(opens, "actions["+itoa(at)+"].type", "nenhuma regra ligada tem a ação close_ticket: o ticket só some se alguém apagar o canal")
	}
}

// counterNames: os contadores que os textos das regras usam.
func counterNames(rules []Rule) []string {
	seen := map[string]bool{}
	names := []string{}
	add := func(text string) {
		pieces, _ := parseTemplate(text)
		walk(pieces, func(p piece) {
			if p.name == varCounter && !seen[p.arg] {
				seen[p.arg] = true
				names = append(names, p.arg)
			}
		})
	}
	for _, r := range rules {
		for _, a := range r.Actions {
			add(a.Content)
			add(richmessage.PlainText(a.Embeds))
			for _, option := range a.Options {
				add(option)
			}
		}
	}
	return names
}

func customIDs(rows []richmessage.Row) []string {
	var ids []string
	for _, row := range rows {
		for _, c := range row.Components {
			if c.CustomID != "" {
				ids = append(ids, c.CustomID)
			}
		}
	}
	return ids
}
