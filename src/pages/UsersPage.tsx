import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ApiError } from '../api'
import type { ManagedUser, Role } from '../types'

interface Notice {
  kind: 'success' | 'error'
  text: string
}

type Mode = { kind: 'reset' | 'remove'; user: ManagedUser } | null

const ASSIGNABLE: Role[] = ['auditor', 'technician']

export default function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [listError, setListError] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('technician')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const [mode, setMode] = useState<Mode>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetError, setResetError] = useState('')

  const load = useCallback(async () => {
    try {
      setUsers(await api<ManagedUser[]>('/api/users/'))
      setListError('')
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : 'Cannot reach the server.')
    }
  }, [])

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(first)
  }, [load])

  function showError(err: unknown) {
    setNotice({
      kind: 'error',
      text: err instanceof ApiError ? err.message : 'Cannot reach the server.',
    })
  }

  async function createUser(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    setNotice(null)
    setBusy(true)
    try {
      await api('/api/users/', {
        method: 'POST',
        body: { username: username.trim(), password, role },
      })
      setNotice({ kind: 'success', text: `User ${username.trim()} created.` })
      setUsername('')
      setPassword('')
      await load()
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors ?? {})
        setNotice({ kind: 'error', text: err.message })
      } else {
        showError(err)
      }
    } finally {
      setBusy(false)
    }
  }

  async function changeRole(u: ManagedUser, newRole: Role) {
    setNotice(null)
    try {
      await api(`/api/users/${u.id}/`, { method: 'PATCH', body: { role: newRole } })
      setNotice({ kind: 'success', text: `${u.username} is now ${newRole}.` })
    } catch (err) {
      showError(err)
    }
    await load()
  }

  async function removeAccess(u: ManagedUser) {
    setNotice(null)
    try {
      await api(`/api/users/${u.id}/`, { method: 'DELETE' })
      setNotice({ kind: 'success', text: `Access removed for ${u.username}.` })
    } catch (err) {
      showError(err)
    }
    setMode(null)
    await load()
  }

  async function submitReset(e: FormEvent) {
    e.preventDefault()
    if (mode?.kind !== 'reset') return
    setResetError('')
    try {
      await api(`/api/users/${mode.user.id}/password/`, {
        method: 'POST',
        body: { password: resetPassword },
      })
      setNotice({
        kind: 'success',
        text: `Password updated for ${mode.user.username}. Their sessions were ended.`,
      })
      setMode(null)
      setResetPassword('')
    } catch (err) {
      setResetError(
        err instanceof ApiError ? err.errors?.password ?? err.message : 'Cannot reach the server.',
      )
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: '1.3rem' }}>User administration</h1>

      {notice && (
        <p className={`notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}
      {listError && <p className="error" role="alert">{listError}</p>}

      <h2>Create user</h2>
      <form onSubmit={createUser} className="user-form">
        <div>
          <label htmlFor="new-username">Username</label>
          <input id="new-username" value={username} autoComplete="off"
            onChange={(e) => setUsername(e.target.value)} required />
          {errors.username && <p className="error" role="alert">{errors.username}</p>}
        </div>
        <div>
          <label htmlFor="new-password">Password</label>
          <input id="new-password" type="password" value={password} autoComplete="new-password"
            onChange={(e) => setPassword(e.target.value)} required />
          <p className="muted">12-128 characters, no spaces.</p>
          {errors.password && <p className="error" role="alert">{errors.password}</p>}
        </div>
        <div>
          <label htmlFor="new-role">Role</label>
          <select id="new-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ASSIGNABLE.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          {errors.role && <p className="error" role="alert">{errors.role}</p>}
        </div>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Creating…' : 'Create user'}
        </button>
      </form>

      <h2>Users</h2>
      <div className="table-wrap">
        <table data-testid="user-table">
          <thead>
            <tr><th>Username</th><th>Role</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.username}</td>
                <td>
                  {u.role === 'admin' ? (
                    'admin'
                  ) : (
                    <select aria-label={`Role for ${u.username}`} value={u.role}
                      disabled={!u.is_active}
                      onChange={(e) => changeRole(u, e.target.value as Role)}>
                      {ASSIGNABLE.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  )}
                </td>
                <td>{u.is_active ? 'Active' : 'Access removed'}</td>
                <td>
                  {u.role === 'admin' && <span className="muted">Protected</span>}
                  {u.role !== 'admin' && u.is_active && (
                    <div className="row">
                      <button onClick={() => { setMode({ kind: 'reset', user: u }); setResetError(''); setResetPassword('') }}>
                        Reset password
                      </button>
                      <button className="danger" onClick={() => setMode({ kind: 'remove', user: u })}>
                        Remove access
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {mode?.kind === 'reset' && (
        <form onSubmit={submitReset} className="details" style={{ marginTop: '1rem' }}>
          <h2>Reset password for {mode.user.username}</h2>
          <label htmlFor="reset-password">New password</label>
          <input id="reset-password" type="password" value={resetPassword}
            autoComplete="new-password" onChange={(e) => setResetPassword(e.target.value)} required />
          {resetError && <p className="error" role="alert">{resetError}</p>}
          <div className="row" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="primary">Save password</button>
            <button type="button" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}

      {mode?.kind === 'remove' && (
        <div className="details" style={{ marginTop: '1rem' }}>
          <h2>Remove access for {mode.user.username}?</h2>
          <p>They will be signed out and will not be able to log in again.</p>
          <div className="row">
            <button className="danger" onClick={() => removeAccess(mode.user)}>Confirm removal</button>
            <button onClick={() => setMode(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}