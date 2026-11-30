import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'
import type { Role, User } from './types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // Only "loading" if there is a stored token we still need to verify.
  const [loading, setLoading] = useState<boolean>(() => getToken() !== null)

  // On page load, restore the session if a token is stored.
  useEffect(() => {
    if (!getToken()) return
    api<User>('/api/auth/me/')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false))
  }, [])

  // api() fires this event if the server rejects the stored token.
  useEffect(() => {
    const onUnauthorized = () => setUser(null)
    window.addEventListener('wms-unauthorized', onUnauthorized)
    return () => window.removeEventListener('wms-unauthorized', onUnauthorized)
  }, [])

  async function login(username: string, password: string) {
    const res = await api<{ token: string; user: User }>('/api/auth/login/', {
      method: 'POST',
      body: { username, password },
    })
    setToken(res.token)
    setUser(res.user)
  }

  async function logout() {
    try {
      await api('/api/auth/logout/', { method: 'POST' })
    } catch {
      /* even if the server call fails, log out locally */
    }
    setToken(null)
    setUser(null)
  }

  function hasRole(...roles: Role[]) {
    return !!user && roles.includes(user.role)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}