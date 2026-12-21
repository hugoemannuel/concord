package agenda

import (
	"context"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/topic"

	"github.com/google/uuid"
)

// Agendar dentro de um tópico, com as permissões, a gravação da mensagem e o
// acompanhamento dos tópicos de verdade (só os eventos são de mentira).

type semEventos struct{ message.EventPublisher }

func (semEventos) PublishMessageCreate(message.CreateEvent)      {}
func (semEventos) PublishToChannelViewers(_, _, _ string, _ any) {}
func (semEventos) PublishToOpenChannel(_, _ string, _ any)       {}
func (semEventos) PublishToUser(_, _ string, _ any)              {}
func (semEventos) MentionedUserIDs(context.Context, string, message.Message) ([]string, error) {
	return nil, nil
}

type canaisDoBanco struct{ banco }

func (c canaisDoBanco) ChannelServerID(ctx context.Context, id string) (string, error) {
	var servidor string
	err := c.db.QueryRow(ctx, `SELECT server_id::text FROM channels WHERE id = $1`, id).Scan(&servidor)
	return servidor, err
}

type cenaTopico struct {
	banco
	*ScheduledService
	perms           *permission.Service
	topicos         *topic.Repository
	servidor, forum string
	caio            string
}

func novaCenaTopico(t *testing.T) cenaTopico {
	b := abrirBanco(t)
	ana, caio := b.pessoa(), b.pessoa()
	canal := b.canal(ana)
	servidor, err := canaisDoBanco{b}.ChannelServerID(context.Background(), canal)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{ana, caio} {
		b.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, servidor, id)
	}
	forum := uuid.NewString()
	b.exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, 'ideias', 'forum', $3)`, forum, servidor, ana)
	b.exec(`INSERT INTO roles (id, server_id, name, permissions, position, is_default)
		SELECT gen_random_uuid(), $1, '@everyone', $2, 0, TRUE
		WHERE NOT EXISTS (SELECT 1 FROM roles WHERE server_id = $1 AND is_default)`, servidor, permission.ViewChannel|permission.SendMessages|permission.ReadHistory)

	perms := permission.PermissionService(permission.PermissionRepository(b.db))
	topicos := topic.NewRepository(b.db)
	mensagens := message.MessageRepository(b.db)
	eventos := topic.WrapMessages(semEventos{}, topic.NewTracker(topicos, perms, semEventos{}, semEventos{}))
	svc := message.MessageService(mensagens, eventos, canaisDoBanco{b}, nil, nil, perms)
	acesso := message.NewServiceRoomAccess(nil, perms, nil, nil)
	return cenaTopico{banco: b, perms: perms, topicos: topicos, servidor: servidor, forum: forum, caio: caio,
		ScheduledService: NewScheduledService(ScheduledDeps{
			Store: b.Repository, Sender: message.NewRoomSender(svc, message.NewForwardRooms(acesso, perms, perms), nil),
			Sent: mensagens, Rooms: acesso, Pub: &fakePub{}, Push: &fakePush{},
		})}
}

func (c cenaTopico) post() string {
	c.t.Helper()
	id, err := c.topicos.Create(context.Background(), topic.NewTopic{ServerID: c.servidor, ParentID: c.forum, Name: "post", OwnerID: c.caio, AutoArchiveMinutes: 60})
	if err != nil {
		c.t.Fatal(err)
	}
	return id
}

// agendarJa agenda pela regra de verdade e adianta o relógio da linha.
func (c cenaTopico) agendarJa(canal string) string {
	c.t.Helper()
	m, err := c.Create(context.Background(), c.caio, NewScheduled{ChannelID: canal, Content: "no tópico", SendAt: time.Now().Add(time.Hour)})
	if err != nil {
		c.t.Fatal(err)
	}
	c.exec(`UPDATE scheduled_messages SET send_at = now() - interval '1 second' WHERE id = $1`, m.ID)
	return m.ID
}

func (c cenaTopico) saiuEm(id string) string {
	var canal string
	_ = c.db.QueryRow(context.Background(), `SELECT channel_id::text FROM messages WHERE id = $1`, id).Scan(&canal)
	return canal
}

func TestAgendadaSaiNoPostEReabreOArquivado(t *testing.T) {
	c := novaCenaTopico(t)
	ctx, post := context.Background(), c.post()
	id := c.agendarJa(post)
	c.exec(`UPDATE topics SET last_activity_at = now() - interval '2 hours' WHERE channel_id = $1`, post)
	if antes, err := c.topicos.Find(ctx, c.caio, post); err != nil || !antes.Archived {
		t.Fatalf("antes = %+v, %v; quer arquivado", antes, err)
	}
	c.DeliverDue(ctx)
	if got := c.saiuEm(id); got != post {
		t.Fatalf("saiu em %q; quer o post %s", got, post)
	}
	if depois, err := c.topicos.Find(ctx, c.caio, post); err != nil || depois.Archived || depois.MessageCount != 1 {
		t.Errorf("depois = %+v, %v; quer reaberto, com a mensagem contada", depois, err)
	}
}

func TestAgendadaEmTopicoFechadoPelaModeracaoGuardaOTexto(t *testing.T) {
	c := novaCenaTopico(t)
	ctx, post := context.Background(), c.post()
	id := c.agendarJa(post)
	c.exec(`UPDATE topics SET locked = TRUE, closed_at = now() WHERE channel_id = $1`, post)
	c.perms.SetTopic(post, permission.ChannelRef{ServerID: c.servidor, ParentID: c.forum, Locked: true})
	c.DeliverDue(ctx)
	m, err := c.FindScheduled(ctx, c.caio, id)
	if err != nil || m.Status != StatusFailed || *m.FailReason != ReasonNoPermission || m.Content != "no tópico" {
		t.Errorf("agendada = %+v, %v; quer não enviada, com o texto", m, err)
	}
	if got := c.saiuEm(id); got != "" {
		t.Errorf("saiu em %q mesmo trancado", got)
	}
}

func TestNaoSeAgendaNoCanalDoForum(t *testing.T) {
	c := novaCenaTopico(t)
	_, err := c.Create(context.Background(), c.caio, NewScheduled{ChannelID: c.forum, Content: "oi", SendAt: time.Now().Add(time.Hour)})
	if reasonOf(err) != ReasonNoPermission {
		t.Errorf("Create no fórum = %v; quer recusa (lá só há posts)", err)
	}
}

// O lembrete de uma mensagem de post diz de que canal o post é.
func TestLembreteDeTopicoSabeOCanalPai(t *testing.T) {
	c := novaCenaTopico(t)
	post, id := c.post(), uuid.NewString()
	c.exec(`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, 'oi')`, id, c.caio, post)
	leitor := message.NewFavoriteService(message.MessageRepository(c.db), message.NewServiceRoomAccess(nil, c.perms, nil, nil))
	favs, err := leitor.Preview(context.Background(), c.caio, []string{id})
	if err != nil || len(favs) != 1 || favs[0].Origin.TopicParentID != c.forum || favs[0].Origin.ChannelName != "post" {
		t.Errorf("Preview = %+v, %v; quer o post dentro do fórum", favs, err)
	}
}
