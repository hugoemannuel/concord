// Os mesmos limites do servidor (backend/internal/boasvindas/model.go).
export const LIMITS = {
  message: 1000,
  channels: 5,
  rules: 16,
  rule: 300,
  questions: 5,
  question: 150,
  options: 10,
  option: 80,
  rolesPerOption: 5
} as const
