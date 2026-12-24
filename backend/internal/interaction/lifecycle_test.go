package interaction

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/message"
)

const buttons = `"components":[{"type":1,"components":[{"type":2,"label":"Mais","custom_id":"mais"}]}]`

func TestComandoChegaAoBotEARespostaPublicaMostraQuemUsou(t *testing.T) {
	w := newWorld(t)
	ev := w.open("ana", Input{Type: TypeCommand, BotID: "robo", Command: "ola", Options: map[string]json.RawMessage{"nome": []byte(`"Ana"`), "quem": []byte(`"bia"`), "onde": []byte(`"geral"`), "cargo": []byte(`"mod"`)}})
	if ev.Type != TypeCommand || ev.ServerID != "s1" || ev.ChannelID != "geral" || ev.User != (User{"ana", "ana", "Ana"}) || ev.Command.Options["nome"] != "Ana" {
		t.Errorf("evento = %+v", ev)
	}
	if ev.Member == nil || *ev.Member.Nickname != "Aninha" || ev.Member.Permissions == 0 || len(ev.Token) < 40 {
		t.Errorf("membro = %+v", ev.Member)
	}
	msg := w.reply(ev, Reply, `{"content":"oi"}`)
	post := w.posts[0]
	if msg.ID != "m1" || post.AuthorID != "robo" || post.Room != geral || !post.NoSlowmode || post.Trusted || !post.Mentions.Users || post.Mentions.Everyone {
		t.Errorf("publicou %+v", post)
	}
	if post.Interaction == nil || post.Interaction.Command != "ola" || post.Interaction.User.DisplayName != "Ana" || post.Interaction.ID != ev.ID {
		t.Errorf("interaction = %+v", post.Interaction)
	}
	w.wantEvents("update")
	if e := w.last(); e.user != "ana" || e.InteractionID != ev.ID || e.ChannelID != "geral" || e.Message != nil {
		t.Errorf("evento do app = %+v", e)
	}
}

func TestSoOBotDonoRespondeEUmaVezSo(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	first, second := w.ola(), w.ola()
	oi := callback(t, Reply, `{"content":"oi"}`)
	for name, id := range map[string][2]string{"token errado": {first.ID, "x"}, "token de outra": {first.ID, second.Token}, "sem token": {first.ID, ""}, "id inventado": {"x", first.Token}} {
		if _, err := w.Respond(ctx, id[0], id[1], oi); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s: %v", name, err)
		}
	}
	w.reply(first, Reply, `{"content":"oi"}`)
	if _, err := w.Respond(ctx, first.ID, first.Token, oi); !errors.Is(err, ErrAlreadyAnswered) {
		t.Errorf("segunda resposta: %v", err)
	}
	if len(w.posts) != 1 {
		t.Errorf("publicou %d", len(w.posts))
	}
}

func TestRespostaInvalidaNaoGastaAInteracao(t *testing.T) {
	w := newWorld(t)
	ev := w.ola()
	tests := map[string]error{`{"type":"outra"}`: ErrInvalidType, `{"type":"update","data":{"content":"x"}}`: ErrNoSource, `{"type":"defer_update"}`: ErrNoSource}
	for raw, want := range tests {
		var cb Callback
		_ = json.Unmarshal([]byte(raw), &cb)
		if _, err := w.Respond(context.Background(), ev.ID, ev.Token, cb); !errors.Is(err, want) {
			t.Errorf("%s: %v", raw, err)
		}
	}
	for _, data := range []string{`{"embeds":[{"color":"x"}]}`, `{"ephemeral":true}`, `{"ephemeral":true,"content":"` + strings.Repeat("a", 4001) + `"}`} {
		if _, err := w.Respond(context.Background(), ev.ID, ev.Token, callback(t, Reply, data)); err == nil {
			t.Errorf("%.40s passou", data)
		}
	}
	w.sendErr = message.ErrNoRoomAccess
	if _, err := w.Respond(context.Background(), ev.ID, ev.Token, callback(t, Reply, `{"content":"oi"}`)); !errors.Is(err, message.ErrNoRoomAccess) {
		t.Errorf("sem Enviar mensagens: %v", err)
	}
	w.wantEvents()
	// A efêmera não precisa de Enviar mensagens.
	if msg := w.reply(ev, Reply, `{"content":"só você","ephemeral":true}`); !msg.Ephemeral {
		t.Errorf("efêmera = %+v", msg)
	}
	w.wantEvents("reply")
}

func TestPrazoDe3Segundos(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		ev, inTime := w.ola(), w.ola()
		time.Sleep(AnswerTime - time.Millisecond)
		w.reply(inTime, Reply, `{"content":"em tempo"}`)
		time.Sleep(time.Second)
		synctest.Wait()
		w.wantEvents("update", "failed")
		if e := w.last(); e.Reason != reasonTimeout || e.InteractionID != ev.ID {
			t.Errorf("evento = %+v", e)
		}
		if _, err := w.Respond(context.Background(), ev.ID, ev.Token, callback(t, Reply, `{"content":"tarde"}`)); !errors.Is(err, ErrNotFound) {
			t.Errorf("resposta atrasada: %v", err)
		}
		time.Sleep(Lifetime)
		synctest.Wait()
		w.wantEvents("update", "failed")
		if len(w.sessions.all()) != 0 {
			t.Error("sobrou interação na memória")
		}
	})
}

func TestAdiarESeguirPor15Minutos(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		ctx := context.Background()
		ev, lost := w.ola(), w.ola()
		if _, err := w.EditOriginal(ctx, ev.ID, ev.Token, parse(t, `{"content":"antes"}`)); !errors.Is(err, ErrNoOriginal) {
			t.Errorf("editar antes de responder: %v", err)
		}
		w.reply(ev, Defer, `{"ephemeral":true}`)
		w.reply(lost, Defer, `{}`)
		time.Sleep(10 * time.Minute)
		// O ephemeral do defer manda, mesmo que a edição não diga.
		msg, err := w.EditOriginal(ctx, ev.ID, ev.Token, parse(t, `{"content":"pronto"}`))
		if err != nil || !msg.Ephemeral {
			t.Fatalf("resposta adiada = %+v, %v", msg, err)
		}
		if _, err := w.EditOriginal(ctx, ev.ID, ev.Token, parse(t, `{"embeds":[{"title":"mais"}]}`)); err != nil {
			t.Fatal(err)
		}
		if e := w.last(); e.typ != "update" || e.Message.ID != msg.ID || e.Message.Content != "pronto" || len(e.Message.Embeds) != 1 {
			t.Errorf("edição da efêmera = %+v", e)
		}
		if out, err := w.FollowUp(ctx, ev.ID, ev.Token, parse(t, `{"content":"pública"}`)); err != nil || out.Ephemeral || len(w.posts) != 1 {
			t.Errorf("seguinte = %+v, %v", out, err)
		}
		if err := w.DeleteOriginal(ctx, ev.ID, ev.Token); err != nil || w.last().DeletedMessageID != msg.ID {
			t.Errorf("apagar a efêmera: %v %+v", err, w.last())
		}
		if err := w.DeleteOriginal(ctx, ev.ID, ev.Token); !errors.Is(err, ErrNoOriginal) {
			t.Errorf("apagar de novo: %v", err)
		}
		time.Sleep(6 * time.Minute)
		synctest.Wait()
		if e := w.last(); e.typ != "failed" || e.Reason != reasonTimeout || e.InteractionID != lost.ID {
			t.Errorf("a adiada que nunca veio = %+v", e)
		}
		if _, err := w.FollowUp(ctx, ev.ID, ev.Token, parse(t, `{"content":"tarde"}`)); !errors.Is(err, ErrNotFound) {
			t.Errorf("depois de 15 min: %v", err)
		}
	})
}

func TestAdiadaPodeSerRespondidaPorMensagensOuDesistida(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	a, b := w.ola(), w.ola()
	w.reply(a, Defer, `{}`)
	if msg, err := w.FollowUp(ctx, a.ID, a.Token, parse(t, `{"content":"veio"}`)); err != nil || msg.ID != "m1" {
		t.Fatalf("FollowUp = %+v, %v", msg, err)
	}
	if _, err := w.EditOriginal(ctx, a.ID, a.Token, parse(t, `{"content":"mudei"}`)); err != nil || *w.edits[0].Content != "mudei" || w.edits[0].AuthorID != "robo" {
		t.Errorf("editar a pública: %v %+v", err, w.edits)
	}
	if err := w.DeleteOriginal(ctx, a.ID, a.Token); err != nil || len(w.messages) != 0 {
		t.Errorf("apagar a pública: %v", err)
	}
	w.reply(b, Defer, `{}`)
	if err := w.DeleteOriginal(ctx, b.ID, b.Token); err != nil {
		t.Fatal(err)
	}
	w.wantEvents("deferred", "update", "deferred", "update")
}

func TestMensagensDemais(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		ctx := context.Background()
		ev := w.ola()
		w.reply(ev, Reply, `{"content":"1"}`)
		var limit *LimitError
		var err error
		for range 6 {
			_, err = w.FollowUp(ctx, ev.ID, ev.Token, parse(t, `{"content":"mais"}`))
		}
		if !errors.As(err, &limit) || limit.Seconds() < 1 || limit.Error() == "" {
			t.Errorf("em laço: %v", err)
		}
		for range maxMessages {
			time.Sleep(2 * time.Second)
			_, err = w.FollowUp(ctx, ev.ID, ev.Token, parse(t, `{"content":"mais"}`))
		}
		if !errors.Is(err, ErrTooManyMessages) || len(w.posts) != maxMessages {
			t.Errorf("teto: %v, %d mensagens", err, len(w.posts))
		}
	})
}

func TestBotaoEmMensagemDoCanal(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	w.reply(w.ola(), Reply, `{"content":"0",`+buttons+`}`)
	msg := w.messages["m1"]
	msg.ReplyTo = &message.ReplyPreview{AuthorID: "ana", Content: "segredo"}
	w.messages["m1"] = msg
	press := Input{Type: TypeComponent, MessageID: "m1", CustomID: "mais"}

	ev := w.open("dono", press)
	if ev.Component.Kind != "button" || ev.Message.ID != "m1" || ev.Message.ReplyTo.Content != "" || ev.Command != nil {
		t.Errorf("evento = %+v", ev)
	}
	if got := w.reply(ev, Update, `{"content":"1"}`); got.Content != "1" || w.edits[0].Embeds != nil || w.edits[0].MessageID != "m1" {
		t.Errorf("update = %+v", got)
	}
	// defer_update: a @original é a mensagem do botão.
	ev = w.open("ana", press)
	w.reply(ev, DeferUpdate, `{}`)
	if _, err := w.EditOriginal(ctx, ev.ID, ev.Token, parse(t, `{"content":"2"}`)); err != nil || w.messages["m1"].Content != "2" {
		t.Errorf("editar depois do defer_update: %v", err)
	}
	// Responder a um botão cita a mensagem dele, sem a linha de comando.
	w.reply(w.open("ana", press), Reply, `{"content":"3"}`)
	if last := w.posts[len(w.posts)-1]; last.Interaction != nil || last.ReplyToID == nil || *last.ReplyToID != "m1" {
		t.Errorf("resposta ao botão = %+v", last)
	}
	// ... e sai mesmo se ela foi apagada no meio.
	ev = w.open("ana", press)
	delete(w.messages, "m1")
	w.reply(ev, Reply, `{"content":"4"}`)
	if last := w.posts[len(w.posts)-1]; last.ReplyToID != nil || last.Content != "4" {
		t.Errorf("sem a mensagem = %+v", last)
	}
}

func TestBotaoRecusas(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	w.reply(w.ola(), Reply, `{"content":"0",`+buttons+`}`)
	other := w.messages["m1"]
	elsewhere := "outro"
	other.ChannelID = &elsewhere
	w.messages["fora"] = other
	gone := w.messages["m1"]
	gone.AuthorID = "bot-apagado"
	w.messages["orfa"] = gone
	tests := []struct {
		name, user string
		in         Input
		want       error
	}{
		{"custom_id inventado", "ana", Input{Type: TypeComponent, MessageID: "m1", CustomID: "x"}, ErrComponentNotFound},
		{"mensagem de outro canal", "ana", Input{Type: TypeComponent, MessageID: "fora", CustomID: "mais"}, ErrComponentNotFound},
		{"mensagem que não existe", "ana", Input{Type: TypeComponent, MessageID: "x", CustomID: "mais"}, ErrComponentNotFound},
		{"efêmera vencida", "ana", Input{Type: TypeComponent, MessageID: "x", CustomID: "mais", InteractionID: "y"}, ErrExpired},
		{"bot que sumiu", "ana", Input{Type: TypeComponent, MessageID: "orfa", CustomID: "mais"}, ErrBotGone},
		{"comando de quem não escreve", "bia", Input{Type: TypeCommand, BotID: "robo", Command: "ola"}, message.ErrNoRoomAccess},
		{"comando de quem não vê", "estranho", Input{Type: TypeCommand, BotID: "robo", Command: "ola"}, message.ErrRoomNotFound},
		{"botão de quem não vê", "estranho", Input{Type: TypeComponent, MessageID: "m1", CustomID: "mais"}, message.ErrRoomNotFound},
		{"modal de quem não vê", "estranho", Input{Type: TypeModal, InteractionID: "x"}, message.ErrRoomNotFound},
		{"comando inventado", "ana", Input{Type: TypeCommand, BotID: "robo", Command: "x"}, botcommand.ErrNotFound},
		{"tipo inventado", "ana", Input{Type: "ping"}, ErrInvalidUse},
		{"modal de ninguém", "ana", Input{Type: TypeModal, InteractionID: "x"}, ErrExpired},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := w.Open(ctx, geral, tt.user, tt.in); !errors.Is(err, tt.want) {
				t.Errorf("Open = %v, quer %v", err, tt.want)
			}
		})
	}
	delete(w.snap.MemberRoles, "robo") // tirado do servidor
	if _, err := w.Open(ctx, geral, "ana", Input{Type: TypeComponent, MessageID: "m1", CustomID: "mais"}); !errors.Is(err, ErrBotGone) {
		t.Errorf("bot tirado do servidor: %v", err)
	}
}

func TestBotaoDaEfemeraSoDeQuemRecebeu(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		ctx := context.Background()
		sent := w.reply(w.ola(), Reply, `{"embeds":[{"title":"Título","image":{"url":"https://ex.com/a.png"}}],"ephemeral":true,`+buttons+`}`)
		if !sent.ContentIsFallback || sent.Content != "Título" || sent.Author.ID != "robo" || !sent.Author.IsBot || sent.Embeds[0].Image.ProxyURL == "" {
			t.Errorf("efêmera = %+v", sent)
		}
		press := Input{Type: TypeComponent, MessageID: sent.ID, CustomID: "mais", InteractionID: "qualquer"}
		if _, err := w.Open(ctx, geral, "dono", press); !errors.Is(err, ErrExpired) {
			t.Errorf("outra pessoa: %v", err)
		}
		if _, err := w.Open(ctx, message.Room{ConversationID: "dm"}, "ana", press); !errors.Is(err, ErrExpired) {
			t.Errorf("outra sala: %v", err)
		}
		time.Sleep(14 * time.Minute)
		ev := w.open("ana", press)
		if !ev.Message.Ephemeral {
			t.Errorf("evento = %+v", ev.Message)
		}
		w.reply(ev, Update, `{"content":"trocada"}`)
		if e := w.last(); e.typ != "update" || e.InteractionID != ev.ID || e.Message.ID != sent.ID || e.Message.Content != "trocada" || e.Message.ContentIsFallback {
			t.Errorf("evento = %+v", e)
		}
		time.Sleep(14 * time.Minute) // usar renovou
		w.reply(w.open("ana", press), Reply, `{"content":"pública"}`)
		if w.posts[0].ReplyToID != nil {
			t.Error("não dá para citar uma efêmera")
		}
		time.Sleep(Lifetime)
		if _, err := w.Open(ctx, geral, "ana", press); !errors.Is(err, ErrExpired) {
			t.Errorf("vencida: %v", err)
		}
	})
}

func TestEfemeraPedeOBotAindaNaSala(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	ev := w.ola()
	w.reply(ev, Reply, `{"content":"oi","ephemeral":true}`)
	delete(w.snap.MemberRoles, "robo")
	if _, err := w.FollowUp(ctx, ev.ID, ev.Token, parse(t, `{"content":"x","ephemeral":true}`)); !errors.Is(err, message.ErrNoRoomAccess) {
		t.Errorf("mandar depois de sair: %v", err)
	}
	if _, err := w.EditOriginal(ctx, ev.ID, ev.Token, parse(t, `{"content":"x"}`)); !errors.Is(err, message.ErrNoRoomAccess) {
		t.Errorf("editar depois de sair: %v", err)
	}
}

func TestModalDeUmBotao(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	w.reply(w.ola(), Reply, `{"content":"0",`+buttons+`}`)
	ev := w.open("ana", Input{Type: TypeComponent, MessageID: "m1", CustomID: "mais"})
	const form = `{"custom_id":"form","title":"Conte","fields":[{"id":"nome","label":"Nome","required":true}]}`
	w.reply(ev, OpenModal, form)
	if e := w.last(); e.typ != "modal" || e.Bot.DisplayName != "Robo" || e.Modal == nil || e.CustomID != "form" || len(e.Fields) != 1 {
		t.Fatalf("evento = %+v", e)
	}
	if _, err := w.EditOriginal(ctx, ev.ID, ev.Token, parse(t, `{"content":"x"}`)); !errors.Is(err, ErrNoOriginal) {
		t.Errorf("modal não é mensagem: %v", err)
	}
	send := Input{Type: TypeModal, InteractionID: ev.ID, CustomID: "form", Values: []byte(`{"nome":"Ana"}`)}
	for name, change := range map[string]func(in *Input){"custom_id": func(in *Input) { in.CustomID = "x" }, "interação": func(in *Input) { in.InteractionID = "x" }} {
		wrong := send
		change(&wrong)
		if _, err := w.Open(ctx, geral, "ana", wrong); !errors.Is(err, ErrExpired) {
			t.Errorf("%s trocado: %v", name, err)
		}
	}
	if _, err := w.Open(ctx, geral, "dono", send); !errors.Is(err, ErrExpired) {
		t.Errorf("o modal de outra pessoa: %v", err)
	}
	blank := send
	blank.Values = []byte(`{}`)
	var invalid *InvalidValue
	if _, err := w.Open(ctx, geral, "ana", blank); !errors.As(err, &invalid) || invalid.Name != "nome" {
		t.Errorf("campo em branco: %v", err)
	}
	sent := w.open("ana", send)
	if sent.Modal.Values["nome"] != "Ana" || sent.Message == nil || sent.Message.ID != "m1" {
		t.Errorf("evento do modal = %+v", sent)
	}
	if _, err := w.Respond(ctx, sent.ID, sent.Token, callback(t, OpenModal, form)); !errors.Is(err, ErrModalInModal) {
		t.Errorf("modal em modal: %v", err)
	}
	w.reply(sent, Update, `{"content":"Ana"}`)
	if w.messages["m1"].Content != "Ana" {
		t.Error("o modal não trocou a mensagem do botão")
	}
	delete(w.messages, "m1")
	if again := w.open("ana", send); again.Message != nil {
		t.Errorf("mensagem apagada no evento = %+v", again.Message)
	}
}

func TestModalDeUmComandoMostraOComandoNaResposta(t *testing.T) {
	w := newWorld(t)
	ev := w.ola()
	w.reply(ev, OpenModal, `{"custom_id":"f","title":"T","fields":[{"id":"a","label":"A"}]}`)
	w.reply(w.open("ana", Input{Type: TypeModal, InteractionID: ev.ID, CustomID: "f", Values: []byte(`{}`)}), Reply, `{"content":"ok"}`)
	if in := w.posts[0].Interaction; in == nil || in.Command != "ola" {
		t.Errorf("interaction = %+v", in)
	}
}

func TestNaDM(t *testing.T) {
	w := newWorld(t)
	dm := message.Room{ConversationID: "dm"}
	in := Input{Type: TypeCommand, BotID: "robo", Command: "ola", Options: map[string]json.RawMessage{"quem": []byte(`"robo"`)}}
	opened, err := w.Open(context.Background(), dm, "ana", in)
	if err != nil {
		t.Fatal(err)
	}
	opened.Deliver()
	ev := w.toBot[0]
	if ev.ConversationID != "dm" || ev.Member != nil || ev.ServerID != "" {
		t.Errorf("evento = %+v", ev)
	}
	msg := w.reply(ev, Reply, `{"content":"oi","ephemeral":true}`)
	if *msg.ConversationID != "dm" || msg.ChannelID != nil || w.last().ConversationID != "dm" {
		t.Errorf("efêmera na DM = %+v", msg)
	}
	for _, option := range []string{"onde", "cargo"} {
		in.Options = map[string]json.RawMessage{option: []byte(`"geral"`)}
		var invalid *InvalidValue
		if _, err := w.Open(context.Background(), dm, "ana", in); !errors.As(err, &invalid) || invalid.Name != option {
			t.Errorf("%s na DM: %v", option, err)
		}
	}
}

func TestReinicioAvisaQuemEsperava(t *testing.T) {
	w := newWorld(t)
	answered, waiting, later := w.ola(), w.ola(), w.ola()
	w.reply(answered, Reply, `{"content":"oi"}`)
	w.reply(later, Defer, `{}`)
	if told := w.Shutdown(); told != 2 {
		t.Errorf("avisou %d", told)
	}
	w.wantEvents("update", "deferred", "failed", "failed")
	if w.last().Reason != reasonRestarted {
		t.Errorf("motivo = %+v", w.last())
	}
	if _, err := w.Respond(context.Background(), waiting.ID, waiting.Token, callback(t, Reply, `{"content":"x"}`)); !errors.Is(err, ErrNotFound) {
		t.Errorf("responder depois: %v", err)
	}
}

func TestTokenTrocadoEncerraAsInteracoesDoBot(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		ev := w.ola()
		w.DropBot("outro")
		w.DropBot("robo")
		synctest.Wait()
		w.wantEvents("failed")
		if _, err := w.find(ev.ID, ev.Token); !errors.Is(err, ErrNotFound) {
			t.Errorf("o token da interação ainda vale: %v", err)
		}
	})
}

func TestAcimaDoTetoAMaisAntigaFalha(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		w.sessions.max = 1
		first := w.ola()
		w.ola()
		synctest.Wait()
		w.wantEvents("failed")
		if e := w.last(); e.InteractionID != first.ID || e.Reason != reasonUnavailable {
			t.Errorf("evento = %+v", e)
		}
	})
}
