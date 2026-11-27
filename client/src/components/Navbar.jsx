import React from 'react';
import { Code2, FileCode, BarChart3, FlaskConical, History, Settings } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, onOpenSettings, pmdStatus = 'Online' }) {
  return (
    <header className="top-navbar" id="main-header">
      <div className="brand-section">
        <div className="brand-icon" id="brand-logo-icon">
          <Code2 size={18} strokeWidth={2.2} />
        </div>
        <div>
          <h1 className="brand-title" id="project-main-title">Automated Code Review System</h1>
          <p className="brand-subtitle" id="project-subtitle">Software Quality &amp; Code Analysis Platform</p>
        </div>
      </div>

      <nav className="nav-tabs" id="primary-navigation-tabs" aria-label="Main navigation">
        <button
          id="nav-tab-workspace"
          type="button"
          className={`nav-tab-btn ${activeTab === 'workspace' ? 'active' : ''}`}
          onClick={() => setActiveTab('workspace')}
        >
          <FileCode size={15} />
          <span>Code Input</span>
        </button>

        <button
          id="nav-tab-dashboard"
          type="button"
          className={`nav-tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <BarChart3 size={15} />
          <span>Results Dashboard</span>
        </button>

        <button
          id="nav-tab-evaluation"
          type="button"
          className={`nav-tab-btn ${activeTab === 'evaluation' ? 'active' : ''}`}
          onClick={() => setActiveTab('evaluation')}
        >
          <FlaskConical size={15} />
          <span>Research Evaluation</span>
        </button>

        <button
          id="nav-tab-history"
          type="button"
          className={`nav-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={15} />
          <span>Review History</span>
        </button>
      </nav>

      <div className="nav-actions">
        <div className="status-badge" id="pmd-status-indicator" title="Static analysis engine operational">
          <span className="status-dot"></span>
          <span>PMD 7 {pmdStatus}</span>
        </div>

        <button
          type="button"
          className="settings-btn"
          id="open-settings-button"
          onClick={onOpenSettings}
          title="Configure analysis providers & model parameters"
        >
          <Settings size={15} />
          <span>Settings</span>
        </button>
      </div>
    </header>
  );
}
