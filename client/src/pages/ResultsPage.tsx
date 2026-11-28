import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert.js';
import { apiFetch } from '../api/client.js';
import { CampaignResults } from '../types/index.js';

export const ResultsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [results, setResults] = useState<CampaignResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [closing, setClosing] = useState(false);

  const [ratingFilter, setRatingFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchResults = useCallback(
    async (rating: string, q: string, initial = false) => {
      if (initial) {
        setLoading(true);
      } else {
        setFiltering(true);
      }
      setError('');
      try {
        const params = new URLSearchParams();
        if (rating) params.set('rating', rating);
        if (q.trim()) params.set('q', q.trim());
        const queryString = params.toString();
        const url = `/api/campaigns/${id}/results${queryString ? `?${queryString}` : ''}`;

        const res = await apiFetch(url);
        const body = await res.json();
        if (res.ok) {
          setResults(body.data);
        } else if (res.status === 403 || res.status === 404) {
          navigate('/campaigns', {
            replace: true,
            state: {
              accessError:
                body.error?.message ||
                'Access denied: only the survey owner can view these responses.',
            },
          });
          return;
        } else {
          setError(body.error?.message || 'Failed to load survey results.');
        }
      } catch {
        setError('Network error fetching results.');
      } finally {
        setLoading(false);
        setFiltering(false);
      }
    },
    [id, navigate]
  );

  useEffect(() => {
    fetchResults('', '', true);
  }, [fetchResults]);

  const handleRatingChange = (newRating: string) => {
    setRatingFilter(newRating);
    fetchResults(newRating, searchQuery);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchResults(ratingFilter, searchQuery);
  };

  const handleClearFilters = () => {
    setRatingFilter('');
    setSearchQuery('');
    fetchResults('', '');
  };

  const handleCloseSurvey = async () => {
    if (!id) return;
    setClosing(true);
    setActionError('');
    try {
      const res = await apiFetch(`/api/campaigns/${id}/close`, { method: 'PATCH' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(body.error?.message || 'Failed to close survey.');
        return;
      }
      setResults((prev) =>
        prev ? { ...prev, campaign: { ...prev.campaign, status: 'CLOSED' } } : prev
      );
    } catch {
      setActionError('Network error closing survey.');
    } finally {
      setClosing(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ width: '100%', maxWidth: '860px', boxSizing: 'border-box' }}>
        <div className="card" style={{ width: '100%', boxSizing: 'border-box', textAlign: 'center', padding: '3rem' }}>
          <div style={{ color: 'var(--color-text-muted)' }}>Loading results...</div>
        </div>
      </div>
    );
  }

  if (error || !results) {
    return (
      <div className="container" style={{ width: '100%', maxWidth: '860px', boxSizing: 'border-box' }}>
        <div className="card" style={{ width: '100%', boxSizing: 'border-box' }}>
          <Alert type="error" message={error || 'Unable to load results.'} />
          <Link to="/campaigns" className="btn-outline">
            ← Back to Surveys
          </Link>
        </div>
      </div>
    );
  }

  const { campaign, summary, submissions } = results;

  return (
    <div className="container results-card" style={{ width: '100%', maxWidth: '860px', boxSizing: 'border-box' }}>
      {/* Header */}
      <div
        style={{
          width: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1.5rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {campaign.title}
            </h1>
            <span
              className={`badge ${
                campaign.status === 'PUBLISHED' ? 'badge-published' : 'badge-closed'
              }`}
            >
              {campaign.status}
            </span>
          </div>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>
            Analytics and itemized respondent submissions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, alignItems: 'center' }}>
          {campaign.status === 'PUBLISHED' && (
            <button
              type="button"
              className="btn-outline"
              disabled={closing}
              onClick={handleCloseSurvey}
              style={{ whiteSpace: 'nowrap' }}
            >
              {closing ? 'Closing...' : 'Close Survey'}
            </button>
          )}
          <Link
            to="/campaigns"
            className="btn-outline"
            style={{ whiteSpace: 'nowrap' }}
          >
            ← Back to Surveys
          </Link>
        </div>
      </div>

      {actionError && (
        <Alert type="error" message={actionError} onClose={() => setActionError('')} />
      )}

      {/* KPI Summary Cards */}
      <div
        style={{
          width: '100%',
          boxSizing: 'border-box',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        <div
          className="card"
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid var(--color-border-subtle)',
            borderLeft: '4px solid var(--color-brand-pastel)',
          }}
        >
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
            Total Submissions
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-text-primary)', marginTop: '0.25rem' }}>
            {summary.totalSubmissions}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
            Verified unique respondents
          </div>
        </div>

        <div
          className="card"
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid var(--color-border-subtle)',
            borderLeft: '4px solid #f4c2c7',
          }}
        >
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
            Average Star Rating
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-text-primary)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {summary.averageRating > 0 ? `${summary.averageRating} / 5` : 'N/A'}
            <span style={{ fontSize: '1.25rem', color: '#eab308' }}>★</span>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
            Across all rating questions
          </div>
        </div>
      </div>

      {/* Filter & Search Bar (FR-09) */}
      <form
        onSubmit={handleSearchSubmit}
        className="card"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          marginBottom: '1.5rem',
          backgroundColor: '#ffffff',
          border: '1px solid var(--color-border-subtle)',
        }}
      >
        <select
          aria-label="Filter by rating"
          value={ratingFilter}
          onChange={(e) => handleRatingChange(e.target.value)}
          style={{
            padding: '0.5rem 0.75rem',
            borderRadius: '6px',
            border: '1px solid var(--color-border-subtle)',
            backgroundColor: ratingFilter ? 'var(--color-brand-pastel)' : '#ffffff',
            color: 'var(--color-text-primary)',
            fontSize: '0.9rem',
          }}
        >
          <option value="">All Ratings</option>
          <option value="5">5 Stars</option>
          <option value="4">4 Stars</option>
          <option value="3">3 Stars</option>
          <option value="2">2 Stars</option>
          <option value="1">1 Star</option>
        </select>

        <input
          type="text"
          aria-label="Search feedback comments"
          placeholder="Search feedback comments..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: '1 1 220px',
            padding: '0.5rem 0.75rem',
            borderRadius: '6px',
            border: '1px solid var(--color-border-subtle)',
            color: 'var(--color-text-primary)',
            fontSize: '0.9rem',
          }}
        />

        <button type="submit" className="btn-primary" disabled={filtering}>
          {filtering ? 'Filtering...' : 'Search'}
        </button>

        {(ratingFilter || searchQuery) && (
          <button type="button" className="btn-outline" onClick={handleClearFilters}>
            Clear Filters
          </button>
        )}
      </form>

      {/* Submissions Section */}
      <div style={{ width: '100%', boxSizing: 'border-box' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--color-text-primary)' }}>
          Individual Submissions ({submissions.length})
        </h2>

        {submissions.length === 0 ? (
          <div className="card" style={{ width: '100%', boxSizing: 'border-box', textAlign: 'center', padding: '3rem' }}>
            <p style={{ color: 'var(--color-text-muted)', marginBottom: ratingFilter || searchQuery ? '1rem' : 0 }}>
              {ratingFilter || searchQuery
                ? 'No submissions match the selected filters.'
                : 'No feedback submissions received yet for this survey.'}
            </p>
            {(ratingFilter || searchQuery) && (
              <button type="button" className="btn-outline" onClick={handleClearFilters}>
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {submissions.map((sub, idx) => (
              <div key={sub.id || idx} className="card" style={{ width: '100%', boxSizing: 'border-box' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '1px solid var(--color-border-subtle)',
                    paddingBottom: '0.75rem',
                    marginBottom: '1rem',
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text-primary)' }}>
                      {sub.respondentName}
                    </span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                      (Verified Respondent)
                    </span>
                  </div>
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                    {new Date(sub.submittedAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {sub.answers.map((ans, aIdx) => (
                    <div
                      key={aIdx}
                      style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '6px',
                        backgroundColor: 'var(--color-bg-page)',
                        border: '1px solid var(--color-border-subtle)',
                      }}
                    >
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '0.25rem' }}>
                        {ans.questionPrompt}
                      </div>

                      {ans.type === 'RATING_5' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                            {ans.ratingValue}
                          </span>
                          <span style={{ color: '#eab308', fontSize: '1.1rem' }}>★</span>
                          <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>/ 5</span>
                        </div>
                      ) : (
                        <div style={{ color: 'var(--color-text-primary)', fontSize: '0.95rem', whiteSpace: 'pre-wrap' }}>
                          {ans.formattedAnswer || ans.textValue || (
                            <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>No response provided</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ResultsPage;
