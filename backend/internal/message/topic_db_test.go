package message

import (
	"reflect"
	"testing"
	"time"

	"github.com/google/uuid"
)

// addTopic cria um tópico no canal, com uma mensagem dentro (rotulada).
func (s *searchDB) addTopic(t *testing.T, parentID, sourceID, name, label, content string) string {
	t.Helper()
	id := uuid.NewString()
	s.msgs[label] = uuid.NewString()
	var source any
	if sourceID != "" {
		source = sourceID
	}
	for _, q := range []struct {
		sql  string
		args []any
	}{
		{`INSERT INTO channels (id, server_id, name, type, parent_id, created_by) VALUES ($1, $2, $3, 'topic', $4, $5)`, []any{id, s.serverID, name, parentID, s.users["ana"]}},
		{`INSERT INTO topics (channel_id, parent_id, source_message_id, message_count) VALUES ($1, $2, $3, 1)`, []any{id, parentID, source}},
		{`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, $4)`, []any{s.msgs[label], s.users["ana"], id, content}},
	} {
		if _, err := s.db.Exec(s.ctx, q.sql, q.args...); err != nil {
			t.Fatal(err)
		}
	}
	return id
}

// Mensagem de tópico só entra na busca de quem pede (?topics=1): o app antigo
// não saberia abrir o resultado. Tópico de canal escondido não aparece nunca.
func TestBuscaNosTopicosSoParaQuemPede(t *testing.T) {
	s := newSearchDB(t)
	topic := s.addTopic(t, s.geral, "", "Sorvete", "no-topico", "prefiro pistache")
	s.addTopic(t, s.segredo, "", "Oculto", "no-oculto", "pistache secreto")

	if got := s.server(t, "caio", "q", "pistache"); len(got) != 0 {
		t.Errorf("sem pedir, veio %v", got)
	}
	if got := s.server(t, "caio", "q", "pistache", "topics", "1"); !reflect.DeepEqual(got, []string{"no-topico"}) {
		t.Errorf("caio achou %v", got)
	}
	if got := s.server(t, "bia", "q", "pistache", "topics", "1"); len(got) != 2 {
		t.Errorf("bia vê o canal escondido: %v", got)
	}
	if got := s.server(t, "caio", "q", "pistache", "topics", "1", "in", s.geral); len(got) != 1 {
		t.Errorf("in: do canal inclui os tópicos dele: %v", got)
	}
	page, err := MessageRepository(s.db).Search(s.ctx, SearchScope{TopicParentIDs: []string{s.geral}}, SearchFilter{Terms: []string{"pistache"}, Limit: 5}, s.users["caio"])
	if err != nil || len(page.Results) != 1 {
		t.Fatalf("resultado: %+v, %v", page, err)
	}
	if r := page.Results[0]; *r.ChannelID != topic || *r.ChannelName != "Sorvete" || *r.TopicParentID != s.geral {
		t.Errorf("o resultado diz de onde é: %+v", r)
	}
}

func TestMensagemDeOrigemTrazOCartaoDoTopico(t *testing.T) {
	s := newSearchDB(t)
	repo := MessageRepository(s.db)
	topic := s.addTopic(t, s.geral, s.msgs["ola"], "Jogar hoje", "resposta", "eu topo")

	load := func() *TopicCard {
		t.Helper()
		messages, err := (&Service{repository: repo}).ListChannelMessagesWindow(s.ctx, s.geral, s.users["bia"], ListParams{Limit: 50})
		if err != nil {
			t.Fatal(err)
		}
		var card *TopicCard
		for _, m := range messages {
			if m.ID == s.msgs["ola"] {
				card = m.Topic
			} else if m.Topic != nil {
				t.Errorf("%s não abriu tópico", m.ID)
			}
		}
		return card
	}
	if card := load(); card == nil || card.ID != topic || card.Name != "Jogar hoje" || card.MessageCount != 1 || card.Archived {
		t.Fatalf("cartão: %+v", card)
	}
	if _, err := s.db.Exec(s.ctx, `UPDATE topics SET last_activity_at = now() - interval '25 hours' WHERE channel_id = $1`, topic); err != nil {
		t.Fatal(err)
	}
	if card := load(); !card.Archived {
		t.Error("parado há mais de 24 h conta como arquivado")
	}
	// Apagar a origem não apaga o tópico.
	if err := repo.Delete(s.ctx, s.msgs["ola"]); err != nil {
		t.Fatal(err)
	}
	var alive bool
	if err := s.db.QueryRow(s.ctx, `SELECT source_message_id IS NULL FROM topics WHERE channel_id = $1`, topic).Scan(&alive); err != nil || !alive {
		t.Errorf("o tópico fica sem origem: %v %v", alive, err)
	}
}

func TestMensagemTemporariaNoTopicoSegueOPrazoDoCanal(t *testing.T) {
	s := newSearchDB(t)
	topic := s.addTopic(t, s.geral, "", "Curto", "antes", "oi")
	if _, err := s.db.Exec(s.ctx, `UPDATE channels SET disappearing_seconds = 86400 WHERE id = $1`, s.geral); err != nil {
		t.Fatal(err)
	}
	msg := &Message{ID: uuid.NewString(), AuthorID: s.users["ana"], ChannelID: &topic, Content: "some amanhã"}
	repo := MessageRepository(s.db)
	if err := repo.Create(s.ctx, msg); err != nil {
		t.Fatal(err)
	}
	got, err := repo.FindByID(s.ctx, msg.ID)
	if err != nil || got.ExpiresAt == nil || time.Until(*got.ExpiresAt) > 24*time.Hour {
		t.Errorf("prazo do pai: %+v, %v", got, err)
	}
}

// A limpeza do próprio histórico apaga sem message:delete: quem desconta do
// tópico é o próprio lote. As vencidas pelo prazo descontam pelo evento.
func TestLimpezaDescontaDaContagemDoTopico(t *testing.T) {
	s := newSearchDB(t)
	topic := s.addTopic(t, s.geral, "", "Limpo", "minha", "oi")
	for _, q := range []string{
		`UPDATE topics SET message_count = 5 WHERE channel_id = $1`,
		`INSERT INTO messages (id, author_id, channel_id, content, expires_at) SELECT gen_random_uuid(), author_id, channel_id, 'vencida', now() - interval '1 hour' FROM messages WHERE channel_id = $1`,
	} {
		if _, err := s.db.Exec(s.ctx, q, topic); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.db.Exec(s.ctx, `UPDATE messages SET expires_at = $2 WHERE id = $1`, s.msgs["minha"], PurgeMark); err != nil {
		t.Fatal(err)
	}
	if _, err := MessageRepository(s.db).DeleteExpired(s.ctx, time.Now(), 500); err != nil {
		t.Fatal(err)
	}
	var count int
	if err := s.db.QueryRow(s.ctx, `SELECT message_count FROM topics WHERE channel_id = $1`, topic).Scan(&count); err != nil || count != 4 {
		t.Errorf("contagem %d, queria 4: %v", count, err)
	}
}
