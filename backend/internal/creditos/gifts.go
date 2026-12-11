package creditos

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// Aviso de presente para quem ganhou: a janela "Você ganhou um presente!"
// aparece na hora (creditos:presente) ou, para quem estava fora, na próxima
// vez que o app abre (UnseenGifts). Cada presente é anunciado até a pessoa
// fechar a janela (MarkGiftsSeen), em qualquer aparelho. Presente é a
// transferência recebida e o presente comprado; estorno e disputa depois
// não viram aviso.

// giftsPage: quantos presentes não vistos a lista devolve (os mais novos).
const giftsPage = 50

// UnseenGifts: os presentes recebidos que a pessoa ainda não viu, do mais
// novo para o mais velho. Fora da prévia do time, nenhum.
func (s *Service) UnseenGifts(ctx context.Context, userID string) ([]Entry, error) {
	if !s.Visible(userID) {
		return []Entry{}, nil
	}
	list, err := s.store.UnseenGifts(ctx, userID, giftsPage)
	return nonNil(list), err
}

// MarkGiftsSeen: a pessoa fechou a janela com esses presentes. Só marca os
// dela; repetir não muda nada.
func (s *Service) MarkGiftsSeen(ctx context.Context, userID string, ids []int64) error {
	if len(ids) == 0 {
		return nil
	}
	return s.store.MarkGiftsSeen(ctx, userID, ids)
}

// announceGifts: o crédito de presente comprado que acabou de entrar vira
// aviso para quem ganhou (com quem deu, lido do banco). Falha ao ler só vai
// para o log: o dinheiro já entrou e a lista dos não vistos ainda o mostra.
func (s *Service) announceGifts(ctx context.Context, res Committed) {
	if res.CreditedTo == "" || !s.Visible(res.CreditedTo) {
		return
	}
	for _, e := range res.Inserted {
		if e.Kind != KindGift || e.AmountCents <= 0 {
			continue
		}
		full, err := s.store.EntryByID(ctx, res.CreditedTo, e.ID)
		if err != nil {
			log.Printf("[creditos] aviso do presente %d: %v", e.ID, err)
			continue
		}
		s.sendGift(res.CreditedTo, full)
	}
}

// sendGift: o presente para todos os aparelhos de quem ganhou (lançamento
// vazio, como o da transferência repetida, não avisa).
func (s *Service) sendGift(userID string, e Entry) {
	if e.ID == 0 {
		return
	}
	s.pub.SendToUser(userID, wsevent.Marshal(EventGift, e))
}
