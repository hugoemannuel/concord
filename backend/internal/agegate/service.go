package agegate

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// refreshTimeout limita a reaplicação, que não segue o contexto do pedido.
const refreshTimeout = 10 * time.Second

type store interface {
	Load(ctx context.Context, userID string) (Record, error)
	Confirm(ctx context.Context, userID string) error
	Undo(ctx context.Context, userID string) error
	RestrictedServers(ctx context.Context, userID string) ([]string, error)
}

// Permissions esquece o snapshot de um servidor (permission.Service): é nele
// que fica quem entra nos canais 18+.
type Permissions interface {
	InvalidateServer(serverID string)
}

// Rooms é o que o serviço usa do hub: tirar das salas dos canais quem perdeu o
// acesso e avisar os outros aparelhos da pessoa.
type Rooms interface {
	RevalidateServer(serverID string)
	SendToUser(userID string, event []byte)
}

// Voice tira a pessoa da chamada de um canal em que ela não pode mais estar.
type Voice interface {
	LeaveIfBarred(ctx context.Context, userID string)
}

type Service struct {
	store store
	perms Permissions
	rooms Rooms
	voice Voice
	now   func() time.Time
}

func NewService(st store, perms Permissions, rooms Rooms, voice Voice) *Service {
	return &Service{store: st, perms: perms, rooms: rooms, voice: voice, now: time.Now}
}

// State: a situação da própria pessoa.
func (s *Service) State(ctx context.Context, userID string) (State, error) {
	rec, err := s.store.Load(ctx, userID)
	if err != nil {
		return State{}, err
	}
	return rec.State(s.now()), nil
}

// Confirm guarda a declaração de que a pessoa tem 18 anos ou mais. A data de
// nascimento cadastrada vale mais: com menos de 18, não confirma.
func (s *Service) Confirm(ctx context.Context, userID string) (State, error) {
	state, err := s.State(ctx, userID)
	if err != nil {
		return State{}, err
	}
	switch state.Status {
	case StatusUnderage:
		return state, ErrUnderage
	case StatusWaiting:
		return state, ErrWaiting
	}
	if err := s.store.Confirm(ctx, userID); err != nil {
		return State{}, err
	}
	return s.Refresh(ctx, userID)
}

// Undo desfaz a confirmação: os canais 18+ voltam a pedir o aviso, e quem está
// num deles sai agora.
func (s *Service) Undo(ctx context.Context, userID string) (State, error) {
	if err := s.store.Undo(ctx, userID); err != nil {
		return State{}, err
	}
	return s.Refresh(ctx, userID)
}

// Refresh reaplica a regra depois de uma mudança já gravada (confirmou, desfez
// ou trocou a data de nascimento): permissões, salas abertas, voz e os outros
// aparelhos da pessoa.
func (s *Service) Refresh(ctx context.Context, userID string) (State, error) {
	// A mudança já está gravada: o app desconectar no meio não pode deixar o
	// cache de permissões (que não tem prazo) com o acesso antigo.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), refreshTimeout)
	defer cancel()
	servers, err := s.store.RestrictedServers(ctx, userID)
	if err != nil {
		return State{}, err
	}
	for _, id := range servers {
		s.perms.InvalidateServer(id)
		s.rooms.RevalidateServer(id)
	}
	if len(servers) > 0 {
		s.voice.LeaveIfBarred(ctx, userID)
	}
	state, err := s.State(ctx, userID)
	if err != nil {
		return State{}, err
	}
	s.rooms.SendToUser(userID, wsevent.Marshal("age_gate:update", state))
	return state, nil
}

// BirthdayChanged: gancho de user.Service, depois de gravar a data. A data já
// está salva; se a releitura falhar, tenta mais uma vez antes de desistir.
func (s *Service) BirthdayChanged(ctx context.Context, userID string) {
	if _, err := s.Refresh(ctx, userID); err != nil {
		if _, err = s.Refresh(ctx, userID); err != nil {
			log.Printf("[agegate] reaplicar a regra de %s depois da data nova: %v", userID, err)
		}
	}
}
