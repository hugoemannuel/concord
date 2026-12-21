package agenda

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/push"

	"github.com/google/uuid"
)

type reminderStore interface {
	ListReminders(ctx context.Context, userID string) ([]Reminder, error)
	SetReminder(ctx context.Context, id, userID, messageID string, at time.Time, max int) error
	MoveReminder(ctx context.Context, userID, id string, at time.Time, max int) error
	DeleteReminder(ctx context.Context, userID, id string) error
	FireDue(ctx context.Context, now time.Time, limit int) ([]string, error)
	ClaimReminderNotices(ctx context.Context, now time.Time, limit int) ([]Reminder, error)
	SeeReminders(ctx context.Context, userID string, ids []string, now time.Time) (bool, error)
}

// roomAges diz se o canal é 18+ (push.ViewAccess): o aviso dele não leva o conteúdo.
type roomAges interface {
	AgeRestricted(ctx context.Context, channelID string) bool
}

// ReminderDeps junta o que os lembretes usam.
type ReminderDeps struct {
	Store    reminderStore
	Messages messageReader
	Pub      publisher
	Push     Pusher
	Ages     roomAges
	Now      func() time.Time
}

type ReminderService struct{ ReminderDeps }

func NewReminderService(d ReminderDeps) *ReminderService {
	if d.Now == nil {
		d.Now = time.Now
	}
	return &ReminderService{d}
}

// List: os lembretes da pessoa, com a mensagem se ela ainda a lê.
func (s *ReminderService) List(ctx context.Context, userID string) ([]Reminder, error) {
	list, err := s.Store.ListReminders(ctx, userID)
	if err != nil {
		return nil, err
	}
	return list, s.reveal(ctx, userID, list)
}

// reveal põe a mensagem e a origem em cada lembrete, ou diz por que não dá.
func (s *ReminderService) reveal(ctx context.Context, userID string, list []Reminder) error {
	ids := make([]string, 0, len(list))
	for _, r := range list {
		if r.MessageID != nil {
			ids = append(ids, *r.MessageID)
		}
	}
	found, err := s.Messages.Preview(ctx, userID, ids)
	if err != nil {
		return err
	}
	byID := make(map[string]message.Favorite, len(found))
	for _, f := range found {
		byID[f.MessageID] = f
	}
	for i := range list {
		list[i].fill(byID[orEmpty(list[i].MessageID)])
	}
	return nil
}

// fill: o favorito zerado é a mensagem que não existe mais.
func (r *Reminder) fill(f message.Favorite) {
	switch {
	case f.Unavailable:
		r.State = StateNoAccess
	case f.Message == nil:
		r.State = StateDeleted
	default:
		r.State, r.Message, r.Origin = StateOK, f.Message, f.Origin
	}
}

// Set pede (ou muda) o lembrete de uma mensagem que a pessoa lê. A que não
// existe e a que ela não lê dão o mesmo ErrNotFound.
func (s *ReminderService) Set(ctx context.Context, userID, messageID string, at time.Time) error {
	if err := checkTime(at, s.Now(), MaxRemindAhead); err != nil {
		return err
	}
	found, err := s.Messages.Preview(ctx, userID, []string{messageID})
	if err != nil {
		return err
	}
	if len(found) == 0 || found[0].Unavailable {
		return ErrNotFound
	}
	if err := s.Store.SetReminder(ctx, uuid.NewString(), userID, messageID, at.UTC(), MaxReminders); err != nil {
		return err
	}
	s.changed(userID)
	return nil
}

// Move muda o horário de um lembrete que já existe.
func (s *ReminderService) Move(ctx context.Context, userID, id string, at time.Time) error {
	if err := checkTime(at, s.Now(), MaxRemindAhead); err != nil {
		return err
	}
	if err := s.Store.MoveReminder(ctx, userID, id, at.UTC(), MaxReminders); err != nil {
		return err
	}
	s.changed(userID)
	return nil
}

func (s *ReminderService) Delete(ctx context.Context, userID, id string) error {
	if err := s.Store.DeleteReminder(ctx, userID, id); err != nil {
		return err
	}
	s.changed(userID)
	return nil
}

// See: a pessoa viu os avisos (sem ids, todos).
func (s *ReminderService) See(ctx context.Context, userID string, ids []string) error {
	news, err := s.Store.SeeReminders(ctx, userID, append([]string{}, ids...), s.Now())
	if news {
		s.changed(userID)
	}
	return err
}

// FireDue: os que chegaram na hora aparecem no app de quem pediu (o app decide
// o que fazer em Não perturbe). Lembrete atrasado ainda vale: avisa ao voltar.
func (s *ReminderService) FireDue(ctx context.Context) {
	users, err := s.Store.FireDue(ctx, s.Now(), batchLimit)
	if err != nil {
		log.Printf("[agenda] buscar lembretes: %v", err)
	}
	for _, id := range users {
		s.changed(id)
	}
}

// PushFired manda ao celular os avisos que ainda não foram.
func (s *ReminderService) PushFired(ctx context.Context) {
	fired, err := s.Store.ClaimReminderNotices(ctx, s.Now(), batchLimit)
	if err != nil {
		log.Printf("[agenda] buscar avisos de lembrete: %v", err)
	}
	for i := range fired {
		one := fired[i : i+1]
		if err := s.reveal(ctx, one[0].userID, one); err != nil {
			// Sem conseguir ler a mensagem, o aviso sai sem o conteúdo dela.
			log.Printf("[agenda] ler a mensagem do lembrete %s: %v", one[0].ID, err)
		}
		s.Push.Push(s.notice(ctx, one[0]))
	}
}

func (s *ReminderService) changed(userID string) {
	s.Pub.SendToUser(userID, wsevent.Marshal(RemindersEvent, nil))
}

// notice é o aviso do lembrete. De canal 18+ (ADR 0111) vai sem o texto e, em
// tópico, sem o nome dele: aparece na tela bloqueada, para quem estiver por perto.
func (s *ReminderService) notice(ctx context.Context, r Reminder) Notice {
	n := reminderNotice(r)
	if channelID := n.Data["channel_id"]; channelID != "" && s.Ages.AgeRestricted(ctx, channelID) {
		n.Body = "Lembrete de uma mensagem em um canal 18+"
		if n.Data["parent_id"] != "" {
			n.Data["name"] = "Canal 18+"
		}
	}
	return n
}

// reminderNotice: o conteúdo só vai se a pessoa ainda lê a mensagem.
func reminderNotice(r Reminder) Notice {
	n := Notice{UserID: r.userID, Title: "Lembrete", Data: map[string]string{"type": "reminder", "reminder_id": r.ID}}
	switch r.State {
	case StateOK:
		n.Body = reminderBody(*r.Message)
		addTarget(n.Data, *r.Message, r.Origin)
	case StateDeleted:
		n.Body = "A mensagem que você pediu para lembrar foi apagada."
	case StateNoAccess:
		n.Body = "Você não tem mais acesso à mensagem que pediu para lembrar."
	default:
		n.Body = "Abra a Salinha para ver o seu lembrete."
	}
	return n
}

func reminderBody(m message.Message) string {
	name := "Alguém"
	if m.Author != nil {
		name = m.Author.DisplayName
	}
	if text := push.MessagePreview(m); text != "" {
		return name + ": " + text
	}
	return "Mensagem de " + name
}

// addTarget: para onde o toque leva (mesmos campos do push de mensagem).
func addTarget(data map[string]string, m message.Message, o *message.FavoriteOrigin) {
	data["message_id"] = m.ID
	if o == nil {
		return
	}
	if m.ChannelID != nil {
		data["channel_id"], data["server_id"], data["name"] = *m.ChannelID, o.ServerID, o.ChannelName
		if o.TopicParentID != "" {
			// Como no push de menção em tópico: o app abre o canal e, por cima, o tópico.
			data["parent_id"] = o.TopicParentID
		}
		return
	}
	data["conversation_id"], data["conversation_type"], data["name"] = orEmpty(m.ConversationID), o.ConversationType, conversationTitle(o)
}

func conversationTitle(o *message.FavoriteOrigin) string {
	switch {
	case o.DMUser != nil:
		return o.DMUser.DisplayName
	case o.ConversationName != "":
		return o.ConversationName
	}
	return "Grupo"
}
