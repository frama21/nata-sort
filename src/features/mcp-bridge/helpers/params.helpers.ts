// Parameters come from outside the process: each one is checked again here.
import { DEFAULT_LIMIT, MAX_LIMIT, MAX_NAMES } from "../constants"
import type { Params } from "../types"
import { bad } from "./mcp-failure.helpers"

export const asString = (v: unknown, name: string, max = 255): string => {
  if (typeof v !== "string" || v.length === 0 || v.length > max)
    throw bad(`${name} must be a text of 1-${max} characters`)
  return v
}

export const asInt = (v: unknown, name: string, min: number, max: number, fallback?: number): number => {
  if (v === undefined && fallback !== undefined) return fallback
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
    throw bad(`${name} must be a whole number from ${min} to ${max}`)
  return v
}

export const oneOf = <T extends string>(v: unknown, name: string, allowed: readonly T[]): T => {
  if (typeof v !== "string" || !allowed.includes(v as T)) throw bad(`${name} must be one of ${allowed.join(", ")}`)
  return v as T
}

export const names = (v: unknown): string[] => {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_NAMES)
    throw bad(`photos must be a list of 1-${MAX_NAMES} file names`)
  return v.map(n => asString(n, "photos[]"))
}

export const page = (p: Params) => ({
  limit: asInt(p.limit, "limit", 1, MAX_LIMIT, DEFAULT_LIMIT),
  offset: asInt(p.offset, "offset", 0, 1_000_000, 0)
})
