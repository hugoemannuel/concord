package agenda

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/wsevent"

	"github.com/google/uuid"
)

const (
	// ScheduledEvent e RemindersEvent avisam os outros apps da mesma pessoa
	// (sem conteúdo): a lista mudou, recarregue.
	ScheduledEvent = "agenda:scheduled"
	RemindersEvent = "agenda:reminders"

	batchLimit = 50
	// claimTTL: reserva mais velha que isso é de um servidor que caiu no meio.
	claimTTL = 2 * time.Minute
	// sendTimeout: bem menor que claimTTL, para nunca enviar com a reserva vencida.
	sendTimeout = 30 * time.Second
	// maxRoleIDs: cargos marcados por mensagem; o resto do pedido é recusado.
	maxRoleIDs = 100
)

type scheduledStore interface {
	ListScheduled(ctx context.Context, userID string) ([]Scheduled, error)
	FindScheduled(ctx context.Context, userID, id string) (*Scheduled, error)
	InsertScheduled(ctx context.Context, m Scheduled, max int) error
	EditScheduled(ctx context.Context, userID, id, content string) (bool, error)
	RescheduleScheduled(ctx context.Context, userID, id, content string, at time.Time, max int) (bool, error)
	DeleteScheduled(ctx context.Context, userID, id string) (bool, error)
	ClaimDue(ctx context.Context, now, expired time.Time, limit int) ([]Scheduled, error)
	ClaimOne(ctx context.Context, userID, id string, now time.Time) (*Scheduled, error)
	Release(ctx context.Context, m Scheduled, dropReply bool) error
	Finish(ctx context.Context, id string) error
	Fail(ctx context.Context, id, reason string, now time.Time) error
	ClaimFailNotices(ctx context.Context, now time.Time, limit int) ([]Scheduled, error)
	SeeScheduled(ctx context.Context, userID string, now time.Time) (bool, error)
	missing(ctx context.Context, userID, id string) error
}

// sender envia pelo mesmo caminho da mensagem normal (message.RoomSender).
type sender interface {
	Check(ctx context.Context, out message.Outgoing) error
	Send(ctx context.Context, out message.Outgoing) error
}

// sentLookup diz se a mensagem já foi gravada (message.Repository).
type sentLookup interface {
	Exists(ctx context.Context, messageID string) (bool, error)
}

// roomReader: a pessoa ainda vê a sala? (message.RoomAccess)
type roomReader interface {
	CanRead(ctx context.Context, room message.Room, userID string) error
}

// ScheduledDeps junta o que as mensagens agendadas usam.
type ScheduledDeps struct {
	Store  scheduledStore
	Sender sender
	Sent   sentLookup
	Rooms  roomReader
	Pub    publisher
	Push   Pusher
	Now    func() time.Time
}

type ScheduledService struct{ ScheduledDeps }

func NewScheduledService(d ScheduledDeps) *ScheduledService {
	if d.Now == nil {
		d.Now = time.Now
	}
	return &ScheduledService{d}
}

// List: as agendadas da pessoa. O nome da sala só vai se ela ainda a vê (um
// canal que virou privado não conta o nome novo).
func (s *ScheduledService) List(ctx context.Context, userID string) ([]Scheduled, error) {
	list, err := s.Store.ListScheduled(ctx, userID)
	if err != nil {
		return nil, err
	}
	readable := map[message.Room]bool{}
	for i := range list {
		room := list[i].room()
		ok, seen := readable[room]
		if !seen {
			ok = s.Rooms.CanRead(ctx, room, userID) == nil
			readable[room] = ok
		}
		if !ok {
			list[i].Origin = nil
		}
	}
	return list, nil
}

// NewScheduled é o pedido de agendar.
type NewScheduled struct {
	ChannelID      string
	ConversationID string
	Content        string
	ReplyToID      *string
	MentionRoleIDs []string
	SendAt         time.Time
}

// scheduled confere o formato do pedido (uma sala só, ids de verdade).
func (in NewScheduled) scheduled(userID string) (Scheduled, error) {
	if (in.ChannelID == "") == (in.ConversationID == "") || len(in.MentionRoleIDs) > maxRoleIDs {
		return Scheduled{}, ErrInvalidInput
	}
	if uuid.Validate(in.ChannelID+in.ConversationID) != nil {
		return Scheduled{}, ErrInvalidInput
	}
	if in.ReplyToID != nil && uuid.Validate(*in.ReplyToID) != nil {
		return Scheduled{}, ErrInvalidInput
	}
	m := Scheduled{
		ID: uuid.NewString(), userID: userID, Content: strings.TrimSpace(in.Content), ReplyToID: in.ReplyToID,
		MentionRoleIDs: append([]string{}, in.MentionRoleIDs...), SendAt: in.SendAt.UTC(), Status: StatusPending,
	}
	if in.ChannelID != "" {
		m.ChannelID = &in.ChannelID
	} else {
		m.ConversationID = &in.ConversationID
	}
	return m, nil
}

// Create agenda a mensagem, se ela pudesse sair agora.
func (s *ScheduledService) Create(ctx context.Context, userID string, in NewScheduled) (*Scheduled, error) {
	m, err := in.scheduled(userID)
	if err != nil {
		return nil, err
	}
	if err := checkTime(m.SendAt, s.Now(), MaxScheduleAhead); err != nil {
		return nil, err
	}
	if err := s.Sender.Check(ctx, m.outgoing()); err != nil {
		return nil, refused(err)
	}
	if err := s.Store.InsertScheduled(ctx, m, MaxScheduled); err != nil {
		return nil, err
	}
	s.changed(userID)
	return &m, nil
}

// Update troca o texto e, com sendAt, o horário (a que falhou volta para a fila).
func (s *ScheduledService) Update(ctx context.Context, userID, id string, content *string, sendAt *time.Time) error {
	m, err := s.Store.FindScheduled(ctx, userID, id)
	if err != nil {
		return err
	}
	if content != nil {
		m.Content = strings.TrimSpace(*content)
	}
	if err := s.Sender.Check(ctx, m.outgoing()); err != nil && blocksUpdate(err, m, sendAt) {
		return refused(err)
	}
	ok, err := s.save(ctx, m, sendAt)
	if err != nil {
		return err
	}
	if !ok {
		return s.Store.missing(ctx, userID, id)
	}
	s.changed(userID)
	return nil
}

// blocksUpdate: texto inválido nunca passa; o acesso à sala só barra quem tira
// uma da lista das que falharam (a pendente é conferida de novo ao sair).
func blocksUpdate(err error, m *Scheduled, sendAt *time.Time) bool {
	retrying := m.Status == StatusFailed && sendAt != nil
	return retrying || reasonOf(err) == ReasonInvalid
}

func (s *ScheduledService) save(ctx context.Context, m *Scheduled, sendAt *time.Time) (bool, error) {
	if sendAt == nil {
		return s.Store.EditScheduled(ctx, m.userID, m.ID, m.Content)
	}
	if err := checkTime(*sendAt, s.Now(), MaxScheduleAhead); err != nil {
		return false, err
	}
	return s.Store.RescheduleScheduled(ctx, m.userID, m.ID, m.Content, sendAt.UTC(), MaxScheduled)
}

// Delete apaga a agendada; a que já está saindo dá ErrSending.
func (s *ScheduledService) Delete(ctx context.Context, userID, id string) error {
	ok, err := s.Store.DeleteScheduled(ctx, userID, id)
	if err != nil {
		return err
	}
	if !ok {
		return s.Store.missing(ctx, userID, id)
	}
	s.changed(userID)
	return nil
}

// SendNow envia já. Recusada, a mensagem volta a ser como era e o motivo vai
// no erro. Não para no meio se a pessoa fechar o app.
func (s *ScheduledService) SendNow(ctx context.Context, userID, id string) error {
	ctx = context.WithoutCancel(ctx)
	m, err := s.Store.ClaimOne(ctx, userID, id, s.Now())
	if errors.Is(err, ErrNotFound) {
		return s.Store.missing(ctx, userID, id)
	}
	if err != nil {
		return err
	}
	if err := s.send(ctx, *m); err != nil {
		reason := s.refusal(ctx, *m, err)
		if relErr := s.Store.Release(ctx, *m, reason == ReasonReplyGone); relErr != nil {
			log.Printf("[agenda] devolver %s: %v", id, relErr)
		}
		s.changed(userID)
		return refusedFor(reason, err)
	}
	err = s.Store.Finish(ctx, id)
	s.changed(userID)
	return err
}

// send envia uma vez só: a que já foi gravada (o servidor caiu antes de apagar
// a linha) não sai de novo.
func (s *ScheduledService) send(ctx context.Context, m Scheduled) error {
	sendCtx, cancel := context.WithTimeout(ctx, sendTimeout)
	defer cancel()
	err := s.Sender.Send(sendCtx, m.outgoing())
	if err == nil {
		return nil
	}
	sent, lookErr := s.Sent.Exists(ctx, m.ID)
	if lookErr != nil {
		return fmt.Errorf("conferir se a mensagem saiu: %w", lookErr)
	}
	if sent {
		return nil
	}
	return err
}

// refusal: o motivo, se a recusa é mesmo definitiva; "" = tentar de novo. As
// conferências de acesso respondem "sem permissão" também quando a leitura
// falha (timeout), então uma segunda conferência precisa dar o mesmo motivo.
func (s *ScheduledService) refusal(ctx context.Context, m Scheduled, err error) string {
	reason := reasonOf(err)
	if reason == "" || reason == ReasonSlowmode {
		return reason
	}
	if reasonOf(s.Sender.Check(ctx, m.outgoing())) != reason {
		return ""
	}
	return reason
}

// DeliverDue envia as que chegaram na hora.
func (s *ScheduledService) DeliverDue(ctx context.Context) {
	now := s.Now()
	due, err := s.Store.ClaimDue(ctx, now, now.Add(-claimTTL), batchLimit)
	if err != nil {
		log.Printf("[agenda] buscar mensagens agendadas: %v", err)
		return
	}
	for _, m := range due {
		if err := s.deliver(ctx, m, now); err != nil {
			// Fica reservada: a reserva vence e outra rodada tenta de novo.
			log.Printf("[agenda] enviar %s: %v", m.ID, err)
			continue
		}
		s.changed(m.userID)
	}
}

// deliver: o erro devolvido é passageiro; a recusa definitiva vira falha.
func (s *ScheduledService) deliver(ctx context.Context, m Scheduled, now time.Time) error {
	sent, err := s.Sent.Exists(ctx, m.ID)
	if err != nil {
		return err
	}
	if sent {
		return s.Store.Finish(ctx, m.ID)
	}
	if now.Sub(m.SendAt) > MaxLateness {
		return s.Store.Fail(ctx, m.ID, ReasonLate, now)
	}
	err = s.send(ctx, m)
	if err == nil {
		return s.Store.Finish(ctx, m.ID)
	}
	if reason := s.refusal(ctx, m, err); reason != "" {
		return s.Store.Fail(ctx, m.ID, reason, now)
	}
	return err
}

// PushFailures avisa no celular as que não saíram, sem o texto delas.
func (s *ScheduledService) PushFailures(ctx context.Context) {
	failed, err := s.Store.ClaimFailNotices(ctx, s.Now(), batchLimit)
	if err != nil {
		log.Printf("[agenda] buscar avisos de falha: %v", err)
	}
	for _, m := range failed {
		s.Push.Push(Notice{
			UserID: m.userID, Title: "Sua mensagem agendada não foi enviada", Body: failText(orEmpty(m.FailReason)),
			Data: map[string]string{"type": "scheduled_failed", "scheduled_id": m.ID},
		})
	}
}

// See: a pessoa viu as que não saíram.
func (s *ScheduledService) See(ctx context.Context, userID string) error {
	news, err := s.Store.SeeScheduled(ctx, userID, s.Now())
	if news {
		s.changed(userID)
	}
	return err
}

func (s *ScheduledService) changed(userID string) {
	s.Pub.SendToUser(userID, wsevent.Marshal(ScheduledEvent, nil))
}
