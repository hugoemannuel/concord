package botrules

import (
	"context"
	"log"
	"math/rand/v2"
	"slices"
	"strconv"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/richmessage"
)

// maxValue: quanto de um texto de pessoa entra no lugar de uma variável.
const maxValue = 1000

// values resolve as variáveis de uma ocorrência. Cada uma tem um valor só por vez
// que a regra roda, mesmo repetida: o contador soma uma vez, o sorteado é o mesmo na
// mensagem inteira, e um texto cheio de variáveis não vira mil consultas.
type values struct {
	*Engine
	occ *occurrence
	// peek: "Testar agora" mostra o próximo número sem gravar.
	peek  bool
	known map[string]string
}

// fill monta um texto. channelID é onde a mensagem vai sair.
func (v *values) fill(ctx context.Context, text, channelID string) string {
	pieces, err := parseTemplate(text)
	if err != nil {
		return text // já passou pela validação; uma regra antiga sai como está
	}
	return expand(pieces, func(p piece) string {
		// O canal da mensagem muda o que {canal} e {membro.aleatorio} valem.
		key := p.name + "|" + p.arg + "|" + channelID
		if p.name == varCounter {
			key = p.name + "|" + p.arg
		}
		value, ok := v.known[key]
		if !ok {
			value = v.value(ctx, p, channelID)
			v.known[key] = value
		}
		return value
	})
}

func (v *values) value(ctx context.Context, p piece, channelID string) string {
	switch p.name {
	case varUser:
		return "@" + v.occ.user.username
	case varUserName:
		return fromPerson(v.occ.user.name)
	case varMessage:
		return fromPerson(v.occ.text)
	case varOption:
		return v.occ.options[p.arg]
	case varCounter:
		return v.counter(ctx, p.arg)
	case varServer:
		return fromPerson(v.lookup(ctx, v.Store.ServerName, v.occ.serverID))
	case varServerCount:
		return strconv.Itoa(v.memberCount(ctx))
	case varChannel:
		return v.channel(ctx, channelID)
	case varRandomMember:
		return v.randomMember(ctx, channelID)
	}
	return ""
}

// fromPerson: texto que uma pessoa escreveu não menciona ninguém em nome do bot.
func fromPerson(s string) string { return richmessage.MuteMentions(cut(s, maxValue)) }

func cut(s string, max int) string {
	if r := []rune(s); len(r) > max {
		return string(r[:max-1]) + "…"
	}
	return s
}

func (v *values) lookup(ctx context.Context, find func(ctx context.Context, id string) (string, error), id string) string {
	if id == "" {
		return ""
	}
	name, err := find(ctx, id)
	if err != nil {
		log.Printf("[botrules] nome de %s: %v", id, err)
	}
	return name
}

func (v *values) counter(ctx context.Context, name string) string {
	count := v.Store.Count
	if v.peek {
		count = func(ctx context.Context, botID, serverID, name string) (int64, error) {
			n, err := v.Store.Counter(ctx, botID, serverID, name)
			return n + 1, err
		}
	}
	n, err := count(ctx, v.occ.botID, v.occ.serverID, name)
	if err != nil {
		log.Printf("[botrules] contador %q de %s: %v", name, v.occ.botID, err)
	}
	return strconv.FormatInt(n, 10)
}

// channel: onde aconteceu ou, sem canal (alguém entrou, horário), onde a mensagem sai.
func (v *values) channel(ctx context.Context, destination string) string {
	id := v.occ.channelID
	if id == "" {
		id = destination
	}
	if name := v.lookup(ctx, v.Store.ChannelName, id); name != "" {
		return "#" + fromPerson(name)
	}
	return ""
}

func (v *values) snapshot(ctx context.Context) *permission.Snapshot {
	if v.occ.serverID == "" {
		return nil
	}
	snap, err := v.Perms.Snapshot(ctx, v.occ.serverID)
	if err != nil {
		log.Printf("[botrules] permissões de %s: %v", v.occ.serverID, err)
		return nil
	}
	return snap
}

func (v *values) memberCount(ctx context.Context) int {
	if snap := v.snapshot(ctx); snap != nil {
		return len(snap.MemberRoles)
	}
	return 0
}

// randomMember sorteia, sem bots, entre quem vê o canal da mensagem.
func (v *values) randomMember(ctx context.Context, channelID string) string {
	const nobody = "ninguém"
	snap := v.snapshot(ctx)
	if snap == nil {
		return nobody
	}
	var people []string
	for id, roles := range snap.MemberRoles {
		if !slices.ContainsFunc(roles, func(roleID string) bool { return ofBot(snap.Roles[roleID]) }) && snap.CanView(channelID, id) {
			people = append(people, id)
		}
	}
	if len(people) == 0 {
		return nobody
	}
	found, err := v.Users.FindByID(ctx, people[rand.IntN(len(people))])
	if err != nil {
		return nobody
	}
	return "@" + found.Username
}

// ofBot: o cargo é de um bot (o próprio, ou o fixo dos bots da Salinha).
func ofBot(r permission.Role) bool { return r.IsSystem || r.BotID != nil }
