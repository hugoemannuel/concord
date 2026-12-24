package interaction

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"sync"
	"time"

	"gin-quickstart/backend/internal/message"

	"github.com/google/uuid"
)

type state int

const (
	pending  state = iota // esperando a primeira resposta (3 s)
	deferred              // o bot avisou que vai demorar (15 min)
	answered
	closed
)

func (st state) waiting() bool { return st == pending || st == deferred }

// session é uma interação em aberto. O que está acima de mu não muda depois de criada.
type session struct {
	id, token string
	botID     string
	user      User
	room      message.Room
	// owner: de quem é o espaço das imagens de fora: o servidor ou, na DM, o bot.
	owner string
	// command: o comando que começou ("" num botão).
	command string
	// source: a mensagem do botão (também no modal aberto por ele).
	source *messageRef
	// fromModal: nasceu de um modal enviado.
	fromModal bool

	// mu fica preso enquanto uma resposta é tratada: duas não se atropelam, e o
	// prazo espera a que chegou a tempo terminar de sair.
	mu     sync.Mutex
	state  state
	timers []*time.Timer
	// original: a mensagem de @original.
	original *messageRef
	// hidden: a resposta adiada vai ser efêmera.
	hidden bool
	modal  *Modal
	sent   int
}

// messageRef é uma mensagem do bot, no banco ou efêmera.
type messageRef struct {
	id        string
	ephemeral bool
}

func newToken() string {
	raw := make([]byte, 32)
	_, _ = rand.Read(raw) // nunca falha (crypto/rand)
	return base64.RawURLEncoding.EncodeToString(raw)
}

// start põe a interação em aberto e liga os prazos.
func (s *Service) start(sess *session) {
	sess.id, sess.token = uuid.NewString(), newToken()
	sess.mu.Lock()
	defer sess.mu.Unlock()
	for _, old := range s.sessions.put(sess.id, sess, 1) {
		go s.finish(old, reasonUnavailable) // fora daqui: pode esperar uma resposta em andamento
	}
	sess.timers = []*time.Timer{
		time.AfterFunc(AnswerTime, func() { s.deadline(sess) }),
		time.AfterFunc(Lifetime, func() { s.finish(sess, reasonTimeout) }),
	}
}

// deadline: passou o prazo da primeira resposta.
func (s *Service) deadline(sess *session) {
	sess.mu.Lock()
	missed := sess.state == pending
	sess.mu.Unlock()
	if missed {
		s.finish(sess, reasonTimeout)
	}
}

// finish encerra a interação; quem ainda esperava fica sabendo por quê.
func (s *Service) finish(sess *session, reason string) {
	sess.mu.Lock()
	defer sess.mu.Unlock()
	s.closeLocked(sess, reason)
}

// undelivered encerra a interação que a entrega não conseguiu levar. true = o bot já
// tinha respondido pela API: ela continua valendo, e a entrega não falhou.
func (s *Service) undelivered(sess *session, reason string) (answeredAnyway bool) {
	if s.ctx.Err() != nil {
		reason = reasonRestarted // foi o servidor que parou, não o bot
	}
	sess.mu.Lock()
	defer sess.mu.Unlock()
	if sess.state == deferred || sess.state == answered {
		return true
	}
	s.closeLocked(sess, reason)
	return false
}

func (s *Service) closeLocked(sess *session, reason string) {
	if sess.state.waiting() {
		s.tell(sess, "failed", appEvent{Reason: reason})
	}
	sess.state = closed
	for _, t := range sess.timers {
		t.Stop()
	}
	s.sessions.remove(sess.id)
}

// find acha a interação pelo id e pelo token que só o bot dela recebeu.
func (s *Service) find(id, token string) (*session, error) {
	sess, ok := s.sessions.get(id)
	if !ok || subtle.ConstantTimeCompare([]byte(sess.token), []byte(token)) != 1 {
		return nil, ErrNotFound
	}
	return sess, nil
}

// DropBot encerra tudo o que está em aberto com um bot (token trocado, bot
// suspenso ou apagado): os tokens das interações deixam de valer junto.
func (s *Service) DropBot(botID string) {
	for _, sess := range s.sessions.all() {
		if sess.botID == botID {
			go s.finish(sess, reasonUnavailable)
		}
	}
}

// Shutdown avisa quem ainda esperava que o servidor vai reiniciar. Chame com os
// WebSockets dos apps ainda abertos. Devolve quantos avisou.
func (s *Service) Shutdown() (told int) {
	for _, sess := range s.sessions.all() {
		// Preso: há uma resposta saindo agora; o app ignora o aviso se ela chegar antes.
		if sess.mu.TryLock() {
			waiting := sess.state.waiting()
			sess.state = closed
			sess.mu.Unlock()
			if !waiting {
				continue
			}
		}
		s.tell(sess, "failed", appEvent{Reason: reasonRestarted})
		told++
	}
	return told
}
