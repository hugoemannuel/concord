package plugin

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

func respond(c *gin.Context, status int, body any, err error) {
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(status, body)
}

func respondEmpty(c *gin.Context, err error) {
	if err != nil {
		respondError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

var errCodes = []struct {
	err    error
	status int
	code   string
}{
	{ErrForbidden, http.StatusForbidden, "forbidden"},
	{ErrInvalidName, http.StatusBadRequest, "invalid_name"},
	{ErrInvalidDescription, http.StatusBadRequest, "invalid_description"},
	{ErrInvalidURL, http.StatusBadRequest, "invalid_url"},
	{ErrInvalidIcon, http.StatusBadRequest, "invalid_icon"},
	{ErrInvalidTransition, http.StatusBadRequest, "invalid_transition"},
	{ErrNotApproved, http.StatusBadRequest, "not_approved"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrNoteRequired, http.StatusBadRequest, "note_required"},
	{ErrInvalidNote, http.StatusBadRequest, "invalid_note"},
}

// respondError segue o formato do repo: {"error": mensagem, "code": código}; no 500, sem detalhe.
func respondError(c *gin.Context, err error) {
	if status, code, ok := permission.HTTPError(err); ok {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
		return
	}
	for _, e := range errCodes {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("plugin: %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error", "code": "internal"})
}
