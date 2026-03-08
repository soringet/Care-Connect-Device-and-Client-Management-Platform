// src/lib/db.ts
// Database helper utilities for D1

export interface D1Database {
  prepare(sql: string): D1PreparedStatement
  exec(sql: string): Promise<D1ExecResult>
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>
  run(): Promise<D1Result>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
}

export interface D1Result<T = Record<string, unknown>> {
  results?: T[]
  success: boolean
  error?: string
  meta: {
    last_row_id?: number
    changes?: number
    duration?: number
  }
}

export interface D1ExecResult {
  count: number
  duration: number
}

// Helper: safely get results from D1 query
export async function dbAll<T>(stmt: D1PreparedStatement): Promise<T[]> {
  const result = await stmt.all<T>()
  return result.results || []
}

// Helper: get first result
export async function dbFirst<T>(stmt: D1PreparedStatement): Promise<T | null> {
  return stmt.first<T>()
}

// Helper: run a mutation and get last insert id
export async function dbRun(stmt: D1PreparedStatement): Promise<{ id: number; changes: number }> {
  const result = await stmt.run()
  return {
    id: result.meta.last_row_id || 0,
    changes: result.meta.changes || 0
  }
}

// Format date for SQLite
export function now(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19)
}

// Sanitize search term for LIKE queries
export function likeParam(term: string): string {
  return `%${term.replace(/[%_]/g, '\\$&')}%`
}

// Build pagination info
export function paginate(page: number, limit: number = 25) {
  const p = Math.max(1, page || 1)
  const l = Math.min(100, Math.max(1, limit || 25))
  const offset = (p - 1) * l
  return { page: p, limit: l, offset }
}
