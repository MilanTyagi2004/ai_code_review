import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';

export default function HumanEvalModal({ finding, analysisId, isOpen, onClose, apiBaseUrl = 'http://localhost:5000/api' }) {
  const [clarity, setClarity] = useState(4);
  const [actionability, setActionability] = useState(4);
  const [correctness, setCorrectness] = useState(4);
  const [comments, setComments] = useState('');
  const [role] = useState('Software Engineer / Researcher');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen || !finding) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await fetch(`${apiBaseUrl}/evaluation/human`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisId: analysisId || 'ad_hoc',
          findingId: finding.id,
          clarityRating: clarity,
          actionabilityRating: actionability,
          correctnessRating: correctness,
          comments,
          evaluatorRole: role
        })
      });
      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 1000);
    } catch (err) {
      alert(`Submission failed: ${err.message}`);
    }
  };

  const renderStars = (currentVal, setter) => {
    return (
      <div className="rating-group">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className={`star-btn ${star <= currentVal ? 'active' : ''}`}
            onClick={() => setter(star)}
          >
            ★
          </button>
        ))}
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginLeft: '0.4rem', fontFamily: 'var(--font-mono)' }}>
          {currentVal} / 5
        </span>
      </div>
    );
  };

  return (
    <div className="modal-overlay" id="human-eval-modal-overlay">
      <div className="modal-dialog" id="human-eval-dialog">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 className="modal-title">Human Qualitative Evaluation</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
              Rule: <strong style={{ fontFamily: 'var(--font-mono)' }}>{finding.rule}</strong> (Line {finding.line})
            </p>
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

        {submitted ? (
          <div style={{ textAlign: 'center', padding: '1.75rem' }}>
            <CheckCircle2 size={32} color="#1A7F37" style={{ margin: '0 auto 0.6rem' }} />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Evaluation Recorded</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.825rem', marginTop: '0.2rem' }}>
              Your qualitative rating has been saved to the research evaluation database.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="section-label" style={{ marginBottom: '0.2rem', display: 'block' }}>Explanation Clarity</label>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                How clear and technically accurate is the explanation of why this issue matters?
              </p>
              {renderStars(clarity, setClarity)}
            </div>

            <div>
              <label className="section-label" style={{ marginBottom: '0.2rem', display: 'block' }}>Refactoring Actionability</label>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                Can an engineer directly apply the suggested fix or proposed code snippet?
              </p>
              {renderStars(actionability, setActionability)}
            </div>

            <div>
              <label className="section-label" style={{ marginBottom: '0.2rem', display: 'block' }}>Finding Correctness</label>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                Is this a genuine software quality defect rather than a false positive?
              </p>
              {renderStars(correctness, setCorrectness)}
            </div>

            <div>
              <label className="section-label" style={{ display: 'block' }}>Reviewer Notes (Optional)</label>
              <textarea
                className="search-input"
                style={{ width: '100%', height: '68px', resize: 'none' }}
                placeholder="Notes on diagnostic accuracy or refactoring quality..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.35rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)' }}>
              <button type="button" className="btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" style={{ width: 'auto' }}>
                Submit Evaluation
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
