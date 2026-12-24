package interaction

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/richmessage"
)

// Entrega ao bot, nesta ordem: motor sem código, endereço HTTP e gateway.

// answerWork: quanto pode levar tratar uma resposta que chegou a tempo (baixar as
// imagens dela, gravar).
const answerWork = 10 * time.Second

func (s *Service) deliver(sess *session, target botapp.InteractionTarget, ev Event) {
	switch {
	case s.engine != nil && s.engine.Handles(sess.botID, ev):
		go s.runEngine(sess, ev)
	case target.URL != "":
		go s.callEndpoint(sess, target, ev)
	// O barramento também leva ao motor; só vale se há um bot conectado.
	case !s.Gateway.Wants(sess.botID) || !s.Bus.SendTo(sess.botID, botevent.NewEvent(botevent.Interaction, ev)):
		s.finish(sess, reasonUnavailable)
	}
}

func (s *Service) runEngine(sess *session, ev Event) {
	defer recovered("rodar as regras de " + sess.botID)
	ctx, cancel := context.WithTimeout(s.ctx, AnswerTime)
	defer cancel()
	cb, err := s.engine.Interact(ctx, sess.botID, ev)
	if err == nil {
		err = s.accept(sess, cb)
	}
	if err != nil {
		log.Printf("[interaction] regras de %s: %v", sess.botID, err)
		s.finish(sess, reasonUnavailable)
	}
}

// accept trata a resposta que veio na própria entrega (nil = virá pela API).
func (s *Service) accept(sess *session, cb *Callback) error {
	if cb == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(s.ctx, answerWork)
	defer cancel()
	_, err := s.answer(ctx, sess, *cb)
	if errors.Is(err, ErrAlreadyAnswered) || errors.Is(err, ErrNotFound) {
		return nil // já respondeu pela API, ou o prazo passou: o app já sabe
	}
	return err
}

func (s *Service) callEndpoint(sess *session, target botapp.InteractionTarget, ev Event) {
	defer recovered("chamar o endereço de " + sess.botID)
	if !s.calls.acquire(sess.botID) {
		s.finish(sess, reasonUnavailable)
		return
	}
	defer s.calls.release(sess.botID)
	err := s.exchange(sess, target, ev)
	s.countResult(endpoint{sess.botID, target.URL}, err)
	if err == nil {
		return
	}
	reason := reasonUnavailable
	if err.Error() == lateReason {
		reason = reasonTimeout
	}
	s.finish(sess, reason)
}

func (s *Service) exchange(sess *session, target botapp.InteractionTarget, ev Event) error {
	ctx, cancel := context.WithTimeout(s.ctx, AnswerTime)
	defer cancel()
	body, err := json.Marshal(ev)
	if err != nil {
		return err
	}
	answer, err := post(ctx, s.HTTP, target.URL, sign(target.Key, body, time.Now()), body)
	if err != nil {
		return err
	}
	cb, err := readCallback(answer)
	if err != nil {
		return err
	}
	return s.accept(sess, cb)
}

// countResult conta as falhas que são do endereço (a recusa por falta de permissão
// no canal, por exemplo, não é) e desliga o que falha sem parar.
func (s *Service) countResult(e endpoint, err error) {
	reason := endpointFault(err)
	if reason == "" {
		if err == nil {
			s.calls.worked(e)
		}
		return
	}
	if s.ctx.Err() != nil || !s.calls.failed(e) {
		return
	}
	ctx, cancel := context.WithTimeout(s.ctx, answerWork)
	defer cancel()
	if err := s.Bots.DisableInteractions(ctx, e.botID, e.url, cut(reason, maxReason)); err != nil {
		log.Printf("[interaction] desligar o endereço de %s: %v", e.botID, err)
	}
}

// maxReason: quanto do motivo cabe na ficha.
const maxReason = 300

func cut(s string, max int) string {
	if r := []rune(s); len(r) > max {
		return string(r[:max-1]) + "…"
	}
	return s
}

// endpointFault é o motivo para o dono, ou "" se a falha não é do endereço.
func endpointFault(err error) string {
	var fault *endpointError
	var invalid *richmessage.Error
	switch {
	case errors.As(err, &fault):
		return fault.reason
	case errors.As(err, &invalid):
		return "respondeu com uma mensagem inválida: " + invalid.Error()
	case errors.Is(err, ErrInvalidType), errors.Is(err, ErrNoSource), errors.Is(err, ErrModalInModal):
		return err.Error()
	}
	return ""
}
