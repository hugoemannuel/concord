package auth

import "github.com/gin-gonic/gin"

// APIGate cuida dos pedidos com credencial da API pública (apiaccess.Gate).
// handled false = o pedido não é de API; ok false = já respondeu a recusa.
type APIGate interface {
	Admit(c *gin.Context) (handled, ok bool)
}

// SetAPIGate liga a API pública no AuthMiddleware (no boot). As rotas de
// visitante e as de login opcional não passam por ela: lá o token não vale.
func (s *Service) SetAPIGate(gate APIGate) { s.apiGate = gate }

func (s *Service) admitAPI(c *gin.Context) (handled, ok bool) {
	if s.apiGate == nil {
		return false, false
	}
	return s.apiGate.Admit(c)
}
