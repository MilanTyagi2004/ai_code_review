import React, { useState } from 'react';
import { Settings, CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function SettingsModal({ isOpen, onClose, apiBaseUrl = 'http://localhost:5000/api' }) {
  const [provider, setProvider] = useState(() => localStorage.getItem('ai_provider') || 'gemini');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('ai_api_key') || '');
  const [model, setModel] = useState(() => {
    const savedProvider = localStorage.getItem('ai_provider') || 'gemini';
    return localStorage.getItem('ai_model') || (savedProvider === 'openai' ? 'gpt-4o' : 'gemini-2.0-flash');
  });
  const [temperature, setTemperature] = useState(() => parseFloat(localStorage.getItem('ai_temperature') || '0.0'));
  const [testStatus, setTestStatus] = useState(null);
  const [isTesting, setIsTesting] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    localStorage.setItem('ai_provider', provider);
    localStorage.setItem('ai_api_key', apiKey.trim());
    localStorage.setItem('ai_model', model);
    localStorage.setItem('ai_temperature', temperature.toString());
    onClose();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestStatus(null);
    try {
      const res = await fetch(`${apiBaseUrl}/config/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: apiKey.trim(), model })
      });
      const data = await res.json();
      if (data.success) {
        setTestStatus({ success: true, message: data.message });
      } else {
        setTestStatus({ success: false, message: data.error || data.message || 'Connection test failed.' });
      }
    } catch (err) {
      setTestStatus({ success: false, message: err.message });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="modal-overlay" id="settings-modal-overlay">
      <div className="modal-dialog" id="settings-dialog">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Settings size={18} color="#0969DA" />
            <h2 className="modal-title">Analysis Engine &amp; Provider Configuration</h2>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            style={{ padding: '0.3rem', border: 'none' }}
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginBottom: '1.15rem', lineHeight: 1.5 }}>
          Configure credentials for <strong>Code Quality Review</strong> and <strong>Grounded Hybrid Review</strong>. Static Analysis (PMD 7) operates locally without external credentials.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Provider Selection */}
          <div>
            <label className="section-label" style={{ display: 'block' }}>Language Model Provider</label>
            <select
              id="settings-provider-select"
              className="filter-select"
              style={{ width: '100%', padding: '0.55rem 0.75rem' }}
              value={provider}
              onChange={(e) => {
                const p = e.target.value;
                setProvider(p);
                setModel(p === 'openai' ? 'gpt-4o' : p === 'groq' ? 'llama-3.3-70b-versatile' : 'gemini-2.0-flash');
              }}
            >
              <option value="gemini">Google Gemini (gemini-2.0-flash)</option>
              <option value="openai">OpenAI (gpt-4o / gpt-4o-mini)</option>
              <option value="groq">Groq (llama-3.3-70b-versatile)</option>
              <option value="ollama">Ollama (Local Self-Hosted Server)</option>
            </select>
          </div>

          {/* API Key */}
          {provider !== 'ollama' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label className="section-label" style={{ margin: 0 }}>API Key</label>
                {provider === 'gemini' && (
                  <a
                    href="https://aistudio.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '0.75rem', color: 'var(--primary-blue)', textDecoration: 'none', fontWeight: 500 }}
                  >
                    Obtain Gemini API Key &rarr;
                  </a>
                )}
              </div>
              <input
                id="settings-api-key-input"
                type="password"
                className="search-input"
                style={{ width: '100%', padding: '0.55rem 0.75rem' }}
                placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
          )}

          {/* Model Name */}
          <div>
            <label className="section-label" style={{ display: 'block' }}>Model Identifier</label>
            <input
              id="settings-model-input"
              type="text"
              className="search-input"
              style={{ width: '100%', padding: '0.55rem 0.75rem', fontFamily: 'var(--font-mono)' }}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </div>

          {/* Temperature Slider */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <label className="section-label" style={{ margin: 0 }}>Sampling Temperature</label>
              <span style={{ fontSize: '0.78rem', fontFamily: 'var(--font-mono)', color: 'var(--primary-blue)', fontWeight: 600 }}>
                {temperature.toFixed(1)} ({temperature === 0 ? 'Deterministic' : 'Variable'})
              </span>
            </div>
            <input
              id="settings-temperature-slider"
              type="range"
              min="0"
              max="1"
              step="0.1"
              style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--primary-blue)' }}
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
            />
          </div>

          {/* Connection Test Status */}
          {testStatus && (
            <div
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.8rem',
                backgroundColor: testStatus.success ? 'var(--status-success-bg)' : 'var(--status-error-bg)',
                color: testStatus.success ? 'var(--status-success)' : 'var(--status-error)',
                border: `1px solid ${testStatus.success ? 'var(--status-success-border)' : 'var(--status-error-border)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem'
              }}
            >
              {testStatus.success ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              <span>{testStatus.message}</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
          <button
            id="test-connection-btn"
            type="button"
            className="btn-secondary"
            onClick={handleTestConnection}
            disabled={isTesting}
          >
            {isTesting ? 'Verifying...' : 'Test Connection'}
          </button>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              id="save-settings-btn"
              type="button"
              className="btn-primary"
              style={{ width: 'auto' }}
              onClick={handleSave}
            >
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
