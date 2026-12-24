package plugin

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// maxStorageBody: o valor de 64 KB com a folga do JSON em volta.
const maxStorageBody = MaxValueBytes + 1<<10

func slotOf(c *gin.Context) Slot {
	return Slot{
		PluginID: c.Param("pluginId"), ServerID: c.Param("id"), UserID: c.GetString("userID"),
		Personal: c.Query("scope") == "me", Key: c.Param("key"),
	}
}

// ReadStorage: GET /servers/:id/plugins/:pluginId/storage/:key?scope=server|me
func (h *Handler) ReadStorage(c *gin.Context) {
	e, err := h.Storage.Read(c.Request.Context(), slotOf(c))
	respond(c, http.StatusOK, e, err)
}

// WriteStorage: PUT /servers/:id/plugins/:pluginId/storage/:key?scope=server|me
func (h *Handler) WriteStorage(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxStorageBody)
	var w Write
	if !bind(c, &w) {
		return
	}
	version, err := h.Storage.Write(c.Request.Context(), slotOf(c), w)
	respond(c, http.StatusOK, gin.H{"version": version}, err)
}

// DeleteStorage: DELETE /servers/:id/plugins/:pluginId/storage/:key?scope=server|me
func (h *Handler) DeleteStorage(c *gin.Context) {
	respondEmpty(c, h.Storage.Delete(c.Request.Context(), slotOf(c)))
}
