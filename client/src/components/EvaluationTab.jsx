import React, { useState, useEffect } from 'react';
import {
  Play,
  RotateCw,
  UploadCloud,
  CheckCircle2,
  Award,
  Database
} from 'lucide-react';

export default function EvaluationTab({ apiBaseUrl = 'http://localhost:5000/api' }) {
  const [evalData, setEvalData] = useState(null);
  const [fixtures, setFixtures] = useState([]);
  const [customFixtures, setCustomFixtures] = useState(null);
  const [humanSummary, setHumanSummary] = useState(null);
  const [isRunningBench, setIsRunningBench] = useState(false);
  const [consistencyResult, setConsistencyResult] = useState(null);
  const [isRunningConsistency, setIsRunningConsistency] = useState(false);
  const [importContent, setImportContent] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMessage, setImportMessage] = useState(null);

  const formatPercent = (val) => {
    if (typeof val === 'number' && !Number.isNaN(val)) {
      return `${(val * 100).toFixed(1)}%`;
    }
    return val || 'Not evaluated';
  };

  useEffect(() => {
    fetch(`${apiBaseUrl}/evaluation/fixtures`)
      .then((res) => res.json())
      .then((data) => setFixtures(data.fixtures || []))
      .catch((err) => console.error('Error fetching fixtures:', err));

    fetch(`${apiBaseUrl}/evaluation/human`)
      .then((res) => res.json())
      .then((data) => setHumanSummary(data))
      .catch((err) => console.error('Error fetching human summary:', err));
  }, [apiBaseUrl]);

  const handleRunBenchmark = async () => {
    setIsRunningBench(true);
    try {
      const storedKey = localStorage.getItem('ai_api_key') || '';
      const storedProvider = localStorage.getItem('ai_provider') || 'gemini';
      const storedModel =
        localStorage.getItem('ai_model') ||
        (storedProvider === 'openai'
          ? 'gpt-4o'
          : storedProvider === 'groq'
            ? 'llama-3.3-70b-versatile'
            : 'gemini-2.0-flash');
      const storedTemp = parseFloat(localStorage.getItem('ai_temperature') || '0.0');

      const res = await fetch(`${apiBaseUrl}/evaluation/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': storedKey,
          'x-ai-provider': storedProvider
        },
        body: JSON.stringify({
          aiOptions: {
            provider: storedProvider,
            model: storedModel,
            temperature: storedTemp
          },
          customFixtures: customFixtures
        })
      });

      const data = await res.json();
      if (data.success) {
        setEvalData(data);
      } else {
        alert(`Evaluation error: ${data.error || 'Failed to complete benchmark'}`);
      }
    } catch (err) {
      alert(`Benchmark execution failed: ${err.message}`);
    } finally {
      setIsRunningBench(false);
    }
  };

  const handleRunConsistency = async () => {
    setIsRunningConsistency(true);
    try {
      const storedKey = localStorage.getItem('ai_api_key') || '';
      const storedProvider = localStorage.getItem('ai_provider') || 'gemini';
      const storedModel =
        localStorage.getItem('ai_model') ||
        (storedProvider === 'openai'
          ? 'gpt-4o'
          : storedProvider === 'groq'
            ? 'llama-3.3-70b-versatile'
            : 'gemini-2.0-flash');
      const sampleCode = `package samples;
public class GodOrderManager {
    public static class OrderData {
        public String id; public double total;
    }
    public void process(OrderData o) {
        if (o.total > 100) { o.total *= 0.9; }
    }
}`;

      const res = await fetch(`${apiBaseUrl}/evaluation/consistency`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': storedKey,
          'x-ai-provider': storedProvider
        },
        body: JSON.stringify({
          sourceCode: sampleCode,
          iterations: 3,
          aiOptions: {
            provider: storedProvider,
            model: storedModel,
            temperature: 0.0
          }
        })
      });

      const data = await res.json();
      if (data.success) {
        setConsistencyResult(data);
      } else {
        alert(`Consistency error: ${data.error}`);
      }
    } catch (err) {
      alert(`Consistency experiment failed: ${err.message}`);
    } finally {
      setIsRunningConsistency(false);
    }
  };

  const handleImportDataset = async () => {
    try {
      const trimmed = importContent.trim();
      const detectedFormat = trimmed.startsWith('[') || trimmed.startsWith('{') ? 'json' : 'csv';

      const res = await fetch(`${apiBaseUrl}/evaluation/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: importContent, format: detectedFormat })
      });

      const data = await res.json();
      if (data.success) {
        const imported = data.fixtures || [];
        setCustomFixtures(imported);
        setFixtures(
          imported.map((f) => ({
            ...f,
            groundTruthSmellsCount: Array.isArray(f.groundTruthSmells) ? f.groundTruthSmells.length : 0
          }))
        );
        setImportMessage(`Imported ${data.sampleCount} custom benchmark samples (${detectedFormat.toUpperCase()}).`);
        setShowImportModal(false);
      } else {
        alert(data.error);
      }
    } catch (err) {
      alert(`Import failed: ${err.message}`);
    }
  };

  const renderMetricCell = (analysisObj, metricKey, isPercent = true) => {
    if (!analysisObj) return '—';
    if (analysisObj.status === 'SKIPPED') {
      return <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>API Key Required</span>;
    }
    const val = analysisObj.metrics?.[metricKey];
    if (isPercent) return formatPercent(val);
    return val ?? 'Not evaluated';
  };

  return (
    <div id="research-evaluation-view" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Section 1: Comparative Empirical Evaluation Header & Benchmark Table */}
      <div className="panel-card" id="benchmark-control-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingBottom: '1rem',
            marginBottom: '1rem',
            borderBottom: '1px solid var(--border-subtle)'
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Comparative Empirical Evaluation: Static vs. AI-Based vs. Grounded Hybrid
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.825rem', marginTop: '0.2rem' }}>
              Measures Precision, Recall, F1 Score, Detection Accuracy, False Positive Rate (FPR), and Processing Time against annotated ground-truth Java datasets.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              id="import-dataset-button"
              type="button"
              className="btn-secondary"
              onClick={() => setShowImportModal(true)}
            >
              <UploadCloud size={15} />
              <span>Import Dataset (JSON/CSV)</span>
            </button>

            <button
              id="run-benchmark-evaluation-btn"
              type="button"
              className="btn-primary"
              style={{ width: 'auto' }}
              onClick={handleRunBenchmark}
              disabled={isRunningBench}
            >
              {isRunningBench ? (
                <>
                  <div className="spinner"></div>
                  <span>Running Benchmark Suite...</span>
                </>
              ) : (
                <>
                  <Play size={14} />
                  <span>Execute Comparative Benchmark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {importMessage && (
          <div
            style={{
              padding: '0.6rem 0.9rem',
              backgroundColor: 'var(--status-success-bg)',
              color: 'var(--status-success)',
              borderRadius: 'var(--radius-sm)',
              marginBottom: '1rem',
              border: '1px solid var(--status-success-border)',
              fontSize: '0.8125rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            <CheckCircle2 size={15} />
            <span>{importMessage}</span>
          </div>
        )}

        {/* Comparative Evaluation Table */}
        <div style={{ overflowX: 'auto' }} id="comparative-metrics-table-wrapper">
          <table className="benchmark-table" id="research-metrics-table">
            <thead>
              <tr>
                <th>Review Paradigm</th>
                <th>Dataset Samples</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1 Score</th>
                <th>Detection Accuracy</th>
                <th>False Positive Rate (FPR)</th>
                <th>Processing Time (Avg)</th>
              </tr>
            </thead>
            <tbody>
              {/* Row 1: Static Analysis (PMD 7) */}
              <tr>
                <td>
                  <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>Static Analysis (PMD 7)</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>Deterministic syntax &amp; metric rules</div>
                </td>
                <td className="mono-cell">{evalData?.staticAnalysis?.totalSamples ?? fixtures.length}</td>
                <td className="mono-cell" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {evalData ? renderMetricCell(evalData.staticAnalysis, 'precision', true) : '—'}
                </td>
                <td className="mono-cell" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {evalData ? renderMetricCell(evalData.staticAnalysis, 'recall', true) : '—'}
                </td>
                <td className="mono-cell" style={{ fontWeight: 700, color: 'var(--primary-blue)' }}>
                  {evalData ? renderMetricCell(evalData.staticAnalysis, 'f1Score', false) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData ? renderMetricCell(evalData.staticAnalysis, 'accuracy', true) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData ? renderMetricCell(evalData.staticAnalysis, 'falsePositiveRate', true) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData?.staticAnalysis?.averageRuntimeMs ? `${evalData.staticAnalysis.averageRuntimeMs} ms` : '—'}
                </td>
              </tr>

              {/* Row 2: AI-Based Review */}
              <tr>
                <td>
                  <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>AI-Based Review (LLM)</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>Contextual design &amp; semantic reasoning</div>
                </td>
                <td className="mono-cell">{evalData?.aiAnalysis?.totalSamples ?? fixtures.length}</td>
                <td className="mono-cell" style={{ fontWeight: 600 }}>
                  {evalData ? renderMetricCell(evalData.aiAnalysis, 'precision', true) : '—'}
                </td>
                <td className="mono-cell" style={{ fontWeight: 600 }}>
                  {evalData ? renderMetricCell(evalData.aiAnalysis, 'recall', true) : '—'}
                </td>
                <td className="mono-cell" style={{ fontWeight: 700, color: 'var(--primary-blue)' }}>
                  {evalData ? renderMetricCell(evalData.aiAnalysis, 'f1Score', false) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData ? renderMetricCell(evalData.aiAnalysis, 'accuracy', true) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData ? renderMetricCell(evalData.aiAnalysis, 'falsePositiveRate', true) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData?.aiAnalysis?.averageRuntimeMs ? `${evalData.aiAnalysis.averageRuntimeMs} ms` : '—'}
                </td>
              </tr>

              {/* Row 3: Grounded Hybrid Review */}
              <tr style={{ backgroundColor: 'var(--bg-selected)' }}>
                <td>
                  <div style={{ fontWeight: 600, color: 'var(--primary-blue)' }}>Grounded Hybrid Review</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>PMD verification + grounded LLM synthesis</div>
                </td>
                <td className="mono-cell">{evalData?.hybridAnalysis?.totalSamples ?? fixtures.length}</td>
                <td className="mono-cell" style={{ fontWeight: 600 }}>
                  {evalData ? renderMetricCell(evalData.hybridAnalysis, 'precision', true) : '—'}
                </td>
                <td className="mono-cell" style={{ fontWeight: 600 }}>
                  {evalData ? renderMetricCell(evalData.hybridAnalysis, 'recall', true) : '—'}
                </td>
                <td className="mono-cell" style={{ fontWeight: 700, color: 'var(--status-success)' }}>
                  {evalData ? renderMetricCell(evalData.hybridAnalysis, 'f1Score', false) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData ? renderMetricCell(evalData.hybridAnalysis, 'accuracy', true) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData ? renderMetricCell(evalData.hybridAnalysis, 'falsePositiveRate', true) : '—'}
                </td>
                <td className="mono-cell">
                  {evalData?.hybridAnalysis?.averageRuntimeMs ? `${evalData.hybridAnalysis.averageRuntimeMs} ms` : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {!evalData && (
          <div style={{ marginTop: '0.85rem', fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
            Click <strong>Execute Comparative Benchmark</strong> above to run live evaluation across all active benchmark samples.
          </div>
        )}

        {/* Per-Sample Confusion Matrix Breakdown when evaluated */}
        {evalData?.staticAnalysis?.reports && evalData.staticAnalysis.reports.length > 0 && (
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
            <div className="section-label">Per-Sample Confusion Matrix Breakdown (Static PMD Baseline)</div>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fixture File</th>
                    <th>Ground-Truth Smells</th>
                    <th>Detected Issues</th>
                    <th>True Positives (TP)</th>
                    <th>False Positives (FP)</th>
                    <th>False Negatives (FN)</th>
                    <th>Execution Time</th>
                  </tr>
                </thead>
                <tbody>
                  {evalData.staticAnalysis.reports.map((rep) => (
                    <tr key={rep.fixtureName}>
                      <td className="mono-cell" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                        {rep.fixtureName}
                      </td>
                      <td className="mono-cell">{rep.expectedSmells ?? 0}</td>
                      <td className="mono-cell">{rep.detectedFindings ?? 0}</td>
                      <td className="mono-cell" style={{ color: 'var(--status-success)', fontWeight: 600 }}>
                        {rep.truePositives ?? 0}
                      </td>
                      <td className="mono-cell" style={{ color: rep.falsePositives > 0 ? 'var(--status-error)' : 'var(--text-secondary)' }}>
                        {rep.falsePositives ?? 0}
                      </td>
                      <td className="mono-cell" style={{ color: rep.falseNegatives > 0 ? 'var(--status-warning)' : 'var(--text-secondary)' }}>
                        {rep.falseNegatives ?? 0}
                      </td>
                      <td className="mono-cell">{rep.runtimeMs ?? 0} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Determinism Experiment & Human Qualitative Evaluation */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem' }}>
        {/* Run-to-Run Determinism Card */}
        <div className="panel-card" id="consistency-experiment-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Run-to-Run Determinism Experiment (T = 0.0)
              </h3>
              <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                Pairwise Jaccard similarity across 3 identical invocations
              </p>
            </div>
            <button
              id="run-consistency-experiment-btn"
              type="button"
              className="btn-secondary"
              onClick={handleRunConsistency}
              disabled={isRunningConsistency}
            >
              <RotateCw size={13} />
              <span>{isRunningConsistency ? 'Measuring...' : 'Test Stability'}</span>
            </button>
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginBottom: '0.9rem', lineHeight: 1.5 }}>
            Quantifies finding signature stability across repeated LLM runs at zero sampling temperature (Klishevich et al., 2025).
          </p>

          {consistencyResult ? (
            <div
              style={{
                backgroundColor: 'var(--bg-secondary)',
                padding: '0.85rem 1rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', fontWeight: 500 }}>
                  Mean Jaccard Agreement:
                </span>
                <span style={{ color: 'var(--status-success)', fontWeight: 700, fontSize: '1rem', fontFamily: 'var(--font-mono)' }}>
                  {consistencyResult.consistencyPercentage}
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
                <strong>Finding:</strong> {consistencyResult.researchFinding}
              </div>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: 'var(--bg-secondary)',
                padding: '0.85rem 1rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)'
              }}
            >
              Click <strong>Test Stability</strong> to execute a 3-iteration determinism test at Temperature = 0.
            </div>
          )}
        </div>

        {/* Human Qualitative Evaluation Card */}
        <div className="panel-card" id="human-evaluation-summary-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
                Human Qualitative Assessment
              </h3>
              <p style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>
                Peer-reviewer ratings on a 5-point Likert scale
              </p>
            </div>
            <Award size={18} color="#0969DA" />
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginBottom: '0.9rem', lineHeight: 1.5 }}>
            Aggregates human evaluator scores for explanation clarity, refactoring actionability, and defect correctness.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem', textAlign: 'center' }}>
            <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>CLARITY</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.2rem', fontFamily: 'var(--font-mono)' }}>
                {humanSummary?.averageClarity ?? 'N/A'}
              </div>
            </div>

            <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>ACTIONABILITY</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.2rem', fontFamily: 'var(--font-mono)' }}>
                {humanSummary?.averageActionability ?? 'N/A'}
              </div>
            </div>

            <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '0.65rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 600 }}>CORRECTNESS</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.2rem', fontFamily: 'var(--font-mono)' }}>
                {humanSummary?.averageCorrectness ?? 'N/A'}
              </div>
            </div>
          </div>

          <div style={{ marginTop: '0.65rem', fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: 'right' }}>
            Total Recorded Evaluations: <strong>{humanSummary?.totalEvaluations || 0}</strong>
          </div>
        </div>
      </div>

      {/* Section 3: Evaluation Datasets & Ground-Truth Reference Table */}
      <div className="table-card" id="benchmark-fixtures-overview">
        <div style={{ padding: '0.9rem 1.15rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Database size={15} color="#0969DA" />
            <h3 style={{ fontSize: '0.925rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Evaluation Datasets &amp; Ground-Truth Benchmark Fixtures (MLCQ-Aligned)
            </h3>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            {fixtures.length} benchmark files loaded
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Sample ID</th>
                <th>Java Source File</th>
                <th>Classification</th>
                <th>Annotated Smells</th>
                <th>Target Quality Defects &amp; Ground-Truth Rules</th>
              </tr>
            </thead>
            <tbody>
              {fixtures.map((f) => (
                <tr key={f.id}>
                  <td className="mono-cell">{f.id}</td>
                  <td className="mono-cell" style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {f.name}
                  </td>
                  <td>
                    <span className={`sev-pill ${f.expectedLabel === 'CLEAN' ? 'PASSED' : 'MAJOR'}`}>
                      {f.expectedLabel}
                    </span>
                  </td>
                  <td className="mono-cell">{f.groundTruthSmellsCount}</td>
                  <td>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                      {f.description}
                    </div>
                    {Array.isArray(f.groundTruthSmells) && f.groundTruthSmells.length > 0 && (
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {f.groundTruthSmells.map((s, idx) => (
                          <span key={idx} className="source-tag" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem' }}>
                            {s.type} (L{s.line})
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dataset Import Modal */}
      {showImportModal && (
        <div className="modal-overlay" id="dataset-import-modal">
          <div className="modal-dialog">
            <h3 className="modal-title" style={{ marginBottom: '0.35rem' }}>Import Benchmark Dataset</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginBottom: '0.9rem' }}>
              Paste a JSON array or CSV dataset conforming to the MLCQ benchmark schema:
            </p>
            <textarea
              id="dataset-import-textarea"
              className="search-input"
              style={{
                width: '100%',
                height: '180px',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                marginBottom: '1rem',
                resize: 'vertical'
              }}
              placeholder='[ { "name": "Sample.java", "codeSnippet": "public class Foo {}", "groundTruthSmells": [{"type": "LongMethod", "line": 5}] } ]'
              value={importContent}
              onChange={(e) => setImportContent(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="button" className="btn-secondary" onClick={() => setShowImportModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={handleImportDataset}>
                Validate &amp; Load Dataset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
