import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Search,
  ChevronDown,
  ChevronRight,
  FileCode,
  Star
} from 'lucide-react';

/**
 * Maps internal severity (CRITICAL, HIGH, MEDIUM, LOW, INFO)
 * to enterprise severity tiers (Critical, Major, Minor).
 */
function getEnterpriseSeverity(rawSev) {
  const s = (rawSev || 'MEDIUM').toUpperCase();
  if (s === 'CRITICAL') return { tier: 'CRITICAL', label: 'Critical', raw: s };
  if (s === 'HIGH' || s === 'MEDIUM') return { tier: 'MAJOR', label: 'Major', raw: s };
  return { tier: 'MINOR', label: 'Minor', raw: s };
}

/**
 * Computes deterministic software quality, complexity, and maintainability metrics
 * from the analyzed Java source code and detected violations.
 */
function computeSoftwareQualityMetrics(sourceCode, findings) {
  const code = sourceCode || '';
  const lines = code ? code.split('\n') : [];
  const totalLoc = lines.length;

  let codeLines = 0;
  let commentLines = 0;
  let methodCount = 0;
  let branchCount = 0;
  let maxIndentDepth = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('*/')) {
      commentLines++;
      continue;
    }
    codeLines++;

    // Count leading spaces for nesting approximation
    const leadingSpaces = rawLine.match(/^(\s*)/)?.[1]?.replace(/\t/g, '    ').length || 0;
    const indentLevel = Math.floor(leadingSpaces / 4);
    if (indentLevel > maxIndentDepth) maxIndentDepth = indentLevel;

    // Method signature approximation
    if (/(?:public|protected|private|static|\s)+[\w<>[\]]+\s+\w+\s*\([^)]*\)\s*(?:throws\s+[\w,\s]+)?\{/.test(trimmed)) {
      methodCount++;
    }

    // Control-flow branching points
    const matches = trimmed.match(/\b(if|for|while|case|catch)\b|&&|\|\||\?/g);
    if (matches) branchCount += matches.length;
  }

  const cyclomaticComplexity = Math.max(1, methodCount + branchCount);
  const avgComplexityPerMethod = methodCount > 0 ? (cyclomaticComplexity / methodCount).toFixed(1) : cyclomaticComplexity;

  let critical = 0;
  let major = 0;
  let minor = 0;
  let high = 0;
  let medium = 0;
  let low = 0;
  let info = 0;

  findings.forEach((f) => {
    const raw = (f.severity || 'MEDIUM').toUpperCase();
    if (raw === 'CRITICAL') {
      critical++;
    } else if (raw === 'HIGH') {
      major++;
      high++;
    } else if (raw === 'MEDIUM') {
      major++;
      medium++;
    } else if (raw === 'LOW') {
      minor++;
      low++;
    } else {
      minor++;
      info++;
    }
  });

  // Technical debt remediation effort in minutes
  const debtMinutes = critical * 30 + high * 15 + medium * 10 + low * 5 + info * 2;

  // Quality score (0-100)
  const penalty = critical * 18 + high * 10 + medium * 6 + low * 2 + info * 1;
  const qualityScore = Math.max(0, Math.min(100, 100 - penalty));

  // Maintainability Index (0-100) combining complexity, LOC, and defect density
  const complexityPenalty = Math.max(0, (cyclomaticComplexity - 5) * 1.2);
  const maintainabilityIndex = Math.max(10, Math.min(100, Math.round(qualityScore - complexityPenalty * 0.4)));

  let grade = 'A';
  if (qualityScore < 50) grade = 'E';
  else if (qualityScore < 65) grade = 'D';
  else if (qualityScore < 80) grade = 'C';
  else if (qualityScore < 90) grade = 'B';

  const qualityGatePassed = critical === 0 && qualityScore >= 70;

  return {
    totalLoc,
    codeLines,
    commentLines,
    methodCount: Math.max(1, methodCount),
    cyclomaticComplexity,
    avgComplexityPerMethod,
    maxNestingDepth: Math.max(0, maxIndentDepth - 2),
    critical,
    major,
    minor,
    high,
    medium,
    low,
    info,
    debtMinutes,
    qualityScore,
    maintainabilityIndex,
    grade,
    qualityGatePassed
  };
}

export default function Dashboard({ analysisResult, onRateFinding, onExportJson, onExportCsv }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedSource, setSelectedSource] = useState('ALL');
  const [expandedRows, setExpandedRows] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  const findings = useMemo(() => analysisResult?.findings || [], [analysisResult]);

  const metrics = useMemo(
    () => computeSoftwareQualityMetrics(analysisResult?.sourceCode, findings),
    [analysisResult?.sourceCode, findings]
  );

  const categories = useMemo(() => {
    const set = new Set();
    findings.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return Array.from(set);
  }, [findings]);

  const smellSummary = useMemo(() => {
    const byRule = {};
    let hybrid = 0;
    let staticOnly = 0;
    let aiOnly = 0;

    findings.forEach((f) => {
      const rule = f.rule || 'CodeSmell';
      byRule[rule] = (byRule[rule] || 0) + 1;

      if (f.source === 'HYBRID_CONFIRMED') hybrid++;
      else if (f.source === 'STATIC_ONLY') staticOnly++;
      else if (f.source === 'AI_ONLY') aiOnly++;
    });

    const topRules = Object.entries(byRule)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return { topRules, hybrid, staticOnly, aiOnly };
  }, [findings]);

  const filteredFindings = useMemo(() => {
    return findings.filter((f) => {
      const matchesSearch =
        searchTerm === '' ||
        (f.rule && f.rule.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (f.message && f.message.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (f.category && f.category.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (f.id && f.id.toLowerCase().includes(searchTerm.toLowerCase()));

      const sevTier = getEnterpriseSeverity(f.severity).tier;
      const matchesSeverity =
        selectedSeverity === 'ALL' ||
        sevTier === selectedSeverity ||
        (f.severity || '').toUpperCase() === selectedSeverity;

      const matchesCategory = selectedCategory === 'ALL' || f.category === selectedCategory;
      const matchesSource = selectedSource === 'ALL' || f.source === selectedSource;

      return matchesSearch && matchesSeverity && matchesCategory && matchesSource;
    });
  }, [findings, searchTerm, selectedSeverity, selectedCategory, selectedSource]);

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyCode = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!analysisResult) {
    return (
      <div className="panel-card" style={{ textAlign: 'center', padding: '3.5rem 2rem' }} id="empty-dashboard-placeholder">
        <FileCode size={36} color="#656D76" style={{ margin: '0 auto 0.75rem' }} />
        <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.35rem', color: 'var(--text-main)' }}>
          No Code Review Results Loaded
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', maxWidth: '480px', margin: '0 auto' }}>
          Open the <strong>Code Input</strong> tab, enter or upload a Java file, and click <strong>Run Code Review</strong> to generate quality metrics and issue diagnostics.
        </p>
      </div>
    );
  }

  const modeDisplay =
    analysisResult.mode === 'hybrid'
      ? 'Grounded Hybrid Review'
      : analysisResult.mode === 'ai'
        ? 'Code Quality Review'
        : 'Static Analysis (PMD 7)';

  return (
    <div id="results-dashboard-view">
      {/* Top Report Header Bar */}
      <div className="dashboard-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-main)' }}>
                {analysisResult.fileName || 'SubmittedCode.java'}
              </h2>
              <span className={`sev-pill ${metrics.qualityGatePassed ? 'PASSED' : 'CRITICAL'}`}>
                Quality Gate: {metrics.qualityGatePassed ? 'Passed' : 'Failed'}
              </span>
              <span className="source-tag">{modeDisplay}</span>
            </div>
            <div style={{ fontSize: '0.775rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
              Report ID: <span className="mono-cell">{analysisResult.id || 'session'}</span> &bull; Analyzed in{' '}
              <strong>{analysisResult.executionDurationMs || 0} ms</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            id="export-json-button"
            type="button"
            className="btn-secondary"
            onClick={onExportJson}
            title="Export analysis report as JSON"
          >
            <Download size={14} />
            <span>Export JSON</span>
          </button>
          <button
            id="export-csv-button"
            type="button"
            className="btn-secondary"
            onClick={onExportCsv}
            title="Export findings table as CSV"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 5 Top KPI Summary Cards */}
      <div className="kpi-row" id="dashboard-kpi-summary">
        {/* 1. Overall Code Quality Score */}
        <div className="kpi-card" id="kpi-quality-score">
          <div className="kpi-header">
            <span>Code Quality Score</span>
            <span className={`grade-badge grade-${metrics.grade}`} title={`Maintainability Grade ${metrics.grade}`}>
              {metrics.grade}
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{metrics.qualityScore}</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>/ 100</span>
          </div>
          <div className="kpi-subtext">
            {metrics.qualityGatePassed ? 'Meets quality threshold (>= 70)' : 'Below quality threshold'}
          </div>
        </div>

        {/* 2. Total Issues Detected */}
        <div className="kpi-card" id="kpi-total-issues">
          <div className="kpi-header">
            <span>Total Issues Detected</span>
            <AlertTriangle size={15} color="#656D76" />
          </div>
          <div className="kpi-value">{analysisResult.totalViolations ?? findings.length}</div>
          <div className="kpi-subtext">
            Across {metrics.totalLoc} lines of source code
          </div>
        </div>

        {/* 3. Critical Issues */}
        <div className="kpi-card" id="kpi-critical-issues">
          <div className="kpi-header">
            <span>Critical Issues</span>
            <span className="sev-pill CRITICAL">Critical</span>
          </div>
          <div className="kpi-value" style={{ color: metrics.critical > 0 ? 'var(--status-error)' : 'var(--text-main)' }}>
            {metrics.critical}
          </div>
          <div className="kpi-subtext">Severe defects &amp; resource leaks</div>
        </div>

        {/* 4. Major Issues */}
        <div className="kpi-card" id="kpi-major-issues">
          <div className="kpi-header">
            <span>Major Issues</span>
            <span className="sev-pill MAJOR">Major</span>
          </div>
          <div className="kpi-value" style={{ color: metrics.major > 0 ? 'var(--status-major)' : 'var(--text-main)' }}>
            {metrics.major}
          </div>
          <div className="kpi-subtext">
            High ({metrics.high}) &bull; Medium ({metrics.medium})
          </div>
        </div>

        {/* 5. Minor Issues */}
        <div className="kpi-card" id="kpi-minor-issues">
          <div className="kpi-header">
            <span>Minor Issues</span>
            <span className="sev-pill MINOR">Minor</span>
          </div>
          <div className="kpi-value" style={{ color: metrics.minor > 0 ? 'var(--primary-blue)' : 'var(--text-main)' }}>
            {metrics.minor}
          </div>
          <div className="kpi-subtext">
            Low ({metrics.low}) &bull; Info ({metrics.info})
          </div>
        </div>
      </div>

      {/* 3 Structured Engineering Panels: Complexity, Maintainability, Detected Code Smells */}
      <div className="quality-panels-grid">
        {/* Panel 1: Code Complexity Metrics */}
        <div className="panel-card" id="panel-complexity-metrics">
          <div className="section-label">Code Complexity Metrics</div>
          <div className="metric-list">
            <div className="metric-item">
              <span className="metric-item-label">Cyclomatic Complexity (Est.)</span>
              <span className="metric-item-value">{metrics.cyclomaticComplexity}</span>
            </div>
            <div className="metric-item">
              <span className="metric-item-label">Avg. Complexity / Method</span>
              <span className="metric-item-value">{metrics.avgComplexityPerMethod}</span>
            </div>
            <div className="metric-item">
              <span className="metric-item-label">Max Control-Flow Nesting</span>
              <span className="metric-item-value">{metrics.maxNestingDepth} levels</span>
            </div>
            <div className="metric-item">
              <span className="metric-item-label">Source Lines / Methods</span>
              <span className="metric-item-value">
                {metrics.codeLines} NCSS / {metrics.methodCount} {metrics.methodCount === 1 ? 'method' : 'methods'}
              </span>
            </div>
          </div>
        </div>

        {/* Panel 2: Maintainability Metrics */}
        <div className="panel-card" id="panel-maintainability-metrics">
          <div className="section-label">Maintainability Metrics</div>
          <div className="metric-list">
            <div className="metric-item">
              <span className="metric-item-label">Maintainability Index</span>
              <span className="metric-item-value">{metrics.maintainabilityIndex} / 100</span>
            </div>
            <div style={{ marginBottom: '0.25rem' }}>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${metrics.maintainabilityIndex}%`,
                    backgroundColor:
                      metrics.maintainabilityIndex >= 80
                        ? 'var(--status-success)'
                        : metrics.maintainabilityIndex >= 60
                          ? 'var(--status-warning)'
                          : 'var(--status-error)'
                  }}
                />
              </div>
            </div>
            <div className="metric-item">
              <span className="metric-item-label">Technical Debt (Est. Effort)</span>
              <span className="metric-item-value">{metrics.debtMinutes} mins</span>
            </div>
            <div className="metric-item">
              <span className="metric-item-label">Issue Density</span>
              <span className="metric-item-value">
                {metrics.codeLines > 0 ? ((findings.length / metrics.codeLines) * 100).toFixed(1) : '0.0'} per 100 LOC
              </span>
            </div>
          </div>
        </div>

        {/* Panel 3: Detected Code Smells & Attribution */}
        <div className="panel-card" id="panel-code-smells">
          <div className="section-label">Detected Code Smells &amp; Attribution</div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
            <span className="source-tag STATIC_ONLY">Static (PMD): {smellSummary.staticOnly}</span>
            <span className="source-tag HYBRID_CONFIRMED">Hybrid Verified: {smellSummary.hybrid}</span>
            <span className="source-tag AI_ONLY">Design Review: {smellSummary.aiOnly}</span>
          </div>

          {smellSummary.topRules.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--status-success)', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.75rem' }}>
              <CheckCircle2 size={15} />
              <span>No code smells or rule violations detected.</span>
            </div>
          ) : (
            <div className="metric-list">
              {smellSummary.topRules.map(([ruleName, count]) => (
                <div className="metric-item" key={ruleName}>
                  <span className="metric-item-label" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.775rem', color: 'var(--text-main)' }}>
                    {ruleName}
                  </span>
                  <span className="metric-item-value">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Executive Summary Note if available */}
      {analysisResult.summary && (
        <div
          id="analysis-summary-banner"
          className="panel-card"
          style={{ marginBottom: '1rem', borderLeft: '3px solid var(--primary-blue)', padding: '0.9rem 1.15rem' }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
            Analysis Summary
          </div>
          <p style={{ color: 'var(--text-main)', fontSize: '0.85rem', lineHeight: 1.55 }}>
            {analysisResult.summary}
          </p>
        </div>
      )}

      {/* Filter & Search Toolbar attached to Issue Table */}
      <div className="filters-bar" id="dashboard-filter-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '220px' }}>
          <Search size={15} color="#656D76" />
          <input
            id="filter-search-input"
            type="text"
            className="search-input"
            style={{ width: '100%', maxWidth: '360px' }}
            placeholder="Filter issues by ID, rule, or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <select
            id="filter-severity-select"
            className="filter-select"
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="MAJOR">Major (High / Medium)</option>
            <option value="MINOR">Minor (Low / Info)</option>
          </select>

          <select
            id="filter-category-select"
            className="filter-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            id="filter-source-select"
            className="filter-select"
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
          >
            <option value="ALL">All Sources</option>
            <option value="HYBRID_CONFIRMED">Hybrid Verified</option>
            <option value="STATIC_ONLY">Static (PMD)</option>
            <option value="AI_ONLY">Code Quality Review</option>
          </select>
        </div>
      </div>

      {/* Detailed Issue Table */}
      <div className="table-card with-top-toolbar" id="findings-cards-list">
        {filteredFindings.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
            <CheckCircle2 size={28} color="#1A7F37" style={{ margin: '0 auto 0.5rem' }} />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
              No Issues Match Current Filter
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.825rem', marginTop: '0.2rem' }}>
              Zero code quality violations found for the selected filter criteria.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" id="detailed-issues-table">
              <thead>
                <tr>
                  <th style={{ width: '34px' }}></th>
                  <th>Issue ID</th>
                  <th>Rule Name</th>
                  <th>Severity</th>
                  <th>File Name</th>
                  <th>Line</th>
                  <th>Description</th>
                  <th>Suggested Fix</th>
                </tr>
              </thead>
              <tbody>
                {filteredFindings.map((finding, idx) => {
                  const isExpanded = Boolean(expandedRows[finding.id]);
                  const sevInfo = getEnterpriseSeverity(finding.severity);
                  const hasCodeDiff = Boolean(finding.originalSnippet || finding.snippet || finding.proposedSnippet);

                  return (
                    <React.Fragment key={finding.id}>
                      <tr
                        className="table-row-interactive"
                        id={`finding-card-${finding.id}`}
                        onClick={() => toggleRow(finding.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <td style={{ paddingRight: 0, color: 'var(--text-secondary)' }}>
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </td>
                        <td className="mono-cell" style={{ whiteSpace: 'nowrap' }}>
                          #{idx + 1}
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{finding.id}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-main)' }}>
                            {finding.rule}
                          </div>
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{finding.category}</span>
                            <span className={`source-tag ${finding.source}`}>
                              {finding.source === 'HYBRID_CONFIRMED'
                                ? 'Hybrid'
                                : finding.source === 'STATIC_ONLY'
                                  ? 'PMD 7'
                                  : 'Quality Review'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`sev-pill ${sevInfo.tier}`} title={`Raw severity: ${sevInfo.raw}`}>
                            {sevInfo.label}
                          </span>
                        </td>
                        <td className="mono-cell" style={{ whiteSpace: 'nowrap' }}>
                          {analysisResult.fileName || 'SubmittedCode.java'}
                        </td>
                        <td className="mono-cell" style={{ whiteSpace: 'nowrap' }}>
                          L{finding.line}
                          {finding.endLine && finding.endLine !== finding.line ? `-${finding.endLine}` : ''}
                        </td>
                        <td style={{ maxWidth: '320px', lineHeight: 1.45 }}>
                          <div>{finding.message}</div>
                          {finding.whyItMatters && (
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                              <strong>Impact:</strong> {finding.whyItMatters}
                            </div>
                          )}
                        </td>
                        <td style={{ maxWidth: '300px', lineHeight: 1.45 }}>
                          <div style={{ color: 'var(--text-main)' }}>{finding.suggestedFix || 'Refactor to comply with rule.'}</div>
                          <div
                            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.45rem', flexWrap: 'wrap' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {hasCodeDiff && (
                              <button
                                type="button"
                                className="btn-link-action"
                                onClick={() => toggleRow(finding.id)}
                              >
                                {isExpanded ? 'Hide Code Diff' : 'View Code Diff'}
                              </button>
                            )}
                            <button
                              id={`rate-finding-btn-${finding.id}`}
                              type="button"
                              className="btn-secondary"
                              style={{ padding: '0.22rem 0.55rem', fontSize: '0.73rem' }}
                              onClick={() => onRateFinding(finding)}
                              title="Rate explanation clarity and actionability"
                            >
                              <Star size={12} color="#BF8700" />
                              <span>Evaluate</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Details & Code Diff Drawer */}
                      {isExpanded && (
                        <tr id={`finding-body-${finding.id}`}>
                          <td colSpan={8} style={{ padding: 0 }}>
                            <div className="issue-detail-drawer">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
                                  Diagnostic Evidence &amp; Refactoring Preview ({finding.rule} at Line {finding.line})
                                </div>
                                {finding.expectedBenefit && (
                                  <div style={{ fontSize: '0.775rem', color: 'var(--status-success)' }}>
                                    <strong>Expected Benefit:</strong> {finding.expectedBenefit}
                                  </div>
                                )}
                              </div>

                              {hasCodeDiff && (
                                <div className="diff-container">
                                  <div className="diff-pane">
                                    <div className="diff-pane-header original">
                                      <span>Original Source (Line {finding.line})</span>
                                    </div>
                                    <pre className="diff-code">
                                      {finding.originalSnippet || finding.snippet || '// Source snippet not available'}
                                    </pre>
                                  </div>

                                  <div className="diff-pane">
                                    <div className="diff-pane-header proposed">
                                      <span>Suggested Refactoring</span>
                                      {finding.proposedSnippet && (
                                        <button
                                          id={`copy-fix-btn-${finding.id}`}
                                          type="button"
                                          className="btn-secondary"
                                          style={{ padding: '0.15rem 0.5rem', fontSize: '0.7rem' }}
                                          onClick={() => handleCopyCode(finding.id, finding.proposedSnippet)}
                                        >
                                          <Copy size={11} />
                                          <span>{copiedId === finding.id ? 'Copied' : 'Copy Code'}</span>
                                        </button>
                                      )}
                                    </div>
                                    <pre className="diff-code">
                                      {finding.proposedSnippet ||
                                        '// Run Grounded Hybrid Review or Code Quality Review with an API key to generate concrete code fixes.'}
                                    </pre>
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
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
