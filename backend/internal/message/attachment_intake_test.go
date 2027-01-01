package message

import (
	"context"
	"errors"
	"io"
	"testing"

	"gin-quickstart/backend/internal/platform/media"
)

type fakeIntakeStore struct{ *fakeAttachmentRepo }

func (fakeIntakeStore) DeletePending(context.Context, string, []string) ([]string, error) {
	return nil, nil
}

// O arquivo do webhook para em 25 MB (o chat vai a 100), e a recusa não deixa nada no disco.
func TestIntakeSave(t *testing.T) {
	broken := errors.New("banco fora")
	for _, tc := range []struct {
		name      string
		size      int64
		createErr error
		want      error
	}{
		{"no limite", media.LargeFileBytes, nil, nil},
		{"acima do limite", media.LargeFileBytes + 1, nil, media.ErrTooLarge},
		{"vazio", 0, nil, ErrEmptyFile},
		{"banco falhou", 10, broken, broken},
	} {
		t.Run(tc.name, func(t *testing.T) {
			env := newAttachmentEnv(t, fakeAccess{}, fakeSpace{ok: true})
			env.repo.createErr = tc.createErr
			intake := &AttachmentIntake{repo: fakeIntakeStore{env.repo}, files: env.store}
			a, err := intake.Save(context.Background(), Room{ChannelID: "c1"}, "hook", "log.bin", "", io.LimitReader(zeros{}, tc.size))
			if !errors.Is(err, tc.want) {
				t.Fatalf("err = %v, want %v", err, tc.want)
			}
			if tc.want != nil {
				env.assertDiskEmpty(t)
				return
			}
			if a.SizeBytes != tc.size || a.Kind != "file" || env.repo.rows[a.ID] == nil {
				t.Fatalf("anexo = %+v", a)
			}
		})
	}
}
