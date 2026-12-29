package botrules

import (
	"context"
	"errors"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/ticket"
)

const (
	closing     = `{"type":"button","custom_id":"fechar"}`
	closeTicket = `{"type":"close_ticket"}`
	openTicket  = `{"type":"open_ticket","content":"Oi, {usuario}! Este é o {canal}.","components":[{"type":1,"components":[{"type":2,"label":"Fechar","custom_id":"fechar"}]}]}`
)

func TestBotaoAbreTicket(t *testing.T) {
	e := newEnv(t, ruleJSON(button, openTicket), ruleJSON(closing, closeTicket))
	want(t, e.use(pressed("quero"), "ana", general), "abre c-ana\nc-ana: Oi, @ana! Este é o #geral.\nsó para você reply: Pronto! Seu ticket está aberto em **#ticket-ana**.")
	if r := e.asked[0]; r.BotID != theBot || r.ServerID != sala || r.FromChannelID != general || r.OpenerID != "ana" || r.Username != "ana" || len(r.RoleIDs) != 0 {
		t.Errorf("pedido: %+v", r)
	}
	if len(e.posts[0].Components) != 1 || len(e.posts[0].MentionRoleIDs) != 0 {
		t.Errorf("mensagem: %+v", e.posts[0])
	}
	want(t, e.use(pressed("fechar"), "ana", "c-ana"), "só para você reply: Fechando o ticket…\nfecha c-ana")
	if e.marks["r0"] != "ok" || e.marks["r1"] != "ok" {
		t.Errorf("fichas: %v", e.marks)
	}
}

// A equipe é avisada quando o bot pode mencionar o cargo.
func TestTicketChamaAEquipe(t *testing.T) {
	role := func(id, name string, open bool) permission.Role {
		return permission.Role{ID: id, Name: name, Mentionable: open}
	}
	e := newEnv(t, ruleJSON(button, `{"type":"open_ticket","role_ids":["`+staff+`"],"content":"oi @Suporte Geral"}`))
	e.team = []permission.Role{role(staff, "Suporte Geral", true), role("fechado", "Chefia", false), role("all", "All", true), role("simbolo", "★", true), role("igual", "suporte geral", true)}
	want(t, e.use(pressed("quero"), "ana", general), "abre c-ana\nc-ana: @suporte-geral\noi @Suporte Geral\nsó para você reply: Pronto! Seu ticket está aberto em **#ticket-ana**.")
	if p := e.posts[0]; strings.Join(p.MentionRoleIDs, " ") != staff || !p.Mentions.Roles || p.Mentions.Everyone {
		t.Errorf("avisa %v %+v", p.MentionRoleIDs, p.Mentions)
	}
	if strings.Join(e.asked[0].RoleIDs, " ") != staff {
		t.Errorf("pedido: %+v", e.asked[0])
	}
	own := e.snap.Roles["bot"]
	own.Permissions |= permission.MentionEveryone
	e.snap.Roles["bot"] = own
	if got := e.use(pressed("quero"), "bia", general); !strings.Contains(got, "@suporte-geral @chefia\n") {
		t.Errorf("com a permissão de mencionar: %s", got)
	}
}

func TestTicketComRespostaPropria(t *testing.T) {
	e := newEnv(t, ruleJSON(button, reply, openTicket), ruleJSON(closing, closeTicket, `{"type":"reply","content":"Até mais!"}`))
	want(t, e.use(pressed("quero"), "ana", general), "abre c-ana\nc-ana: Oi, @ana! Este é o #geral.\nreply: oi")
	want(t, e.use(pressed("fechar"), "ana", "c-ana"), "reply: Até mais!\nfecha c-ana")
	want(t, e.use(pressed("fechar"), "ana", general), "só para você reply: Isto só funciona dentro de um ticket.")
}

func TestTicketQueNaoAbre(t *testing.T) {
	for name, c := range map[string]struct {
		err        error
		text, mark string
	}{
		"já tem um":       {&ticket.AlreadyOpenError{Channel: "ticket-ana"}, "Você já tem um ticket aberto: #ticket-ana.", ""},
		"clique dobrado":  {ticket.ErrBusy, "Seu ticket já está sendo aberto.", ""},
		"servidor cheio":  {ticket.ErrTooMany, "Há tickets demais abertos neste servidor. Tente de novo mais tarde.", ""},
		"muitos por hora": {ticket.ErrTooFast, "Você abriu tickets demais. Tente de novo daqui a pouco.", ""},
		"sem permissão":   {ticket.ErrMissingPermissions, "O bot não conseguiu fazer isso. Quem cuida dele já pode ver o motivo.", "Faltam permissões ao bot. O ticket precisa de Ver canais, Enviar mensagens, Gerenciar canais e Gerenciar cargos."},
	} {
		e := newEnv(t, ruleJSON(button, openTicket))
		e.fail["ticket"] = c.err
		if got := e.use(pressed("quero"), "ana", general); got != "só para você reply: "+c.text || e.marks["r0"] != c.mark {
			t.Errorf("%s: %s; ficha %q", name, got, e.marks["r0"])
		}
	}
	e := newEnv(t, ruleJSON(button, openTicket))
	want(t, e.use(pressed("quero"), "ana", ""), "só para você reply: O ticket só abre dentro do servidor. Use lá.")
}

// Sem a mensagem de abertura não há botão de fechar: o canal não fica para trás.
func TestTicketSemMensagemNaoFica(t *testing.T) {
	e := newEnv(t, ruleJSON(button, openTicket))
	e.fail["send:c-ana"], e.fail["undo"] = message.ErrNoRoomAccess, errors.New("banco fora")
	want(t, e.use(pressed("quero"), "ana", general), "abre c-ana\ndesfaz c-ana\nsó para você reply: O bot não conseguiu fazer isso. Quem cuida dele já pode ver o motivo.")
	if !strings.Contains(e.marks["r0"], "Enviar mensagens") {
		t.Errorf("ficha: %v", e.marks)
	}
}

// O texto era só uma opção que a pessoa não preencheu: o botão de fechar sai do mesmo jeito.
func TestTicketComTextoVazio(t *testing.T) {
	e := newEnv(t, ruleJSON(`{"type":"command","name":"ajuda","description":"Pede ajuda","options":[{"type":"string","name":"motivo","description":"O que houve"}]}`,
		strings.Replace(openTicket, "Oi, {usuario}! Este é o {canal}.", "{opcao.motivo}", 1)))
	want(t, e.use(used("ajuda", nil), "ana", general), "abre c-ana\nc-ana: @ana\nsó para você reply: Pronto! Seu ticket está aberto em **#ticket-ana**.")
	if len(e.posts) != 1 || len(e.posts[0].Components) != 1 {
		t.Errorf("mensagem: %+v", e.posts)
	}
}

func TestSoQuemGerencia(t *testing.T) {
	e := newEnv(t, withConditions(`{"managers_only":true}`, button, reply))
	refused := "só para você reply: Só quem gerencia o servidor pode usar isto."
	want(t, e.use(pressed("quero"), "ana", general), refused)
	want(t, e.use(pressed("quero"), "dono", ""), refused)
	want(t, e.use(pressed("quero"), "dono", general), "reply: oi")
	e.snap.Roles[vip] = permission.Role{ID: vip, Permissions: permission.ManageServer}
	want(t, e.use(pressed("quero"), "ana", general), "reply: oi")
	e.load(withConditions(`{"managers_only":true,"role_ids":["`+staff+`"]}`, button, reply))
	want(t, e.use(pressed("quero"), "ana", general), "só para você reply: Você não tem o cargo que pode usar isto.")
}

func TestTestarTicket(t *testing.T) {
	e := newEnv(t)
	results, err := e.try("bia", ruleJSON(button, openTicket, closeTicket), sala, general)
	if err != nil || len(results) != 2 || results[0].Status != TryOK || results[1].Status != TrySkipped || results[1].Detail == "" {
		t.Errorf("= %+v, %v", results, err)
	}
	want(t, e.did(), "abre c-bia\nc-bia: Oi, @bia! Este é o #geral.")
}

func TestAvisaTicketQueNinguemFecha(t *testing.T) {
	disabled := strings.Replace(ruleJSON(closing, closeTicket), `{"trigger"`, `{"enabled":false,"trigger"`, 1)
	for _, c := range []struct {
		rules string
		warns bool
	}{
		{ruleJSON(button, reply, `{"type":"open_ticket","content":"x"}`), true},
		{ruleJSON(button, `{"type":"open_ticket","content":"x"}`) + "," + disabled, true},
		{ruleJSON(button, openTicket) + "," + ruleJSON(closing, closeTicket), false},
	} {
		r, err := Validate([]byte("["+c.rules+"]"), true)
		if err != nil || !r.Valid {
			t.Fatalf("%+v, %v", r, err)
		}
		found := false
		for _, w := range r.Warnings {
			found = found || strings.Contains(w.Message, "close_ticket")
		}
		if found != c.warns {
			t.Errorf("%s: %+v", c.rules, r.Warnings)
		}
	}
}

func TestFecharComInteracaoVencida(t *testing.T) {
	e := newEnv(t, ruleJSON(closing, closeTicket))
	e.tickets["c-ana"] = "ana"
	x := e.engine.execution(&occurrence{botID: theBot, serverID: sala, channelID: "c-ana", userID: "ana"}, brokenReply{})
	if err := x.perform(context.Background(), []Action{{Type: DoCloseTicket}}); err == nil || len(e.tickets) != 1 {
		t.Errorf("= %v, tickets %v", err, e.tickets)
	}
}

type brokenReply struct{}

func (brokenReply) reply(context.Context, *occurrence, body, bool) error { return errors.New("fora") }
