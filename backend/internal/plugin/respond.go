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
	{ErrInvalidHTML, http.StatusBadRequest, "invalid_html"},
	{ErrInvalidPermission, http.StatusBadRequest, "invalid_permission"},
	{ErrInvalidSource, http.StatusBadRequest, "invalid_source"},
	{ErrPluginLimit, http.StatusConflict, "plugin_limit"},
	{ErrNotHosted, http.StatusConflict, "not_hosted"},
	{ErrRemoved, http.StatusConflict, "removed"},
	{ErrVersionChanged, http.StatusConflict, "version_changed"},
	{ErrInvalidKey, http.StatusBadRequest, "invalid_key"},
	{ErrInvalidValue, http.StatusBadRequest, "invalid_value"},
	{ErrValueTooLarge, http.StatusRequestEntityTooLarge, "value_too_large"},
	{ErrStorageFull, http.StatusRequestEntityTooLarge, "storage_full"},
	{ErrStorageConflict, http.StatusConflict, "storage_conflict"},
	{ErrStorageDenied, http.StatusForbidden, "storage_denied"},
	{ErrInvalidReport, http.StatusBadRequest, "invalid_report"},
	{ErrOwnPlugin, http.StatusBadRequest, "own_plugin"},
	{ErrAlreadyReported, http.StatusConflict, "already_reported"},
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
