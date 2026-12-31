package webhook

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"strings"
	"syscall"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/richmessage"
)

const (
	// maxUpload: o multipart inteiro (cada arquivo vai até 25 MB, message.AttachmentIntake).
	maxUpload = 30 << 20
	// maxJSON: o corpo JSON ou, num formulário, todo o texto somado.
	maxJSON = 1 << 20
)

// Files guarda os arquivos do envio (message.AttachmentIntake).
type Files interface {
	Save(ctx context.Context, room message.Room, authorID, filename, declared string, r io.Reader) (message.Attachment, error)
	Open(id string) (*os.File, error)
	Discard(ctx context.Context, authorID string, ids []string)
}

// Images guarda a imagem de um "attachment://nome" (externalimage.Store).
type Images interface {
	Adopt(ctx context.Context, owner string, r io.Reader) string
}

// Intake lê o corpo de um envio: JSON ou multipart com arquivos.
type Intake struct {
	Files  Files
	Images Images
	Space  media.Room
}

// readMultipart lê payload_json (ou os campos soltos, como o Discord aceita) e
// guarda os arquivos. Com erro, nada fica no disco.
func (in Intake) readMultipart(w http.ResponseWriter, r *http.Request, room message.Room, hook *Webhook) (Payload, error) {
	reader, err := media.OpenUpload(w, r, in.Space, media.UploadSpec{Limit: maxUpload, Room: maxUpload, Cap: true})
	if err != nil {
		return Payload{}, err
	}
	f := form{intake: in, room: room, authorID: hook.ID, fields: map[string]json.RawMessage{}, text: maxJSON}
	p, err := f.read(r.Context(), reader)
	if err != nil {
		in.Files.Discard(r.Context(), hook.ID, Payload{Files: f.files}.fileIDs())
		return Payload{}, err
	}
	return in.adoptImages(r.Context(), hook, p), nil
}

// form acumula as partes de um multipart.
type form struct {
	intake   Intake
	room     message.Room
	authorID string
	fields   map[string]json.RawMessage
	payload  []byte
	files    []message.Attachment
	// text: quanto texto ainda cabe. Sem o teto, dezenas de campos de 1 MB iam todos
	// para a memória.
	text int64
}

// textFields: os campos soltos que o Discord aceita no lugar do payload_json.
var textFields = map[string]bool{"payload_json": true, "content": true, "username": true, "avatar_url": true}

func (f *form) read(ctx context.Context, reader *multipart.Reader) (Payload, error) {
	for {
		part, err := reader.NextPart()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return Payload{}, badForm(err)
		}
		err = f.add(ctx, part)
		part.Close()
		if err != nil {
			return Payload{}, err
		}
	}
	raw := f.payload
	if raw == nil {
		raw, _ = json.Marshal(f.fields)
	}
	p, err := parsePayload(raw)
	p.Files = f.files
	return p, err
}

func (f *form) add(ctx context.Context, part *multipart.Part) error {
	if part.FileName() != "" && part.FormName() != "payload_json" {
		return f.addFile(ctx, part)
	}
	if !textFields[part.FormName()] {
		_, err := io.Copy(io.Discard, part)
		return badFormOrNil(err)
	}
	value, err := io.ReadAll(io.LimitReader(part, f.text+1))
	if err != nil {
		return badForm(err)
	}
	if f.text -= int64(len(value)); f.text < 0 {
		return media.ErrTooLarge
	}
	if part.FormName() == "payload_json" {
		f.payload = value
		return nil
	}
	f.fields[part.FormName()], _ = json.Marshal(string(value))
	return nil
}

func (f *form) addFile(ctx context.Context, part *multipart.Part) error {
	if len(f.files) >= message.MaxAttachmentsPerMessage {
		return message.ErrTooManyAttachments
	}
	a, err := f.intake.Files.Save(ctx, f.room, f.authorID, part.FileName(), part.Header.Get("Content-Type"), part)
	if err != nil {
		return badForm(err)
	}
	f.files = append(f.files, a)
	return nil
}

func badFormOrNil(err error) error {
	if err == nil {
		return nil
	}
	return badForm(err)
}

// badForm: o corpo cortado ou grande demais é erro de quem mandou.
func badForm(err error) error {
	var maxBytes *http.MaxBytesError
	switch {
	case errors.As(err, &maxBytes):
		return media.ErrTooLarge
	case errors.Is(err, media.ErrTooLarge), errors.Is(err, syscall.ENOSPC), errors.Is(err, message.ErrEmptyFile):
		return err
	}
	return errors.Join(media.ErrBadForm, err)
}

// adoptImages: o arquivo que um embed usa como "attachment://nome" vira a imagem
// dele e sai da lista de anexos, como no Discord.
func (in Intake) adoptImages(ctx context.Context, hook *Webhook, p Payload) Payload {
	byName := map[string]int{}
	for i, f := range p.Files {
		byName[f.Filename] = i
	}
	used := map[string]bool{}
	p.Images = map[string]string{}
	for _, raw := range richmessage.ImageURLs(orZero(p.Embeds)) {
		name, ok := richmessage.AttachmentName(raw)
		i, found := byName[name]
		if !ok || !found {
			continue
		}
		if copied := in.adopt(ctx, hook.ServerID, p.Files[i].ID); copied != "" {
			p.Images[raw] = copied
			used[p.Files[i].ID] = true
		}
	}
	p.Files = in.dropUsed(ctx, hook.ID, p.Files, used)
	return p
}

func (in Intake) adopt(ctx context.Context, owner, fileID string) string {
	f, err := in.Files.Open(fileID)
	if err != nil {
		return ""
	}
	defer f.Close()
	return in.Images.Adopt(ctx, owner, f)
}

func (in Intake) dropUsed(ctx context.Context, authorID string, files []message.Attachment, used map[string]bool) []message.Attachment {
	var kept []message.Attachment
	var gone []string
	for _, f := range files {
		if used[f.ID] {
			gone = append(gone, f.ID)
		} else {
			kept = append(kept, f)
		}
	}
	in.Files.Discard(ctx, authorID, gone)
	return kept
}

// isMultipart: o corpo traz arquivos.
func isMultipart(contentType string) bool {
	return strings.HasPrefix(strings.ToLower(contentType), "multipart/form-data")
}
