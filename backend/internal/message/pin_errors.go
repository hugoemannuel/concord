package message

import (
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

// respondPinError traduz a recusa de fixar uma mensagem.
func respondPinError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrPinLimitReached):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "pin_limit_reached"})
	case errors.Is(err, ErrMessageNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, permission.ErrMissingPermission):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "missing_permission"})
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	}
}
