import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import Login from './pages/Login'
import MapPage from './pages/MapPage'

function Shell() {
  const { user, loading, logout } = useAuth()

  if (loading) return <p className="center">Loading…</p>
  if (!user) return <Login />

  return (
    <>
      <header className="topbar">
        <strong>Warehouse</strong>
        <nav>
          <NavLink to="/">Map</NavLink>
        </nav>
        <span className="spacer" />
        <span>{user.username} · {user.role}</span>
        <button onClick={logout}>Log out</button>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<MapPage />} />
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
