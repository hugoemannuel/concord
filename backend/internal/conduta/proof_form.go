package conduta

import (
	"errors"
	"fmt"
	"io"
	"mime/multipart"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/google/uuid"
)

// maxData: o JSON do pedido no campo "data" do multipart.
const maxData int64 = 16 << 10

// ErrNotImage: a prova enviada não é PNG, JPEG, GIF nem WebP.
var ErrNotImage = errors.New("a prova precisa ser uma imagem PNG, JPG, GIF ou WebP")

// proofSaver grava e apaga as imagens (media.Store).
type proofSaver interface {
	Save(id string, r io.Reader, limit int64) (int64, []byte, error)
	Remove(id string) error
}

// reportForm é o que o multipart trouxe: o JSON em "data" e as provas já no disco.
type reportForm struct {
	Data     string
	ProofIDs []string
}

// readReportForm lê as partes: "data" (o JSON) e até MaxProofs partes "proof",
// cada uma imagem de até MaxProofBytes. Em qualquer erro, apaga o que já gravou.
func readReportForm(r *multipart.Reader, files proofSaver) (reportForm, error) {
	var form reportForm
	for {
		part, err := r.NextPart()
		if errors.Is(err, io.EOF) {
			return form, nil
		}
		if err == nil {
			err = readReportPart(part, files, &form)
			part.Close()
		} else {
			err = fmt.Errorf("%w: %w", media.ErrBadForm, err)
		}
		if err != nil {
			discardProofs(files, form.ProofIDs)
			return reportForm{}, err
		}
	}
}

func readReportPart(part *multipart.Part, files proofSaver, form *reportForm) error {
	switch part.FormName() {
	case "data":
		raw, err := io.ReadAll(io.LimitReader(part, maxData))
		form.Data = string(raw)
		return badForm(err)
	case "proof":
		return saveProof(part, files, form)
	default:
		_, err := io.Copy(io.Discard, part)
		return badForm(err)
	}
}

// saveProof grava uma prova e confere pelos bytes que é imagem.
func saveProof(part io.Reader, files proofSaver, form *reportForm) error {
	if len(form.ProofIDs) == MaxProofs {
		return ErrTooManyProofs
	}
	id := uuid.NewString()
	_, head, err := files.Save(id, part, MaxProofBytes)
	if errors.Is(err, io.ErrUnexpectedEOF) {
		return badForm(err)
	}
	if err != nil {
		return err
	}
	if kind, _, ok := media.Sniff(head, ""); !ok || kind != media.KindImage {
		discardProofs(files, []string{id})
		return ErrNotImage
	}
	form.ProofIDs = append(form.ProofIDs, id)
	return nil
}

func discardProofs(files proofSaver, ids []string) {
	for _, id := range ids {
		_ = files.Remove(id)
	}
}

func badForm(err error) error {
	if err == nil {
		return nil
	}
	return fmt.Errorf("%w: %w", media.ErrBadForm, err)
}
