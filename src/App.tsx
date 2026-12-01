import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import Login from './pages/Login'
import MapPage from './pages/MapPage'
import ShuttlePage from './pages/ShuttlePage'
import DashboardPage from './pages/DashboardPage'
import UsersPage from './pages/UsersPage'

function Shell() {
  const { user, loading, logout, hasRole } = useAuth()

  if (loading) return <p className="center">Loading…</p>
  if (!user) return <Login />

  const canSeeDashboard = hasRole('admin', 'auditor')
  const canSeeUsers = hasRole('admin')

  return (
    <>
      <header className="topbar">
        <strong>Warehouse</strong>
        <nav>
          <NavLink to="/" end>Map</NavLink>
          <NavLink to="/shuttle">Shuttle</NavLink>
          {canSeeDashboard && <NavLink to="/dashboard">Dashboard</NavLink>}
          {canSeeUsers && <NavLink to="/users">Users</NavLink>}
        </nav>
        <span className="spacer" />
        <span>{user.username} · {user.role}</span>
        <button onClick={logout}>Log out</button>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<MapPage />} />
          <Route path="/shuttle" element={<ShuttlePage />} />
          {canSeeDashboard && <Route path="/dashboard" element={<DashboardPage />} />}
          {canSeeUsers && <Route path="/users" element={<UsersPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </AuthProvider>
  )
}
