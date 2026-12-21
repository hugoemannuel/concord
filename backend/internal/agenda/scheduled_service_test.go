package agenda

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"
)

type cena struct {
	*ScheduledService
	store  *memScheduled
	sender *fakeSender
	pub    *fakePub
	push   *fakePush
}

func novaCena(rows ...Scheduled) cena {
	c := cena{store: newMem(rows...), sender: newSender(), pub: &fakePub{}, push: &fakePush{}}
	c.ScheduledService = NewScheduledService(ScheduledDeps{
		Store: c.store, Sender: c.sender, Sent: c.sender, Rooms: fakeRooms{}, Pub: c.pub, Push: c.push,
		Now: func() time.Time { return agora },
	})
	return c
}

func agendada(id string, at time.Time) Scheduled {
	return Scheduled{ID: id, userID: "ana", ChannelID: ptr(canal1), Content: "oi", SendAt: at, Status: StatusPending}
}

func pedido(at time.Time) NewScheduled {
	return NewScheduled{ChannelID: canal1, Content: "  oi  ", SendAt: at}
}

func TestCreateAgendaEmUTCEAvisaOsApps(t *testing.T) {
	c := novaCena()
	at := agora.Add(time.Hour).In(time.FixedZone("BRT", -3*3600))
	m, err := c.Create(context.Background(), "ana", pedido(at))
	if err != nil {
		t.Fatal(err)
	}
	if m.Content != "oi" || m.SendAt.Location() != time.UTC || !m.SendAt.Equal(at) || c.store.rows[m.ID] == nil {
		t.Errorf("agendada = %+v", m)
	}
	if len(c.pub.events) != 1 || !strings.Contains(c.pub.events[0], ScheduledEvent) || strings.Contains(c.pub.events[0], "oi") {
		t.Errorf("eventos = %v; quer um aviso sem o texto", c.pub.events)
	}
}

func TestCreateRecusa(t *testing.T) {
	ok := agora.Add(time.Hour)
	casos := []struct {
		nome string
		in   NewScheduled
		quer error
	}{
		{"no passado", pedido(agora), ErrInvalidTime},
		{"depois de 30 dias", pedido(agora.Add(31 * 24 * time.Hour)), ErrInvalidTime},
		{"sem sala", NewScheduled{Content: "oi", SendAt: ok}, ErrInvalidInput},
		{"duas salas", NewScheduled{ChannelID: canal1, ConversationID: canal1, Content: "oi", SendAt: ok}, ErrInvalidInput},
		{"id inválido", NewScheduled{ChannelID: "x", Content: "oi", SendAt: ok}, ErrInvalidInput},
		{"resposta inválida", NewScheduled{ChannelID: canal1, ReplyToID: ptr("x"), Content: "oi", SendAt: ok}, ErrInvalidInput},
		{"cargos demais", NewScheduled{ChannelID: canal1, MentionRoleIDs: make([]string, maxRoleIDs+1), SendAt: ok}, ErrInvalidInput},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			if _, err := novaCena().Create(context.Background(), "ana", caso.in); !errors.Is(err, caso.quer) {
				t.Errorf("Create = %v; quer %v", err, caso.quer)
			}
		})
	}
}

func TestCreateSemAcessoDizOMotivo(t *testing.T) {
	c := novaCena()
	c.sender.checkErr = message.ErrNoRoomAccess
	_, err := c.Create(context.Background(), "ana", pedido(agora.Add(time.Hour)))
	var no *RefusedError
	if !errors.As(err, &no) || no.Reason != ReasonNoPermission {
		t.Errorf("Create = %v; quer recusa por permissão", err)
	}
}

func TestCreateRespeitaOTeto(t *testing.T) {
	c := novaCena()
	for range MaxScheduled {
		if _, err := c.Create(context.Background(), "ana", pedido(agora.Add(time.Hour))); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := c.Create(context.Background(), "ana", pedido(agora.Add(time.Hour))); !errors.Is(err, ErrFull) {
		t.Errorf("acima do teto = %v; quer ErrFull", err)
	}
}

func TestDeliverDueEnviaSoAsQueChegaram(t *testing.T) {
	c := novaCena(agendada("a", agora.Add(-time.Minute)), agendada("b", agora.Add(time.Minute)))
	c.DeliverDue(context.Background())
	if c.sender.gravadas["a"] != 1 || c.sender.gravadas["b"] != 0 {
		t.Errorf("enviadas = %v", c.sender.gravadas)
	}
	if c.store.rows["a"] != nil || c.store.rows["b"] == nil {
		t.Error("a enviada deveria sair da lista e a outra ficar")
	}
}

func TestDeliverDueNaoDuplicaDepoisDeUmaQueda(t *testing.T) {
	c := novaCena(agendada("a", agora.Add(-time.Minute)))
	c.sender.gravadas["a"] = 1 // gravada antes de o servidor cair
	c.DeliverDue(context.Background())
	if c.sender.gravadas["a"] != 1 || len(c.store.rows) != 0 {
		t.Errorf("enviadas %v, na lista %d", c.sender.gravadas, len(c.store.rows))
	}
}

func TestDeliverDueErroDepoisDeGravarContaComoEnviada(t *testing.T) {
	c := novaCena(agendada("a", agora.Add(-time.Minute)))
	c.sender.gravaECai = true
	c.DeliverDue(context.Background())
	if len(c.store.rows) != 0 {
		t.Errorf("ficou na lista: %+v", c.store.rows["a"])
	}
}

func TestDeliverDueAtraso(t *testing.T) {
	c := novaCena(agendada("ate-1h", agora.Add(-MaxLateness)), agendada("tarde", agora.Add(-MaxLateness-time.Second)))
	c.DeliverDue(context.Background())
	if c.sender.gravadas["ate-1h"] != 1 || c.sender.gravadas["tarde"] != 0 {
		t.Errorf("enviadas = %v", c.sender.gravadas)
	}
	tarde := c.store.rows["tarde"]
	if tarde.Status != StatusFailed || *tarde.FailReason != ReasonLate || tarde.Content != "oi" {
		t.Errorf("atrasada = %+v; quer falha com o texto guardado", tarde)
	}
}

func TestDeliverDueRecusas(t *testing.T) {
	casos := map[string]error{
		ReasonRoomGone:     message.ErrRoomNotFound,
		ReasonNoPermission: message.ErrNoRoomAccess,
		ReasonDMClosed:     message.ErrBlocked,
		ReasonSlowmode:     &message.SlowmodeError{RetryAfter: time.Second},
		ReasonReplyGone:    message.ErrInvalidReply,
		ReasonInvalid:      message.ErrContentTooLong,
	}
	for motivo, err := range casos {
		t.Run(motivo, func(t *testing.T) {
			m := agendada("a", agora)
			m.Content = "SEGREDO"
			c := novaCena(m)
			c.sender.err = err
			c.DeliverDue(context.Background())
			c.PushFailures(context.Background())
			c.PushFailures(context.Background())
			if r := c.store.rows["a"]; r.Status != StatusFailed || *r.FailReason != motivo {
				t.Fatalf("linha = %+v", r)
			}
			if len(c.push.sent) != 1 || strings.Contains(c.push.sent[0].Body, "SEGREDO") || c.push.sent[0].Body == "" {
				t.Errorf("push = %+v; quer um aviso sem o texto", c.push.sent)
			}
		})
	}
}

func TestDeliverDueErroPassageiroFicaReservada(t *testing.T) {
	c := novaCena(agendada("a", agora))
	c.sender.err = errors.New("banco fora")
	c.DeliverDue(context.Background())
	if c.store.rows["a"].Status != StatusSending || len(c.pub.events) != 0 {
		t.Errorf("linha = %+v; quer reservada, para outra rodada tentar", c.store.rows["a"])
	}
	c = novaCena(agendada("a", agora))
	c.sender.existsErr = errors.New("banco fora")
	c.DeliverDue(context.Background())
	if len(c.sender.gravadas) != 0 {
		t.Error("sem saber se já saiu, não envia")
	}
}

// As conferências de acesso devolvem "sem permissão" quando a leitura no banco
// falha: recusa que não se repete não pode virar falha nem levar a resposta.
func TestRecusaQueNaoSeRepeteTentaDeNovo(t *testing.T) {
	for _, recusa := range []error{message.ErrNoRoomAccess, message.ErrRoomNotFound, message.ErrInvalidReply} {
		m := agendada("a", agora)
		m.ReplyToID = ptr(msg1)
		c := novaCena(m)
		c.sender.err, c.sender.passageiro = recusa, true
		c.DeliverDue(context.Background())
		if r := c.store.rows["a"]; r.Status != StatusSending || r.ReplyToID == nil {
			t.Errorf("%v: linha = %+v; quer reservada, com a resposta", recusa, r)
		}

		c = novaCena(m)
		c.sender.err, c.sender.passageiro = recusa, true
		err := c.SendNow(context.Background(), "ana", "a")
		var no *RefusedError
		if err == nil || errors.As(err, &no) || c.store.rows["a"].ReplyToID == nil {
			t.Errorf("%v: SendNow = %v, %+v; quer erro passageiro e a resposta mantida", recusa, err, c.store.rows["a"])
		}
	}
}

func TestSendNow(t *testing.T) {
	amanha := agora.Add(24 * time.Hour)
	c := novaCena(agendada("a", amanha))
	if err := c.SendNow(context.Background(), "ana", "a"); err != nil || c.sender.gravadas["a"] != 1 || len(c.store.rows) != 0 {
		t.Fatalf("SendNow = %v, %v", err, c.sender.gravadas)
	}

	m := agendada("a", amanha)
	m.ReplyToID = ptr(msg1)
	c = novaCena(m)
	c.sender.err = message.ErrInvalidReply
	err := c.SendNow(context.Background(), "ana", "a")
	r := c.store.rows["a"]
	if !errors.Is(err, message.ErrInvalidReply) || r.Status != StatusPending || !r.SendAt.Equal(amanha) || r.ReplyToID != nil {
		t.Errorf("recusada = %v, %+v; quer a linha como era, sem a resposta", err, r)
	}
}

func TestOQueNaoEDaPessoaOuEstaSaindo(t *testing.T) {
	saindo := agendada("a", agora)
	saindo.Status = StatusSending
	ctx := context.Background()
	at := agora.Add(time.Hour)
	acoes := map[string]func(c cena, userID string) error{
		"apagar":     func(c cena, u string) error { return c.Delete(ctx, u, "a") },
		"enviar já":  func(c cena, u string) error { return c.SendNow(ctx, u, "a") },
		"mudar hora": func(c cena, u string) error { return c.Update(ctx, u, "a", nil, &at) },
	}
	for nome, acao := range acoes {
		t.Run(nome, func(t *testing.T) {
			if err := acao(novaCena(saindo), "ana"); !errors.Is(err, ErrSending) {
				t.Errorf("saindo agora = %v; quer ErrSending", err)
			}
			if err := acao(novaCena(agendada("a", agora)), "caio"); !errors.Is(err, ErrNotFound) {
				t.Errorf("de outra pessoa = %v; quer ErrNotFound", err)
			}
		})
	}
}

func TestUpdate(t *testing.T) {
	ctx, at := context.Background(), agora.Add(2*time.Hour)
	falhou := agendada("a", agora)
	falhou.Status, falhou.FailReason = StatusFailed, ptr(ReasonLate)

	c := novaCena(falhou)
	if err := c.Update(ctx, "ana", "a", ptr(" novo "), &at); err != nil {
		t.Fatal(err)
	}
	if r := c.store.rows["a"]; r.Status != StatusPending || r.Content != "novo" || !r.SendAt.Equal(at) {
		t.Errorf("reagendada = %+v", r)
	}

	c = novaCena(falhou)
	c.sender.checkErr = message.ErrRoomNotFound
	if err := c.Update(ctx, "ana", "a", nil, &at); !errors.Is(err, message.ErrRoomNotFound) {
		t.Errorf("reagendar para canal apagado = %v", err)
	}
	if err := c.Update(ctx, "ana", "a", ptr("só o texto"), nil); err != nil || c.store.rows["a"].Content != "só o texto" {
		t.Errorf("corrigir o texto = %v", err)
	}

	c = novaCena(agendada("a", at))
	c.sender.checkErr = message.ErrContentRequired
	if err := c.Update(ctx, "ana", "a", ptr(""), nil); !errors.Is(err, message.ErrContentRequired) {
		t.Errorf("texto vazio = %v", err)
	}
	if err := novaCena(agendada("a", at)).Update(ctx, "ana", "a", nil, ptr(agora.Add(-time.Hour))); !errors.Is(err, ErrInvalidTime) {
		t.Errorf("no passado = %v", err)
	}
}

func TestDeleteESee(t *testing.T) {
	c := novaCena(agendada("a", agora))
	if err := c.Delete(context.Background(), "ana", "a"); err != nil || len(c.store.rows) != 0 {
		t.Errorf("Delete = %v", err)
	}
	falhou := agendada("b", agora)
	falhou.Status = StatusFailed
	c = novaCena(falhou)
	for range 2 {
		if err := c.See(context.Background(), "ana"); err != nil {
			t.Fatal(err)
		}
	}
	if len(c.pub.events) != 1 {
		t.Errorf("eventos = %v; ver de novo não avisa ninguém", c.pub.events)
	}
}

func TestListEscondeONomeDaSalaQueNaoVeMais(t *testing.T) {
	c := novaCena(agendada("a", agora))
	if list, err := c.List(context.Background(), "ana"); err != nil || list[0].Origin == nil {
		t.Fatalf("List = %+v, %v", list, err)
	}
	c.Rooms = fakeRooms{err: message.ErrRoomNotFound}
	if list, _ := c.List(context.Background(), "ana"); list[0].Origin != nil || list[0].Content != "oi" {
		t.Errorf("List = %+v; quer o texto sem o nome da sala", list[0])
	}
}
