package level

import (
	"context"
	"sync"
	"time"

	"gin-quickstart/backend/internal/call"
	"gin-quickstart/backend/internal/platform/wsevent"
)

// De quanto em quanto tempo o serviço olha quem está em call. O XP só é dado
// por minuto completo sem mute: mutar ou sair antes de fechar o minuto perde
// os segundos acumulados.
const tickInterval = 10 * time.Second

type EventPublisher interface {
	SendToUser(userID string, event []byte)
	BroadcastToCall(callID string, event []byte)
	BroadcastToRoom(room string, event []byte)
}

// VoiceSource diz quem está participando das chamadas agora (call.Service).
type VoiceSource interface {
	ActiveVoiceUsers() []call.VoiceActivity
}

type xpStore interface {
	AddVoiceXP(ctx context.Context, adds []voiceXP) (map[string]voiceTotals, error)
}

// grant é XP pronto para ser gravado.
type grant struct {
	activity call.VoiceActivity
	minutes  int64
	// xp já inclui o buff e o resto fracionário carregado do minuto anterior.
	xp int64
}

type Service struct {
	repository *Repository
	store      xpStore
	publisher  EventPublisher
	voice      VoiceSource
	// events: evento de XP da instância (nil = sem eventos; ver WithEvents).
	events EventMultiplier
	// bonus: bônus pessoal somado ao evento (nil = ninguém tem; ver
	// WithPersonalBonus).
	bonus PersonalBonus
	// listeners: filtro "outra conta real ouvindo" (nil = qualquer ouvinte;
	// ver WithRealListeners).
	listeners *realListeners

	mu sync.Mutex
	// pending: tempo elegível de cada usuário que ainda não fechou um minuto.
	pending map[string]time.Duration
	// remainder: centésimos de XP que o buff gerou e ainda não foram pagos
	// (10 XP/min a 125% = 12,5), para a média paga bater com o multiplicador.
	remainder map[string]int64
	lastTick  time.Time
	// lastBoost: calls com buff ativo (percentual enviado por último).
	lastBoost map[string]int
	// lastStatus: último estado de ganho/pausa de XP de cada pessoa em call.
	lastStatus map[string]XPStatusEvent
}

func LevelService(repository *Repository, publisher EventPublisher, voice VoiceSource) *Service {
	return &Service{
		repository: repository,
		store:      repository,
		publisher:  publisher,
		voice:      voice,
		pending:    make(map[string]time.Duration),
		remainder:  make(map[string]int64),
		lastBoost:  make(map[string]int),
		lastStatus: make(map[string]XPStatusEvent),
	}
}

// Run conta o tempo de voz até ctx acabar.
func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(tickInterval)
	defer ticker.Stop()

	s.mu.Lock()
	s.lastTick = time.Now()
	s.mu.Unlock()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			s.tick(ctx, now)
		}
	}
}

func (s *Service) tick(ctx context.Context, now time.Time) {
	active, statuses := s.resolveVoiceTick(ctx, s.voice.ActiveVoiceUsers(), now)
	boosts := callBoosts(active)
	// O aviso do buff vai antes das gravações: ele é o batimento que mantém o
	// buff vivo no cliente e não pode atrasar junto com o banco.
	s.publishBoosts(boosts)
	if statuses != nil {
		s.publishXPStatus(statuses)
	}
	bonus := s.personalBonus(ctx, now, active)
	s.giveAll(ctx, s.accrue(active, boosts, bonus, now))
}

// accrue soma o tempo desde o último tick para quem está elegível agora e
// devolve os minutos completos. Quem não está mais elegível perde o que tinha
// acumulado. bonus soma ao evento de cada pessoa (PersonalBonus).
func (s *Service) accrue(active []call.VoiceActivity, boosts map[string]callBoost, bonus map[string]int, now time.Time) []grant {
	s.mu.Lock()
	defer s.mu.Unlock()

	elapsed := now.Sub(s.lastTick)
	s.lastTick = now
	// Servidor travado/suspenso: não dá de uma vez o tempo que ninguém viu.
	if elapsed > 2*tickInterval || elapsed < 0 {
		elapsed = tickInterval
	}

	event := s.eventPercent(now)
	stillActive := make(map[string]bool, len(active))
	var grants []grant
	for _, a := range active {
		if stillActive[a.UserID] {
			continue
		}
		stillActive[a.UserID] = true

		total := s.pending[a.UserID] + elapsed
		minutes := int64(total / time.Minute)
		s.pending[a.UserID] = total - time.Duration(minutes)*time.Minute
		if minutes > 0 {
			percent := grantPercent(boosts, a.CallID, event+bonus[a.UserID])
			// Em centésimos de XP; o resto (< 100) fica para o próximo minuto.
			centi := minutes*XPPerMinute*int64(percent) + s.remainder[a.UserID]
			s.remainder[a.UserID] = centi % 100
			grants = append(grants, grant{activity: a, minutes: minutes, xp: centi / 100})
		}
	}
	for userID := range s.pending {
		if !stillActive[userID] {
			delete(s.pending, userID)
		}
	}
	for userID := range s.remainder {
		if !stillActive[userID] {
			delete(s.remainder, userID)
		}
	}
	return grants
}

// publishBoosts avisa cada call com buff (a cada tick) e, uma única vez, as que
// perderam o buff ou sumiram. Calls que nunca tiveram buff não recebem nada.
func (s *Service) publishBoosts(boosts map[string]callBoost) {
	s.mu.Lock()
	var events []BoostEvent
	for callID, b := range boosts {
		_, wasBoosted := s.lastBoost[callID]
		switch {
		case b.percent > 100:
			s.lastBoost[callID] = b.percent
			events = append(events, BoostEvent{CallID: callID, Percent: b.percent, Eligible: b.eligible})
		case wasBoosted:
			delete(s.lastBoost, callID)
			events = append(events, BoostEvent{CallID: callID, Percent: 100, Eligible: b.eligible})
		}
	}
	for callID := range s.lastBoost {
		if _, stillThere := boosts[callID]; !stillThere {
			delete(s.lastBoost, callID)
			events = append(events, BoostEvent{CallID: callID, Percent: 100})
		}
	}
	s.mu.Unlock()

	for _, e := range events {
		s.publisher.BroadcastToCall(e.CallID, wsevent.Marshal("voice:boost", e))
	}
}

func (s *Service) FindByUserIDs(ctx context.Context, userIDs []string) (map[string]Progress, error) {
	return s.repository.FindByUserIDs(ctx, userIDs)
}
