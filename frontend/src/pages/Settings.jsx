import { useState, useEffect } from 'react'

const API_URL = 'http://localhost:8000'

const AI_PROVIDERS = [
    {
        value: 'groq',
        label: 'Groq (Free & Fast)',
        hint: 'Free — uses Llama 3.3 70B, extremely fast inference',
        keyPlaceholder: 'Paste your Groq API key (gsk_...)',
        link: 'https://console.groq.com/keys',
        linkText: 'console.groq.com/keys',
    },
    {
        value: 'gemini',
        label: 'Google Gemini',
        hint: 'Free tier available — get key at aistudio.google.com/apikey',
        keyPlaceholder: 'Paste your Gemini API key',
        link: 'https://aistudio.google.com/apikey',
        linkText: 'aistudio.google.com/apikey',
    },
    {
        value: 'chatgpt',
        label: 'ChatGPT (OpenAI)',
        hint: 'Paid — uses gpt-3.5-turbo, highly reliable',
        keyPlaceholder: 'Paste your OpenAI API key (sk-...)',
        link: 'https://platform.openai.com/api-keys',
        linkText: 'platform.openai.com/api-keys',
    },
]

export default function Settings() {
    const [settings, setSettings] = useState({
        ai_api_key: '',
        ai_provider: 'groq',
    })
    const [currentConfig, setCurrentConfig] = useState(null)
    const [saving, setSaving] = useState(false)
    const [testingAI, setTestingAI] = useState(false)
    const [toast, setToast] = useState(null)

    useEffect(() => { fetchSettings() }, [])

    const fetchSettings = async () => {
        try {
            const res = await fetch(`${API_URL}/api/settings`)
            const data = await res.json()
            setCurrentConfig(data)
            if (data.ai_provider) {
                setSettings(prev => ({ ...prev, ai_provider: data.ai_provider }))
            }
        } catch (err) {
            console.error('Failed to fetch settings:', err)
        }
    }

    const saveSettingsToBackend = async () => {
        const payload = {}
        if (settings.ai_api_key) payload.ai_api_key = settings.ai_api_key
        if (settings.ai_provider) payload.ai_provider = settings.ai_provider

        if (Object.keys(payload).length === 0) return false

        const res = await fetch(`${API_URL}/api/settings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        })
        if (res.ok) {
            await fetchSettings()
            return true
        }
        return false
    }

    const handleSave = async () => {
        setSaving(true)
        try {
            const saved = await saveSettingsToBackend()
            if (saved) {
                showToast('Settings saved successfully!', 'success')
                setSettings(prev => ({ ...prev, ai_api_key: '' }))
            } else {
                showToast('Nothing to save — fill in some fields first', 'error')
            }
        } catch (err) {
            showToast('Connection error — is the backend running?', 'error')
        } finally {
            setSaving(false)
        }
    }

    const testAI = async () => {
        setTestingAI(true)
        try {
            if (settings.ai_api_key || settings.ai_provider) {
                await saveSettingsToBackend()
            }
            const res = await fetch(`${API_URL}/api/settings/test-ai`, { method: 'POST' })
            const data = await res.json()
            if (res.ok) {
                showToast(data.message, 'success')
                fetchSettings()
            } else {
                showToast(data.detail, 'error')
            }
        } catch (err) {
            showToast('Connection error — is the backend running?', 'error')
        } finally {
            setTestingAI(false)
        }
    }

    const showToast = (message, type = 'info') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 6000)
    }

    const selectedProvider = AI_PROVIDERS.find(p => p.value === settings.ai_provider) || AI_PROVIDERS[0]

    return (
        <div>
            <div className="page-header">
                <h2>⚙️ Settings</h2>
                <p>Configure your AI API connection</p>
            </div>

            {/* Quick Setup Guide */}
            <div className="card" style={{ marginBottom: 24, borderColor: 'rgba(99, 102, 241, 0.3)' }}>
                <div className="card-header">
                    <span className="card-title">🚀 Quick Setup Guide</span>
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
                    <p><strong>Step 1:</strong> Choose an AI Provider below</p>
                    <p><strong>Step 2:</strong> Enter your API key</p>
                    <p><strong>Step 3:</strong> Click <strong>"Save Settings"</strong></p>
                    <p><strong>Step 4:</strong> Dashboard → <strong>"Scan Inbox"</strong> or <strong>"Demo Scan"</strong></p>
                    <p style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        💡 <strong>Tip:</strong> Gmail login handles email access. You only need an AI API key here.
                    </p>
                </div>
            </div>

            {/* AI API Configuration */}
            <div className="card">
                <div className="card-header">
                    <span className="card-title">🤖 AI Model Configuration</span>
                    {currentConfig && (
                        <span className={`status-badge ${currentConfig.ai_configured ? 'status-configured' : 'status-not-configured'}`}>
                            {currentConfig.ai_configured ? `✓ ${currentConfig.ai_provider || 'Connected'}` : '✗ Not Connected'}
                        </span>
                    )}
                </div>

                <div className="form-group">
                    <label className="form-label">AI Provider</label>
                    <select
                        className="form-select"
                        value={settings.ai_provider}
                        onChange={e => setSettings(prev => ({ ...prev, ai_provider: e.target.value, ai_api_key: '' }))}
                    >
                        {AI_PROVIDERS.map(p => (
                            <option key={p.value} value={p.value}>{p.label}</option>
                        ))}
                    </select>
                    <p className="form-hint" style={{ marginTop: 6 }}>
                        {selectedProvider.hint}
                    </p>
                </div>

                <div className="form-group">
                    <label className="form-label">API Key</label>
                    <input
                        type="password"
                        className="form-input"
                        placeholder={selectedProvider.keyPlaceholder}
                        value={settings.ai_api_key}
                        onChange={e => setSettings(prev => ({ ...prev, ai_api_key: e.target.value }))}
                    />
                    <p className="form-hint">
                        Get your key at{' '}
                        <a
                            href={selectedProvider.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'var(--accent-indigo)' }}
                        >
                            {selectedProvider.linkText}
                        </a>
                    </p>
                </div>

                <button className="btn btn-secondary" onClick={testAI} disabled={testingAI}>
                    {testingAI ? <><span className="spinner"></span> Testing...</> : '🧪 Test AI Connection'}
                </button>

                <div style={{
                    marginTop: 20, padding: '12px 16px',
                    backgroundColor: 'rgba(255,255,255, 0.03)',
                    borderRadius: 8, fontSize: '0.78rem', color: 'var(--text-muted)',
                }}>
                    <p style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-secondary)' }}>Which provider should I use?</p>
                    <p>🟢 <strong>Groq</strong> — Best for free usage. Fast inference (Llama 3.3 70B)</p>
                    <p>🟡 <strong>Gemini</strong> — Free tier, but daily quota limits can block you</p>
                    <p>🔵 <strong>ChatGPT</strong> — Most reliable, but requires paid API credits</p>
                </div>
            </div>

            {/* Save Button */}
            <div style={{ marginTop: 28, display: 'flex', gap: 12, alignItems: 'center' }}>
                <button
                    className="btn btn-primary"
                    onClick={handleSave}
                    disabled={saving}
                    style={{ padding: '12px 28px', fontSize: '0.9rem' }}
                >
                    {saving ? <><span className="spinner"></span> Saving...</> : '💾 Save Settings'}
                </button>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Credentials stored locally in SQLite
                </span>
            </div>

            {toast && (
                <div className={`toast toast-${toast.type}`}>
                    {toast.type === 'success' ? '✅' : toast.type === 'error' ? '❌' : 'ℹ️'} {toast.message}
                </div>
            )}
        </div>
    )
}
