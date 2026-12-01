import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './api'

/** Fetch `path` now and then every `intervalMs`, returning the latest data. */
export function usePolled<T>(path: string, intervalMs: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      setData(await api<T>(path))
      setError('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot reach the server.')
    }
  }, [path])

  useEffect(() => {
    const first = window.setTimeout(() => void reload(), 0)
    const id = window.setInterval(() => {
      if (!document.hidden) void reload()
    }, intervalMs)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [reload, intervalMs])

  return { data, error, reload }
}