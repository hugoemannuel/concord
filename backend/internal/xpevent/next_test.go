package xpevent

import (
	"context"
	"testing"
	"time"
)

// O próximo sorteado sai no Active antes de começar, junto com o ativo nil.
func TestActiveMostraOProximoSorteado(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, _, _ := newTestService(&now)
	if err := s.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	view := s.Active()
	if view.Active != nil {
		t.Errorf("active = %+v, quero nil", view.Active)
	}
	if n := view.Next; n == nil || n.Kind != KindHappyHour || !n.StartsAt.Equal(time.Date(2026, 10, 8, 19, 0, 0, 0, loc)) {
		t.Errorf("next = %+v", n)
	}
}

// Feriado antes do próximo sorteado: o próximo é o feriado (3x, com o nome).
func TestProximoEOFeriadoQuandoVemAntes(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 12, 20, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	if _, err := st.Insert(context.Background(), newEvent(KindMaratona, time.Date(2027, 1, 10, 0, 0, 0, 0, loc), time.Date(2027, 1, 11, 0, 0, 0, 0, loc))); err != nil {
		t.Fatal(err)
	}
	if err := s.Refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	n := s.Active().Next
	if n == nil || n.Kind != KindFeriado || n.Holiday != "Natal" || n.Percent != 300 ||
		!n.StartsAt.Equal(time.Date(2026, 12, 25, 0, 0, 0, 0, loc)) || !n.EndsAt.Equal(time.Date(2026, 12, 26, 0, 0, 0, 0, loc)) {
		t.Errorf("next = %+v", n)
	}
}

// No dia do feriado o próximo não é ele mesmo; no 1º dia de Carnaval, é o 2º.
func TestProximoFeriadoPulaOAtivo(t *testing.T) {
	loc := saoPaulo()
	e, ok := nextHoliday(time.Date(2027, 2, 8, 15, 0, 0, 0, loc), loc)
	if !ok || e.Holiday != "Carnaval" || !e.StartsAt.Equal(time.Date(2027, 2, 9, 0, 0, 0, 0, loc)) {
		t.Errorf("próximo feriado = %+v, %v", e, ok)
	}
}

// Durante um evento sorteado o próximo já está sorteado; o próximo mostrado é
// o que vem antes (aqui, Aparecida em 12/10).
func TestDuranteOEventoJaHaProximo(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	ctx := context.Background()
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	now = time.Date(2026, 10, 8, 19, 0, 30, 0, loc)
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	view := s.Active()
	if view.Active == nil || view.Active.Kind != KindHappyHour {
		t.Fatalf("active = %+v", view.Active)
	}
	if len(st.events) != 2 || st.events[1].StartsAt.Before(st.events[0].EndsAt.Add(minGap)) {
		t.Errorf("sorteados = %+v", st.events)
	}
	if view.Next == nil || view.Next.Holiday != "Nossa Senhora Aparecida" {
		t.Errorf("next = %+v", view.Next)
	}
}

// Mudou só o próximo: avisa todo mundo, com o ativo inalterado.
func TestAvisaQuandoSoOProximoMuda(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, pub := newTestService(&now)
	ctx := context.Background()
	s.tick(ctx)
	if _, err := st.Insert(ctx, newEvent(KindMadrugada, time.Date(2026, 10, 8, 12, 0, 0, 0, loc), time.Date(2026, 10, 8, 13, 0, 0, 0, loc))); err != nil {
		t.Fatal(err)
	}
	s.tick(ctx)
	if len(pub.sent) != 1 || pub.sent[0].Active != nil || pub.sent[0].Next == nil || pub.sent[0].Next.Kind != KindMadrugada {
		t.Fatalf("avisos = %+v", pub.sent)
	}
}

// Evento manual agendado no futuro aparece como próximo quando vem antes do sorteado e do feriado.
func TestNextIncluiManualFuturo(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	ctx := context.Background()
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	manual := newEvent(KindSurpresa, time.Date(2026, 10, 8, 14, 0, 0, 0, loc), time.Date(2026, 10, 8, 15, 0, 0, 0, loc))
	manual.Manual = true
	if _, err := st.Insert(ctx, manual); err != nil {
		t.Fatal(err)
	}
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	n := s.Active().Next
	if n == nil || n.Kind != KindSurpresa || !n.StartsAt.Equal(manual.StartsAt) {
		t.Fatalf("next = %+v, quero manual surpresa às 14h", n)
	}
}
