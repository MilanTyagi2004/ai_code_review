import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { History, Download, Trash2, Search, RotateCw, ExternalLink } from 'lucide-react';

function computeHistoricalQualityScore(totalViolations) {
  const count = Number(totalViolations) || 0;
  const score = Math.max(0, Math.min(100, 100 - count * 8));
  let grade = 'A';
  if (score < 50) grade = 'E';
  else if (score < 65) grade = 'D';
  else if (score < 80) grade = 'C';
  else if (score < 90) grade = 'B';
  return { score, grade };
}

function formatModeName(mode) {
  const m = (mode || 'static').toLowerCase();
  if (m === 'hybrid') return 'Grounded Hybrid';
  if (m === 'ai') return 'Code Quality Review';
  return 'Static Analysis (PMD)';
}

export default function HistoryTab({ apiBaseUrl = 'http://localhost:5000/api', onLoadPastAnalysis }) {
  const [historyList, setHistoryList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('date_desc');

  const fetchHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/history`);
      const data = await res.json();
      setHistoryList(data.history || []);
    } catch (err) {
      console.error('Error fetching history:', err);
    } finally {
      setIsLoading(false);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    let active = true;
    fetch(`${apiBaseUrl}/history`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setHistoryList(data.history || []);
      })
      .catch((err) => console.error('Error fetching history:', err));
    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Delete this review record from history?')) return;

    try {
      await fetch(`${apiBaseUrl}/history/${id}`, { method: 'DELETE' });
      setHistoryList((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  const handleExportJson = (id, e) => {
    e.stopPropagation();
    window.open(`${apiBaseUrl}/history/${id}/export/json`, '_blank');
  };

  const handleExportCsv = (id, e) => {
    e.stopPropagation();
    window.open(`${apiBaseUrl}/history/${id}/export/csv`, '_blank');
  };

  const filteredHistory = useMemo(() => {
    const filtered = historyList.filter((item) => {
      const matchesName =
        searchQuery === '' ||
        (item.filename && item.filename.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.id && item.id.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesMode = modeFilter === 'ALL' || (item.mode || '').toLowerCase() === modeFilter.toLowerCase();
      return matchesName && matchesMode;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.created_at) - new Date(b.created_at);
      if (sortBy === 'issues_desc') return (b.total_violations || 0) - (a.total_violations || 0);
      if (sortBy === 'issues_asc') return (a.total_violations || 0) - (b.total_violations || 0);
      return new Date(b.created_at) - new Date(a.created_at);
    });
  }, [historyList, searchQuery, modeFilter, sortBy]);

  return (
    <div id="review-history-view">
      {/* Top Toolbar */}
      <div className="filters-bar">
        <div>
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-main)' }}>Review History</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
            Archived code inspection runs stored in local SQLite database ({filteredHistory.length} records)
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Search size={14} color="#656D76" />
            <input
              type="text"
              className="search-input"
              placeholder="Search file name or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="filter-select"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
          >
            <option value="ALL">All Review Types</option>
            <option value="static">Static Analysis (PMD)</option>
            <option value="ai">Code Quality Review</option>
            <option value="hybrid">Grounded Hybrid</option>
          </select>

          <select
            className="filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="issues_desc">Most Issues</option>
            <option value="issues_asc">Fewest Issues</option>
          </select>

          <button
            type="button"
            className="btn-secondary"
            onClick={fetchHistory}
            id="refresh-history-btn"
          >
            <RotateCw size={13} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="table-card with-top-toolbar">
        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="spinner-blue" style={{ margin: '0 auto 0.75rem' }}></div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Loading historical review records...</p>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
            <History size={32} color="#656D76" style={{ margin: '0 auto 0.6rem' }} />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>No Review Records Found</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.825rem', marginTop: '0.2rem' }}>
              Execute a code review from the Code Input tab to persist results in the database.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }} id="history-items-list">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Review Date &amp; Time</th>
                  <th>File Name</th>
                  <th>Review Type</th>
                  <th>Total Issues</th>
                  <th>Quality Score</th>
                  <th>Execution Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((item) => {
                  const { score, grade } = computeHistoricalQualityScore(item.total_violations);

                  return (
                    <tr
                      key={item.id}
                      id={`history-row-${item.id}`}
                      className="table-row-interactive"
                      style={{ cursor: 'pointer' }}
                      onClick={() => onLoadPastAnalysis(item.id)}
                    >
                      <td className="mono-cell" style={{ whiteSpace: 'nowrap' }}>
                        {new Date(item.created_at).toLocaleString()}
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{item.id}</div>
                      </td>
                      <td style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}>
                        {item.filename}
                      </td>
                      <td>
                        <span className={`mode-badge ${item.mode}`}>
                          {formatModeName(item.mode)}
                        </span>
                      </td>
                      <td className="mono-cell" style={{ fontWeight: 600, color: item.total_violations > 0 ? 'var(--text-main)' : 'var(--status-success)' }}>
                        {item.total_violations} {item.total_violations === 1 ? 'issue' : 'issues'}
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span className={`grade-badge grade-${grade}`} style={{ width: '22px', height: '22px', fontSize: '0.73rem' }}>
                            {grade}
                          </span>
                          <span className="mono-cell" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                            {score}/100
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span className="sev-pill PASSED">Completed</span>
                          <span className="mono-cell" style={{ fontSize: '0.73rem' }}>
                            {item.execution_duration_ms} ms
                          </span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn-link-action"
                            onClick={() => onLoadPastAnalysis(item.id)}
                            title="Load review results in Dashboard"
                          >
                            <ExternalLink size={12} />
                            <span>View Results</span>
                          </button>

                          <button
                            id={`export-history-json-${item.id}`}
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '0.28rem 0.55rem', fontSize: '0.74rem' }}
                            onClick={(e) => handleExportJson(item.id, e)}
                            title="Download JSON report"
                          >
                            <Download size={12} />
                            <span>JSON</span>
                          </button>

                          <button
                            id={`export-history-csv-${item.id}`}
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '0.28rem 0.55rem', fontSize: '0.74rem' }}
                            onClick={(e) => handleExportCsv(item.id, e)}
                            title="Download CSV table"
                          >
                            <Download size={12} />
                            <span>CSV</span>
                          </button>

                          <button
                            id={`delete-history-${item.id}`}
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '0.28rem 0.5rem', color: 'var(--status-error)' }}
                            onClick={(e) => handleDelete(item.id, e)}
                            title="Delete record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
