import { FLIGHTS, type FlightPlan } from './route.ts'

export type FlightRecord = Partial<Record<FlightPlan['id'], number>>

export function readLogbook(raw: string | null, legacy: string | null): FlightRecord {
  if (raw === null) {
    const parts = legacy?.match(/^(?:(\d+) 分 )?(\d+) 秒$/)
    return parts ? { coast: Number(parts[1] ?? 0) * 60 + Number(parts[2]) } : {}
  }
  try {
    const stored: unknown = JSON.parse(raw)
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {}
    const book: FlightRecord = {}
    for (const { id } of FLIGHTS) {
      const time = (stored as Record<string, unknown>)[id]
      if (typeof time !== 'number' || !Number.isFinite(time) || time < 0) break
      book[id] = time
    }
    return book
  } catch {
    return {}
  }
}

export function nextFlight(book: FlightRecord) {
  return FLIGHTS.find(plan => book[plan.id] === undefined)
}

export function isAvailable(plan: FlightPlan, book: FlightRecord) {
  return plan.id === nextFlight(book)?.id || book[plan.id] !== undefined
}

export function recordFlight(plan: FlightPlan, seconds: number, book: FlightRecord): FlightRecord {
  if (!isAvailable(plan, book) || !Number.isFinite(seconds) || seconds < 0) return book
  return { ...book, [plan.id]: seconds }
}
