package agenda

import (
	"context"
	"errors"
	"slices"
	"time"

	"gin-quickstart/backend/internal/message"
)

var agora = time.Date(2026, 12, 21, 15, 0, 0, 0, time.UTC)

const (
	canal1 = "11111111-1111-4111-8111-111111111111"
	msg1   = "22222222-2222-4222-8222-222222222222"
)

// memScheduled guarda as agendadas em memória, com as regras do repositório.
type memScheduled struct {
	rows   map[string]*Scheduled
	pushed map[string]bool
	err    error
}

func newMem(rows ...Scheduled) *memScheduled {
	m := &memScheduled{rows: map[string]*Scheduled{}, pushed: map[string]bool{}}
	for _, r := range rows {
		m.rows[r.ID] = &r
	}
	return m
}

func (s *memScheduled) pending(except string) int {
	n := 0
	for id, r := range s.rows {
		if r.Status != StatusFailed && id != except {
			n++
		}
	}
	return n
}

func (s *memScheduled) ListScheduled(_ context.Context, userID string) ([]Scheduled, error) {
	out := []Scheduled{}
	for _, r := range s.rows {
		if r.userID == userID {
			cp := *r
			cp.Origin = &message.FavoriteOrigin{ChannelName: "geral"}
			out = append(out, cp)
		}
	}
	return out, s.err
}

func (s *memScheduled) FindScheduled(_ context.Context, userID, id string) (*Scheduled, error) {
	if r, ok := s.rows[id]; ok && r.userID == userID {
		cp := *r
		return &cp, nil
	}
	return nil, ErrNotFound
}

func (s *memScheduled) InsertScheduled(_ context.Context, m Scheduled, max int) error {
	if s.pending("") >= max {
		return ErrFull
	}
	s.rows[m.ID] = &m
	return nil
}

func (s *memScheduled) editable(userID, id string) *Scheduled {
	if r, ok := s.rows[id]; ok && r.userID == userID && r.Status != StatusSending {
		return r
	}
	return nil
}

func (s *memScheduled) EditScheduled(_ context.Context, userID, id, content string) (bool, error) {
	r := s.editable(userID, id)
	if r != nil {
		r.Content = content
	}
	return r != nil, nil
}

func (s *memScheduled) RescheduleScheduled(_ context.Context, userID, id, content string, at time.Time, max int) (bool, error) {
	r := s.editable(userID, id)
	if r == nil || s.pending(id) >= max {
		return false, nil
	}
	r.Content, r.SendAt, r.Status, r.FailReason = content, at, StatusPending, nil
	return true, nil
}

func (s *memScheduled) DeleteScheduled(_ context.Context, userID, id string) (bool, error) {
	r := s.editable(userID, id)
	if r != nil {
		delete(s.rows, id)
	}
	return r != nil, nil
}

func (s *memScheduled) ClaimDue(_ context.Context, now, _ time.Time, _ int) ([]Scheduled, error) {
	var out []Scheduled
	for _, r := range s.rows {
		if r.Status == StatusPending && !r.SendAt.After(now) {
			r.Status = StatusSending
			out = append(out, *r)
		}
	}
	return out, s.err
}

func (s *memScheduled) ClaimOne(_ context.Context, userID, id string, now time.Time) (*Scheduled, error) {
	r := s.editable(userID, id)
	if r == nil {
		return nil, ErrNotFound
	}
	before := *r
	r.Status, r.SendAt = StatusSending, now
	return &before, nil
}

func (s *memScheduled) Release(_ context.Context, m Scheduled, dropReply bool) error {
	if dropReply {
		m.ReplyToID = nil
	}
	s.rows[m.ID] = &m
	return nil
}

func (s *memScheduled) Finish(_ context.Context, id string) error {
	delete(s.rows, id)
	return nil
}

func (s *memScheduled) Fail(_ context.Context, id, reason string, _ time.Time) error {
	s.rows[id].Status, s.rows[id].FailReason = StatusFailed, &reason
	return nil
}

func (s *memScheduled) ClaimFailNotices(context.Context, time.Time, int) ([]Scheduled, error) {
	var out []Scheduled
	for id, r := range s.rows {
		if r.Status == StatusFailed && !s.pushed[id] {
			s.pushed[id] = true
			out = append(out, *r)
		}
	}
	return out, s.err
}

func (s *memScheduled) SeeScheduled(_ context.Context, _ string, now time.Time) (bool, error) {
	news := false
	for _, r := range s.rows {
		if r.Status == StatusFailed && r.SeenAt == nil {
			r.SeenAt, news = &now, true
		}
	}
	return news, nil
}

func (s *memScheduled) missing(ctx context.Context, userID, id string) error {
	m, err := s.FindScheduled(ctx, userID, id)
	if err == nil && m.Status == StatusSending {
		return ErrSending
	}
	if err == nil {
		return ErrFull
	}
	return err
}

// memReminders: os lembretes em memória.
type memReminders struct {
	rows []Reminder
	set  []string
	err  error
	news bool
}

func (s *memReminders) ListReminders(context.Context, string) ([]Reminder, error) {
	return slices.Clone(s.rows), s.err
}
func (s *memReminders) SetReminder(_ context.Context, _, _, messageID string, _ time.Time, _ int) error {
	s.set = append(s.set, messageID)
	return s.err
}
func (s *memReminders) MoveReminder(context.Context, string, string, time.Time, int) error {
	return s.err
}
func (s *memReminders) DeleteReminder(context.Context, string, string) error { return s.err }
func (s *memReminders) FireDue(context.Context, time.Time, int) ([]string, error) {
	return []string{"ana"}, s.err
}
func (s *memReminders) ClaimReminderNotices(context.Context, time.Time, int) ([]Reminder, error) {
	return slices.Clone(s.rows), s.err
}
func (s *memReminders) SeeReminders(context.Context, string, []string, time.Time) (bool, error) {
	return s.news, s.err
}

// fakeSender anota o que saiu; o que já saiu fica em gravadas (Exists).
type fakeSender struct {
	err      error
	checkErr error
	// gravaECai: a mensagem é gravada, mas o envio devolve erro.
	gravaECai bool
	gravadas  map[string]int
	existsErr error
	// passageiro: a recusa de Send (err) não se repete em Check.
	passageiro bool
}

func newSender() *fakeSender { return &fakeSender{gravadas: map[string]int{}} }

func (f *fakeSender) Check(context.Context, message.Outgoing) error {
	if f.checkErr != nil {
		return f.checkErr
	}
	if f.passageiro {
		return nil
	}
	return f.err
}
func (f *fakeSender) Send(_ context.Context, out message.Outgoing) error {
	if f.gravaECai {
		f.gravadas[out.ID]++
		return errors.New("conexão caiu")
	}
	if f.err != nil {
		return f.err
	}
	f.gravadas[out.ID]++
	return nil
}
func (f *fakeSender) Exists(_ context.Context, id string) (bool, error) {
	return f.gravadas[id] > 0, f.existsErr
}

type fakeRooms struct{ err error }

func (f fakeRooms) CanRead(context.Context, message.Room, string) error { return f.err }

type fakePub struct{ events []string }

func (f *fakePub) SendToUser(userID string, event []byte) {
	f.events = append(f.events, userID+" "+string(event))
}

type fakePush struct{ sent []Notice }

func (f *fakePush) Push(n Notice) { f.sent = append(f.sent, n) }

// adultRooms: os canais 18+.
type adultRooms map[string]bool

func (r adultRooms) AgeRestricted(_ context.Context, channelID string) bool { return r[channelID] }

type fakeMessages struct {
	found []message.Favorite
	err   error
}

func (f fakeMessages) Preview(_ context.Context, _ string, ids []string) ([]message.Favorite, error) {
	var out []message.Favorite
	for _, m := range f.found {
		if slices.Contains(ids, m.MessageID) {
			out = append(out, m)
		}
	}
	return out, f.err
}

func ptr[T any](v T) *T { return &v }
