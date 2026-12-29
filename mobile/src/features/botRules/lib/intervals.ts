// Os intervalos do horário (do ScheduleFields do desktop): mantenha os dois iguais. Puro.

export const INTERVALS = [5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 10080]

export const intervalText = (minutes: number): string => {
  if (minutes < 60) return `${minutes} minutos`
  if (minutes < 1440) return minutes === 60 ? '1 hora' : `${minutes / 60} horas`
  return minutes === 1440 ? '1 dia' : minutes === 10080 ? '1 semana' : `${minutes} minutos`
}
