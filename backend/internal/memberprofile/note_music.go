package memberprofile

import (
	"context"
	"net/http"

	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// A música da nota só neste servidor (ADR 0165). A nota vale inteira: a música
// daqui só existe junto de uma nota daqui (o texto pode ser vazio), e voltar à
// nota global leva as duas. O arquivo que sai passa pela caixa de saída (um
// gatilho do banco guarda a URL), como todo outro caminho deste perfil.

// MusicReceiver é o upload do trecho (user.NoteMusicHandler).
type MusicReceiver interface {
	Receive(c *gin.Context, apply user.NoteMusicApply)
}

// SetNoteMusic põe (ou tira, com nil) a música da nota deste servidor.
func (s *Service) SetNoteMusic(ctx context.Context, serverID, userID string, music *user.NoteMusic) (View, error) {
	if _, err := s.memberSnapshot(ctx, serverID, userID); err != nil {
		return View{}, err
	}
	err := s.store.Mutate(ctx, serverID, userID, func(o *Overrides) error {
		o.NoteMusic = music
		if music != nil && o.StatusText == nil {
			empty := ""
			o.StatusText = &empty
		}
		return nil
	})
	view, err := s.changed(ctx, serverID, userID, err)
	if err == nil {
		s.SweepMedia(ctx)
	}
	return view, err
}

// dropInheritedMusic: sem nota própria no servidor, a música é a global.
func (o *Overrides) dropInheritedMusic() {
	if o.StatusText == nil {
		o.NoteMusic = nil
	}
}

// uploadNoteMusic: POST /servers/:id/my-profile/note-music. Membro confere antes
// de o arquivo ir para o disco.
func (h *Handler) uploadNoteMusic(c *gin.Context) {
	serverID, userID, ok := target(c)
	if !ok {
		return
	}
	if err := h.service.RequireMember(c.Request.Context(), serverID, userID); err != nil {
		respondError(c, err)
		return
	}
	h.music.Receive(c, func(ctx context.Context, userID string, music user.NoteMusic) bool {
		return h.saveNoteMusic(ctx, c, serverID, userID, &music)
	})
}

// deleteNoteMusic: DELETE /servers/:id/my-profile/note-music. O texto fica.
func (h *Handler) deleteNoteMusic(c *gin.Context) {
	if serverID, userID, ok := target(c); ok {
		h.saveNoteMusic(c.Request.Context(), c, serverID, userID, nil)
	}
}

func (h *Handler) saveNoteMusic(ctx context.Context, c *gin.Context, serverID, userID string, music *user.NoteMusic) bool {
	view, err := h.service.SetNoteMusic(ctx, serverID, userID, music)
	if err != nil {
		respondError(c, err)
		return false
	}
	c.JSON(http.StatusOK, view)
	return true
}
