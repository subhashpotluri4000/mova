import { describe, it, expect, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: { auth: { onAuthStateChange: vi.fn(), getSession: vi.fn(), signOut: vi.fn() }, from: vi.fn() } }))
vi.mock('./realData', () => ({ fetchWorkspace: vi.fn() }))
import { withRetry } from './auth'

describe('withRetry (a dropped request should not log anyone out)', () => {
  it('returns at once on success', async () => {
    const fn = vi.fn().mockResolvedValue({ ok: true })
    expect((await withRetry(fn, 1)).ok).toBe(true)
    expect(fn).toHaveBeenCalledTimes(1)
  })
  it('retries after a failure and then succeeds', async () => {
    const fn = vi.fn().mockResolvedValueOnce({ ok: false, error: 'x' }).mockRejectedValueOnce(new Error('net')).mockResolvedValue({ ok: true })
    expect((await withRetry(fn, 1)).ok).toBe(true)
    expect(fn).toHaveBeenCalledTimes(3)
  })
  it('gives up after 3 tries and reports the error', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('offline'))
    const r = await withRetry(fn, 1)
    expect(r.ok).toBe(false)
    expect(r.error).toBe('offline')
    expect(fn).toHaveBeenCalledTimes(3)
  })
  it('does not retry a fatal result (account truly missing)', async () => {
    const fn = vi.fn().mockResolvedValue({ ok: false, fatal: true })
    await withRetry(fn, 1)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
