package websocket

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/typingstyle"
)

// TypingStyles devolve o "digitando" personalizado da pessoa
// (typingstyle.Live), da memória: não pode custar uma consulta por evento.
type TypingStyles interface {
	Look(ctx context.Context, userID string) (typingstyle.Look, error)
}

// typingStylePayload vai no evento só quando a pessoa personalizou; app antigo
// ignora o campo. Phrase vazia = a frase padrão.
type typingStylePayload struct {
	Animation string `json:"animation"`
	Phrase    string `json:"phrase,omitempty"`
}

// WithStyles liga o "digitando" personalizado.
func (t *Typing) WithStyles(styles TypingStyles) *Typing {
	t.styles = styles
	return t
}

// look: o estilo de quem digita. Na falha o aviso sai comum, sem atrasar.
func (t *Typing) look(ctx context.Context, userID string) typingstyle.Look {
	if t.styles == nil {
		return typingstyle.Look{}
	}
	look, err := t.styles.Look(ctx, userID)
	if err != nil {
		log.Printf("[digitando] estilo de %s: %v", userID, err)
		return typingstyle.Look{}
	}
	return look
}

// broadcastTyping manda o "typing": com o estilo salvo na conta para quem pode
// vê-lo e o comum para quem bloqueou a pessoa.
func (t *Typing) broadcastTyping(rooms []string, userID string, payload map[string]any, look typingstyle.Look) {
	plain := wsevent.Marshal("typing", payload)
	if !look.Custom() {
		t.hub.BroadcastToRoomsExcept(rooms, userID, plain)
		return
	}
	payload["style"] = typingStylePayload{Animation: look.Animation, Phrase: look.Phrase}
	styled := wsevent.Marshal("typing", payload)
	t.hub.BroadcastToRoomsPick(rooms, userID, func(viewerID string) []byte {
		if look.HiddenFrom(viewerID) {
			return plain
		}
		return styled
	})
}
