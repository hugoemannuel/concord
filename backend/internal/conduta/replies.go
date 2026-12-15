package conduta

import (
	"net/http"

	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/server"
)

type reply struct {
	status int
	code   string
}

// domainReplies: o status e o code de cada erro do registro e da moderação.
var domainReplies = []struct {
	err    error
	status int
	code   string
}{
	{errInvalid, http.StatusBadRequest, "invalid"},
	{ErrInvalidAction, http.StatusBadRequest, "invalid"},
	{ErrReasonMissing, http.StatusBadRequest, "reason_missing"},
	{ErrReasonTooLong, http.StatusBadRequest, "reason_too_long"},
	{ErrNoProof, http.StatusBadRequest, "no_proof"},
	{ErrTooManyProofs, http.StatusBadRequest, "too_many_proofs"},
	{ErrNotImage, http.StatusUnsupportedMediaType, "not_image"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrTargetNotMember, http.StatusNotFound, "member_not_found"},
	{ErrRecordNotSaved, http.StatusInternalServerError, "record_not_saved"},
	{server.ErrCannotActOn, http.StatusForbidden, "role_hierarchy"},
	{server.ErrCannotTargetSelf, http.StatusBadRequest, "self"},
	{server.ErrMemberNotFound, http.StatusNotFound, "member_not_found"},
	{server.ErrReasonTooLong, http.StatusBadRequest, "reason_too_long"},
}

var uploadReplies = media.UploadErrors[reply]{
	MissingFile:  reply{http.StatusBadRequest, "no_proof"},
	BadForm:      reply{http.StatusBadRequest, "invalid"},
	NotMultipart: reply{http.StatusBadRequest, "invalid"},
	TooLarge:     reply{http.StatusRequestEntityTooLarge, "too_large"},
	NoSpace:      reply{http.StatusInsufficientStorage, "no_space"},
}
