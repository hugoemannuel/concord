package message

import (
	"context"
	"errors"
	"io"
	"log"
	"os"

	"gin-quickstart/backend/internal/platform/media"
)

// AttachmentIntake guarda o arquivo de quem envia fora da rota de upload (o
// webhook, num multipart só). O anexo nasce pendente e vira da mensagem pelo id em
// RichPost.AttachmentIDs; se ela não sair, Discard apaga.
type AttachmentIntake struct {
	repo  intakeStore
	files *media.Store
}

type intakeStore interface {
	CreatePendingAttachment(ctx context.Context, a *storedAttachment) error
	DeletePending(ctx context.Context, uploaderID string, ids []string) ([]string, error)
}

func NewAttachmentIntake(repo *Repository, files *media.Store) *AttachmentIntake {
	return &AttachmentIntake{repo: repo, files: files}
}

// ErrEmptyFile: o arquivo veio sem conteúdo.
var ErrEmptyFile = errors.New("empty file")

// maxIntakeFile: o arquivo do webhook continua em 25 MB (o endereço dele não pede login).
const maxIntakeFile = media.LargeFileBytes

// Save grava o arquivo (até maxIntakeFile) como anexo pendente do autor na
// sala. Quem chama já conferiu o espaço em disco e se o autor escreve ali.
func (in *AttachmentIntake) Save(ctx context.Context, room Room, authorID, filename, declared string, r io.Reader) (Attachment, error) {
	a := newStoredAttachment(authorID, room)
	size, head, err := in.files.Save(a.ID, r, maxIntakeFile)
	if err != nil {
		return Attachment{}, err
	}
	a.Kind, a.ContentType = classify(head, declared, size)
	a.Filename, a.SizeBytes = sanitizeFilename(filename), size
	if err = ErrEmptyFile; size > 0 {
		err = in.repo.CreatePendingAttachment(ctx, a)
	}
	if err != nil {
		in.remove(a.ID)
		return Attachment{}, err
	}
	return a.Attachment, nil
}

// Open abre o arquivo de um anexo.
func (in *AttachmentIntake) Open(id string) (*os.File, error) { return in.files.Open(id) }

// Discard apaga os anexos do autor que não viraram mensagem.
func (in *AttachmentIntake) Discard(ctx context.Context, authorID string, ids []string) {
	if len(ids) == 0 {
		return
	}
	// O pedido pode ter sido cancelado: o que já foi para o disco sai mesmo assim.
	removed, err := in.repo.DeletePending(context.WithoutCancel(ctx), authorID, ids)
	if err != nil {
		log.Printf("[message] descartar anexos: %v", err)
	}
	for _, id := range removed {
		in.remove(id)
	}
}

func (in *AttachmentIntake) remove(id string) {
	if err := in.files.Remove(id); err != nil {
		log.Printf("[message] apagar anexo %s: %v", id, err)
	}
}
