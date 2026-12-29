package botrules

import (
	"context"
	"errors"
	"fmt"
	"log"
	"math"
	"slices"
	"time"

	"gin-quickstart/backend/internal/permission"
)

// Por que uma regra não rodou, para dizer a quem usou um comando ou um botão. Em
// mensagem, reação e entrada, ninguém fica sabendo.
var (
	errNotHere    = &hiccup{"Isto não funciona neste canal."}
	errNotForYou  = &hiccup{"Você não tem o cargo que pode usar isto."}
	errNotManager = &hiccup{"Só quem gerencia o servidor pode usar isto."}
	errElsewhere  = &hiccup{"Isto é de outro servidor."}
	errTooFast    = &fault{fmt.Sprintf("Passou de %d ações por minuto neste servidor, e o resto ficou de fora. Ponha uma espera entre usos.", ActionsPerMinute)}
	errNotPerson  = &hiccup{"Só pessoas usam isto."}
)

// run roda uma regra que o barramento ou a agenda disparou.
func (e *Engine) run(ctx context.Context, rule *liveRule, occ *occurrence) {
	if err := e.admit(ctx, rule, occ); err != nil {
		e.settleRefusal(rule, occ.botID, err)
		return
	}
	x := e.execution(occ, chatReply{e})
	e.settle(rule, occ.botID, x.perform(ctx, rule.Actions))
}

// admit diz se a regra vale para esta ocorrência e gasta a espera entre usos.
func (e *Engine) admit(ctx context.Context, rule *liveRule, occ *occurrence) error {
	if !e.inChannels(ctx, rule.Conditions.ChannelIDs, occ) {
		return errNotHere
	}
	if err := e.allowed(ctx, rule.Conditions, occ); err != nil {
		return err
	}
	if err := e.belongs(ctx, rule.Actions, occ); err != nil {
		return err
	}
	if err := e.identify(ctx, occ); err != nil {
		return err
	}
	if left := e.cooldowns.take(rule.ID+"|"+occ.place(), time.Duration(rule.Conditions.CooldownSeconds)*time.Second, e.now()); left > 0 {
		return &hiccup{"Espere " + waitText(left) + " para usar de novo."}
	}
	return e.spend(rule.Actions, occ)
}

func waitText(left time.Duration) string {
	seconds := int(math.Ceil(left.Seconds()))
	switch {
	case seconds < 60:
		return plural(seconds, "segundo")
	case seconds < 3600:
		return plural((seconds+59)/60, "minuto")
	}
	return plural((seconds+3599)/3600, "hora")
}

func plural(n int, word string) string {
	if n == 1 {
		return "1 " + word
	}
	return fmt.Sprintf("%d %ss", n, word)
}

// inChannels: a condição de canal; o tópico vale pelo canal dele.
func (e *Engine) inChannels(ctx context.Context, ids []string, occ *occurrence) bool {
	if len(ids) == 0 {
		return true
	}
	if occ.channelID == "" {
		return false
	}
	return slices.Contains(ids, occ.channelID) || slices.Contains(ids, e.Perms.ParentChannel(ctx, occ.channelID))
}

// allowed: as condições de quem usa. No privado ninguém tem cargo nem gerencia nada.
func (e *Engine) allowed(ctx context.Context, c Conditions, occ *occurrence) error {
	if len(c.RoleIDs) == 0 && !c.ManagersOnly {
		return nil
	}
	snap := &permission.Snapshot{}
	if occ.serverID != "" {
		var err error
		if snap, err = e.Perms.Snapshot(ctx, occ.serverID); err != nil {
			return err
		}
	}
	if c.ManagersOnly && !(snap.IsMember(occ.userID) && permission.Has(snap.Server(occ.userID), permission.ManageServer)) {
		return errNotManager
	}
	wanted := func(id string) bool { return slices.Contains(c.RoleIDs, id) }
	if len(c.RoleIDs) > 0 && !slices.ContainsFunc(snap.MemberRoles[occ.userID], wanted) {
		return errNotForYou
	}
	return nil
}

// belongs: os canais e cargos da regra são deste servidor. Um bot em vários não
// leva o que aconteceu num para o canal do outro. O que foi apagado passa: a ação
// falha e a regra fica marcada.
func (e *Engine) belongs(ctx context.Context, actions []Action, occ *occurrence) error {
	if occ.userID == "" {
		return nil // horário: cada ação diz o próprio canal
	}
	for _, a := range actions {
		if a.ChannelID != "" {
			if server, err := e.Perms.ChannelServerID(ctx, a.ChannelID); err == nil && !e.reaches(ctx, server, occ) {
				return errElsewhere
			}
		}
		if a.RoleID != "" {
			if occ.serverID == "" {
				return &hiccup{"Cargo só dá para mudar dentro do servidor. Use lá."}
			}
			server, err := e.Store.RoleServer(ctx, a.RoleID)
			if err != nil {
				return err
			}
			if server != "" && server != occ.serverID {
				return errElsewhere
			}
		}
	}
	return nil
}

// reaches: do privado, a pessoa só alcança canal de servidor em que ela está.
func (e *Engine) reaches(ctx context.Context, server string, occ *occurrence) bool {
	if occ.serverID != "" {
		return server == occ.serverID
	}
	snap, err := e.Perms.Snapshot(ctx, server)
	return err == nil && snap.IsMember(occ.userID)
}

// identify lê quem disparou. Bot não dispara regra.
func (e *Engine) identify(ctx context.Context, occ *occurrence) error {
	if occ.userID == "" {
		return nil
	}
	u, err := e.Users.FindByID(ctx, occ.userID)
	if err != nil {
		return err
	}
	occ.user = person{username: u.Username, name: u.DisplayName, isBot: u.IsBot}
	if u.IsBot {
		return errNotPerson
	}
	if occ.serverID == "" {
		return nil
	}
	// Quem saiu do servidor não é mais membro: fica o nome da conta.
	if member, err := e.Members.FindMemberByUserID(ctx, occ.serverID, occ.userID); err == nil && member.Nickname != nil && *member.Nickname != "" {
		occ.user.name = *member.Nickname
	}
	return nil
}

// spend conta as ações no limite do bot neste servidor.
func (e *Engine) spend(actions []Action, occ *occurrence) error {
	for range actions {
		if _, ok := e.actions.Allow(occ.place()); !ok {
			return errTooFast
		}
	}
	return nil
}

// settleRefusal: a regra que nem começou só fica marcada se a culpa é dela.
func (e *Engine) settleRefusal(rule *liveRule, botID string, err error) {
	var f *fault
	if errors.As(explain(err), &f) {
		e.mark(rule, botID, f.reason)
	}
}

// settle grava na ficha como a regra se saiu.
func (e *Engine) settle(rule *liveRule, botID string, err error) {
	var f *fault
	switch {
	case err == nil:
		e.mark(rule, botID, "")
	case errors.As(err, &f):
		e.mark(rule, botID, f.reason)
	}
}

// markEvery: com o mesmo resultado, a ficha não é regravada antes disso.
const markEvery = time.Minute

func (e *Engine) mark(rule *liveRule, botID, reason string) {
	// Mudou enquanto rodava: o que aconteceu é da regra de antes.
	if current := e.index.rule(botID, rule.Trigger.Type, rule.ID); current != nil && current != rule {
		return
	}
	now := e.now()
	rule.mu.Lock()
	fresh := rule.reason == reason && now.Sub(rule.marked) < markEvery
	if !fresh {
		rule.reason, rule.marked = reason, now
	}
	rule.mu.Unlock()
	if fresh {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), runTimeout)
	defer cancel()
	if err := e.Store.Mark(ctx, rule.ID, reason, now); err != nil {
		log.Printf("[botrules] marcar a regra %s: %v", rule.ID, err)
	}
}
