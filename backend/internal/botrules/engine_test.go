package botrules

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
	"gin-quickstart/backend/internal/server"
)

func say(channel, content string) string {
	return `{"type":"send_message","channel_id":"` + channel + `","content":"` + content + `"}`
}

func withConditions(conditions, trigger string, actions ...string) string {
	return strings.Replace(ruleJSON(trigger, actions...), `{"trigger"`, `{"conditions":`+conditions+`,"trigger"`, 1)
}

func want(t *testing.T, got, want string) {
	t.Helper()
	if got != want {
		t.Errorf("fez:\n%s\nquero:\n%s", got, want)
	}
}

func TestBoasVindasNoServidorCerto(t *testing.T) {
	e := newEnv(t, ruleJSON(join, say(general, "Oi, {usuario}! {canal} de {servidor}, {servidor.membros} pessoas"), `{"type":"dm","content":"oi, {usuario.nome}"}`))
	want(t, e.join("bia", sala), general+": Oi, @bia! #geral de Sala @\u200ball, 4 pessoas\ndm-bia: oi, BIA")
	want(t, e.join("bia", "outra"), "")
	want(t, e.join("outrobo", sala), "")
	if e.marks["r0"] != "ok" {
		t.Errorf("ficha = %v", e.marks)
	}
}

func TestSaidaUsaONomeDaConta(t *testing.T) {
	e := newEnv(t, ruleJSON(`{"type":"member_leave"}`, say(general, "{usuario.nome} saiu")))
	want(t, e.deliver(botevent.MemberLeave, sala, "", "", false, botevent.MemberLeaveData{ServerID: sala, UserID: "saiu"}), general+": SAIU saiu")
}

func TestRespostaAutomatica(t *testing.T) {
	e := newEnv(t,
		ruleJSON(hears, `{"type":"react","emoji":"👋"}`, `{"type":"reply","content":"Oi, {usuario.nome}: {mensagem}"}`),
		ruleJSON(`{"type":"mention"}`, `{"type":"random_reply","options":["fala"]}`),
	)
	want(t, e.say("ana", general, "oi @all"), "robo reage 👋 em m1\n"+general+" em m1: Oi, Aninha @\u200bhere: oi @\u200ball")
	want(t, e.say("bia", general, "foi"), "")
	bot := message.Message{ID: "m", AuthorID: "x", Author: &message.Author{IsBot: true}, Content: "oi"}
	hook, kind := "w", "birthday"
	for name, m := range map[string]message.Message{
		"bot":     bot,
		"webhook": {AuthorID: "w", Content: "oi", Rich: message.Rich{WebhookID: &hook}},
		"sistema": {AuthorID: "ana", SystemKind: &kind, Content: "oi"},
	} {
		if got := e.deliver(botevent.MessageCreate, sala, general, "", true, botevent.MessageData{Message: m}); got != "" {
			t.Errorf("%s disparou: %s", name, got)
		}
	}
	want(t, e.deliver(botevent.MessageUpdate, sala, general, "", true, botevent.MessageData{Message: message.Message{AuthorID: "ana", Content: "oi"}}), "")
	want(t, e.deliver(botevent.MessageCreate, "", "", "dm-ana", true, botevent.MessageData{Message: message.Message{ID: "m2", AuthorID: "ana", Content: "bom dia"}}), "dm-ana em m2: fala")
}

func TestApagaEResponde(t *testing.T) {
	e := newEnv(t, ruleJSON(hears, `{"type":"reply","content":"sem isso aqui"}`, `{"type":"delete_message"}`))
	want(t, e.say("ana", general, "oi"), "robo apaga m1\n"+general+": sem isso aqui")
}

// Um texto cheio de variáveis não vira uma consulta por variável, e o sorteado é o
// mesmo na mensagem inteira.
func TestVariavelRepetidaSeResolveUmaVez(t *testing.T) {
	many := strings.Repeat("{canal}{membro.aleatorio} ", 100)
	e := newEnv(t, ruleJSON(join, say(general, many), say(general, many)))
	got := e.join("bia", sala)
	if e.lookups > 5 {
		t.Errorf("%d consultas", e.lookups)
	}
	words := map[string]bool{}
	for _, w := range strings.Fields(got) {
		words[strings.TrimPrefix(w, general+":")] = true
	}
	delete(words, "")
	if len(words) != 1 {
		t.Errorf("valores diferentes: %v", words)
	}
}

// A execução que começou antes de a regra mudar não marca a regra nova.
func TestFalhaVelhaNaoMarcaARegraNova(t *testing.T) {
	e := newEnv(t, ruleJSON(join, say(gone, "x")))
	old := e.engine.index.of(theBot).byTrigger[OnMemberJoin][0]
	e.load(ruleJSON(join, say(general, "x")))
	e.fail["send:"+gone] = message.ErrRoomNotFound
	e.engine.run(context.Background(), old, &occurrence{botID: theBot, serverID: sala, userID: "bia"})
	if len(e.marks) != 0 {
		t.Errorf("ficha = %v", e.marks)
	}
}

func TestReacaoDaCargo(t *testing.T) {
	e := newEnv(t, ruleJSON(`{"type":"reaction","emoji":"❤️","message_id":"`+aChannel+`"}`, `{"type":"add_role","role_id":"`+vip+`"}`))
	react := func(typ, who, id, emoji string) string {
		return e.deliver(typ, sala, general, "", false, botevent.ReactionData{ServerID: sala, ChannelID: general, MessageID: id, UserID: who, Emoji: emoji})
	}
	want(t, react(botevent.ReactionAdd, "bia", aChannel, "❤"), "robo: cargo de bia = true")
	want(t, react(botevent.ReactionAdd, "bia", aChannel, "❤"), "") // já tem
	want(t, react(botevent.ReactionAdd, "dono", "outra", "❤"), "")
	want(t, react(botevent.ReactionAdd, "dono", aChannel, "👍"), "")
	want(t, react(botevent.ReactionRemove, "dono", aChannel, "❤"), "")
}

func TestCondicoes(t *testing.T) {
	e := newEnv(t, withConditions(`{"channel_ids":["`+general+`"],"role_ids":["`+vip+`"],"cooldown_seconds":90}`, hears, reply))
	want(t, e.say("bia", general, "oi"), "")
	want(t, e.say("ana", secret, "oi"), "")
	want(t, e.say("ana", topic, "oi"), topic+" em m1: oi")
	want(t, e.say("ana", general, "oi"), "") // na espera
	e.now = e.now.Add(90 * time.Second)
	want(t, e.say("ana", general, "oi"), general+" em m1: oi")
	// No privado não há canal nem cargo.
	want(t, e.deliver(botevent.MessageCreate, "", "", "dm-ana", true, botevent.MessageData{Message: message.Message{AuthorID: "ana", Content: "oi"}}), "")
	e.load(withConditions(`{"role_ids":["`+vip+`"]}`, hears, reply))
	want(t, e.deliver(botevent.MessageCreate, "", "", "dm-ana", true, botevent.MessageData{Message: message.Message{AuthorID: "ana", Content: "oi"}}), "")
}

func TestComandoEBotao(t *testing.T) {
	e := newEnv(t,
		ruleJSON(`{"type":"command","name":"ola","description":"x","options":[{"name":"quem","description":"x","type":"user"},{"name":"onde","description":"x","type":"channel"},{"name":"cargo","description":"x","type":"role"},{"name":"nota","description":"x","type":"number"},{"name":"sim","description":"x","type":"boolean"},{"name":"texto","description":"x","type":"string"},{"name":"cor","description":"x","type":"string","choices":[{"name":"Azul","value":"azul"}]},{"name":"falta","description":"x","type":"string"}]}`,
			`{"type":"reply","content":"{opcao.quem} {opcao.onde} {opcao.cargo} {opcao.nota} {opcao.sim} {opcao.texto} {opcao.cor}[{opcao.falta}]","ephemeral":true}`),
		ruleJSON(button, `{"type":"toggle_role","role_id":"`+vip+`"}`),
		ruleJSON(`{"type":"button","custom_id":"nada"}`, say(general, "clicou")),
		ruleJSON(`{"type":"command","name":"quieto","description":"x"}`, say(general, "foi")),
		ruleJSON(`{"type":"button","custom_id":"vazio"}`, `{"type":"random_reply","options":["{usuario.nome}"]}`),
	)
	want(t, e.use(used("ola", map[string]any{"quem": "bia", "onde": general, "cargo": vip, "nota": 1.5, "sim": true, "texto": "@all {usuario}", "cor": "azul"}), "ana", general),
		"só para você reply: @bia #geral Bia 1.5 sim @\u200ball {usuario} Azul[]")
	want(t, e.use(pressed("quero"), "bia", general), "robo: cargo de bia = true\nsó para você reply: Agora você tem o cargo **Bia**.")
	want(t, e.use(pressed("quero"), "bia", general), "robo: cargo de bia = false\nsó para você reply: Você não tem mais o cargo **Bia**.")
	want(t, e.use(pressed("nada"), "bia", general), general+": clicou\ndefer_update")
	want(t, e.use(used("quieto", nil), "bia", general), general+": foi\nsó para você reply: Pronto.")
	want(t, e.use(pressed("vazio"), "bia", general), "reply: BIA")
	want(t, e.use(pressed("outro"), "bia", general), "ninguém atende")
	want(t, e.use(used("outro", nil), "bia", general), "ninguém atende")
	want(t, e.use(interaction.Event{Type: interaction.TypeModal}, "bia", general), "ninguém atende")
	if _, err := e.engine.Interact(context.Background(), "x", pressed("quero")); err == nil {
		t.Error("bot sem regra respondeu")
	}
}

func TestQuemNaoPodeUsarFicaSabendo(t *testing.T) {
	e := newEnv(t,
		withConditions(`{"role_ids":["`+vip+`"]}`, button, reply),
		withConditions(`{"channel_ids":["`+secret+`"]}`, command, reply),
		withConditions(`{"cooldown_seconds":3600}`, `{"type":"button","custom_id":"lento"}`, reply),
		ruleJSON(`{"type":"button","custom_id":"fora"}`, `{"type":"add_role","role_id":"`+alien+`"}`),
		ruleJSON(`{"type":"button","custom_id":"longe"}`, say(foreign, "x")),
		ruleJSON(`{"type":"button","custom_id":"cargo"}`, `{"type":"add_role","role_id":"`+vip+`"}`),
	)
	want(t, e.use(pressed("quero"), "bia", general), "só para você reply: Você não tem o cargo que pode usar isto.")
	want(t, e.use(used("ola", nil), "bia", general), "só para você reply: Isto não funciona neste canal.")
	want(t, e.use(pressed("lento"), "bia", general), "reply: oi")
	want(t, e.use(pressed("lento"), "ana", general), "só para você reply: Espere 1 hora para usar de novo.")
	want(t, e.use(pressed("fora"), "bia", general), "só para você reply: Isto é de outro servidor.")
	want(t, e.use(pressed("longe"), "bia", general), "só para você reply: Isto é de outro servidor.")
	// Do privado: canal, só de servidor em que a pessoa está; cargo, nunca.
	want(t, e.use(pressed("longe"), "bia", ""), foreign+": x\ndefer_update")
	want(t, e.use(pressed("longe"), "ana", ""), "só para você reply: Isto é de outro servidor.")
	want(t, e.use(pressed("cargo"), "ana", ""), "só para você reply: Cargo só dá para mudar dentro do servidor. Use lá.")
	if e.marks["r3"] != "" || e.marks["r4"] != "ok" {
		t.Errorf("a recusa não é defeito da regra: %v", e.marks)
	}
}

func TestRegraQueFalhaFicaMarcada(t *testing.T) {
	e := newEnv(t, ruleJSON(button, `{"type":"reply","content":"Cargo dado!"}`, `{"type":"add_role","role_id":"`+staff+`"}`))
	want(t, e.use(pressed("quero"), "bia", general), "só para você reply: O bot não conseguiu fazer isso. Quem cuida dele já pode ver o motivo.")
	if !strings.Contains(e.marks["r0"], "Suba o cargo do bot") {
		t.Errorf("ficha = %v", e.marks)
	}
	// O mesmo motivo não é gravado de novo; dar certo limpa.
	e.marks = map[string]string{}
	e.use(pressed("quero"), "bia", general)
	if len(e.marks) != 0 {
		t.Errorf("gravou de novo: %v", e.marks)
	}
	for reason, rule := range map[string]string{
		"O cargo não existe mais":          ruleJSON(button, `{"type":"add_role","role_id":"`+dead+`"}`),
		"O canal não existe mais":          ruleJSON(button, say(gone, "x")),
		"não pode escrever neste canal":    ruleJSON(button, say(general, "x")),
		"Gerenciar mensagens":              ruleJSON(hears, `{"type":"delete_message"}`),
		"A mensagem não pôde sair: embeds": ruleJSON(hears, say(secret, "x")),
	} {
		e.load(rule)
		e.fail = map[string]error{"send:" + gone: message.ErrRoomNotFound, "send:" + general: message.ErrNoRoomAccess, "delete": message.ErrNotAuthor, "send:" + secret: richmessage.Invalid("embeds", "x")}
		e.use(pressed("quero"), "bia", general)
		e.say("bia", general, "oi")
		if !strings.Contains(e.marks["r0"], reason) {
			t.Errorf("ficha = %q; quero %q", e.marks["r0"], reason)
		}
	}
	// Sem a permissão de reagir.
	e.load(ruleJSON(hears, `{"type":"react","emoji":"👋"}`))
	e.say("bia", secret, "oi")
	if !strings.Contains(e.marks["r0"], "Adicionar reações") {
		t.Errorf("reação: %v", e.marks)
	}
	// A resposta que não sai também conta.
	e.load(ruleJSON(button, reply))
	e.fail = map[string]error{"respond": message.ErrNoRoomAccess}
	e.use(pressed("quero"), "bia", general)
	if !strings.Contains(e.marks["r0"], "não pode escrever") {
		t.Errorf("resposta: %v", e.marks)
	}
}

func TestFalhaQueNaoEhDaRegra(t *testing.T) {
	e := newEnv(t, ruleJSON(button, `{"type":"dm","content":"oi"}`))
	e.fail["dm"] = friendship.ErrCannotMessage
	want(t, e.use(pressed("quero"), "bia", general), "só para você reply: "+noDM)
	e.fail["dm"] = errors.New("banco fora")
	want(t, e.use(pressed("quero"), "bia", general), "só para você reply: Algo deu errado. Tente de novo.")
	want(t, e.use(pressed("quero"), "sumiu", general), "só para você reply: Algo deu errado. Tente de novo.")
	if len(e.marks) != 0 {
		t.Errorf("ficha = %v", e.marks)
	}
	delete(e.fail, "dm")
	for range dmsPerMinute {
		e.use(pressed("quero"), "ana", general)
	}
	want(t, e.use(pressed("quero"), "ana", general), "só para você reply: O bot já te mandou mensagens demais agora.")
}

func TestLimiteDeAcoes(t *testing.T) {
	e := newEnv(t, ruleJSON(hears, reply))
	for range ActionsPerMinute {
		e.say("bia", general, "oi")
	}
	want(t, e.say("bia", general, "oi"), "")
	if !strings.Contains(e.marks["r0"], "60 ações por minuto") {
		t.Errorf("ficha = %v", e.marks)
	}
	e.now = e.now.Add(time.Minute)
	want(t, e.say("bia", general, "oi"), general+" em m1: oi")
}

func TestContadorSomaUmaVezPorUso(t *testing.T) {
	e := newEnv(t, ruleJSON(hears, say(general, "{contador:oi} e {contador:OI}"), `{"type":"reply","content":"{contador:oi} {membro.aleatorio}"}`))
	got := e.say("ana", general, "oi")
	if !strings.HasPrefix(got, general+": 1 e 1\n"+general+" em m1: 1 @") || strings.Contains(got, "@robo") {
		t.Errorf("= %s", got)
	}
	if e.say("ana", general, "oi"); e.counters[sala+"oi"] != 2 {
		t.Errorf("contadores = %v", e.counters)
	}
}

func TestHorario(t *testing.T) {
	e := newEnv(t, ruleJSON(`{"type":"schedule","daily_at":"10:00"}`, say(general, "bom dia, {canal} de {servidor.membros}")))
	rule := e.rules[theBot][0]
	e.due = []Due{{BotID: theBot, Rule: rule}}
	e.engine.tick(context.Background())
	e.drain()
	want(t, e.did(), general+": bom dia, #geral de 4")
	if e.marks["r0"] != "ok" {
		t.Errorf("ficha = %v", e.marks)
	}
	e.due = []Due{{BotID: theBot, Rule: rule, At: e.now.Add(-time.Hour)}}
	e.engine.tick(context.Background())
	e.drain()
	want(t, e.did(), "")
	// Regra que ainda não está na memória, com o canal apagado.
	e.due = []Due{{BotID: "novo", Rule: Rule{ID: "z", Trigger: rule.Trigger, Actions: []Action{{Type: DoSendMessage, ChannelID: gone, Content: "x"}}}}}
	e.engine.tick(context.Background())
	e.drain()
	if !strings.Contains(e.marks["z"], "canal não existe") {
		t.Errorf("ficha = %v", e.marks)
	}
	// Mais do que cabe numa leva: a rodada continua até acabar.
	for i := range claimLimit + 5 {
		e.due = append(e.due, Due{BotID: "b" + itoa(i), Rule: Rule{ID: "z", Trigger: Trigger{Type: OnSchedule, EveryMinutes: 5}}})
	}
	e.engine.tick(context.Background())
	if len(e.due) != 0 {
		t.Errorf("sobraram %d", len(e.due))
	}
	e.fail["store"] = errors.New("banco fora")
	e.engine.tick(context.Background())
}

func TestRegrasEmVigorEPresenca(t *testing.T) {
	e := newEnv(t, ruleJSON(button, reply))
	if e.engine.Wants(theBot) || e.engine.Wants("x") {
		t.Error("só botão não precisa do barramento")
	}
	if e.online[theBot] != 1 {
		t.Errorf("online = %v", e.online)
	}
	e.load(ruleJSON(hears, reply))
	if !e.engine.Wants(theBot) || e.online[theBot] != 1 {
		t.Error("a regra nova não entrou")
	}
	// Suspenso: o banco já não o devolve.
	e.rules[theBot] = nil
	e.engine.Revoked("pessoa")
	e.engine.Revoked(theBot)
	if e.engine.Wants(theBot) || e.online[theBot] != 0 {
		t.Error("o bot suspenso continua")
	}
	e.engine.Deliver(theBot, botevent.NewEvent(botevent.ServerLeave, nil))
}

func TestStartRodaAsFilas(t *testing.T) {
	e := newEnv(t, ruleJSON(join, say(general, "oi")))
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan string, 1)
	e.engine.Sender = senderFunc(func(p message.RichPost) { done <- p.Content })
	if err := e.engine.Start(ctx); err != nil {
		t.Fatal(err)
	}
	go e.engine.Schedule(ctx, time.Hour)
	ev := botevent.NewEvent(botevent.MemberJoin, botevent.MemberData{Member: server.ServerMember{UserID: "bia"}})
	ev.ServerID = sala
	e.engine.Deliver(theBot, ev)
	select {
	case got := <-done:
		want(t, got, "oi")
	case <-time.After(5 * time.Second):
		t.Fatal("ninguém rodou a regra")
	}
	cancel()
	broken := newEnv(t)
	broken.fail["store"] = errors.New("banco fora")
	if broken.engine.Start(ctx) == nil {
		t.Error("começou sem as regras")
	}
}

type senderFunc func(p message.RichPost)

func (f senderFunc) Publish(_ context.Context, p message.RichPost) (*message.Message, error) {
	f(p)
	return nil, nil
}

func TestFilaCheiaNaoTrava(t *testing.T) {
	e := newEnv(t, ruleJSON(hears, reply))
	for range laneQueue + 5 {
		ev := botevent.NewEvent(botevent.MessageCreate, botevent.MessageData{Message: message.Message{AuthorID: "bia", Content: "oi"}})
		ev.ServerID, ev.ChannelID = sala, general
		e.engine.Deliver(theBot, ev)
	}
}

func TestEsperas(t *testing.T) {
	c := newCooldowns()
	now := time.Now()
	for i := range maxCooldowns + 1 {
		c.take(itoa(i), time.Hour, now)
	}
	if len(c.until) != 1 {
		t.Errorf("sobraram %d", len(c.until))
	}
	for i := range maxCooldowns {
		c.take(itoa(i), time.Second, now)
	}
	c.take("nova", time.Hour, now.Add(time.Minute))
	if len(c.until) > 2 {
		t.Errorf("as vencidas ficaram: %d", len(c.until))
	}
	for left, text := range map[time.Duration]string{time.Second: "1 segundo", 90 * time.Second: "2 minutos", time.Minute: "1 minuto", 2 * time.Hour: "2 horas"} {
		if got := waitText(left); got != text {
			t.Errorf("%v = %s", left, got)
		}
	}
}
