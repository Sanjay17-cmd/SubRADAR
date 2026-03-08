import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { GoogleOAuthProvider } from '@react-oauth/google'
import Sidebar from './components/Sidebar'
import Login from './components/Login'
import Dashboard from './pages/Dashboard'
import Notifications from './pages/Notifications'
import Insights from './pages/Insights'
import Emails from './pages/Emails'
import Settings from './pages/Settings'
import './index.css'

const API_URL = 'http://localhost:8000'
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

function App() {
  const [user, setUser] = useState(null)
  const [accessToken, setAccessToken] = useState(null)
  const [loginError, setLoginError] = useState('')
  const [urgentCount, setUrgentCount] = useState(0)

  useEffect(() => {
    if (user) {
      // Fetch urgent notification count for sidebar badge
      fetch(`${API_URL}/api/notifications`)
        .then(res => res.json())
        .then(data => {
          const urgent = (data.notifications || []).filter(
            n => n.urgency === 'critical' || n.urgency === 'overdue'
          ).length
          setUrgentCount(urgent)
        })
        .catch(() => { })
    }
  }, [user])

  const handleLoginSuccess = (data) => {
    setUser(data.user)
    setAccessToken(data.access_token)
    setLoginError('')
  }

  const handleLogout = () => {
    setUser(null)
    setAccessToken(null)
    setLoginError('')
  }

  // Not logged in — show login page
  if (!user) {
    return (
      <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
        <Login
          onLoginSuccess={handleLoginSuccess}
          setError={setLoginError}
          error={loginError}
        />
      </GoogleOAuthProvider>
    )
  }

  // Logged in — show app with sidebar + routes
  return (
    <Router>
      <div className="app-layout">
        <Sidebar urgentCount={urgentCount} user={user} onLogout={handleLogout} />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard accessToken={accessToken} />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/emails" element={<Emails />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App
