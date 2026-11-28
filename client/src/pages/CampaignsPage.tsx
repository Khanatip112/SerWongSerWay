import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { Campaign, CampaignStatus, SubmissionHistoryItem } from '../types/index.js';
import { apiFetch } from '../api/client.js';
import Alert from '../components/Alert.js';

function getEffectiveStatus(campaign: Campaign): CampaignStatus {
  if (
    campaign.status === 'PUBLISHED' &&
    campaign.closesAt &&
    new Date(campaign.closesAt) <= new Date()
  ) {
    return 'CLOSED';
  }
  return campaign.status;
}

export const CampaignsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [accessError, setAccessError] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'surveys' | 'history'>('surveys');
  const [history, setHistory] = useState<SubmissionHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const isCreator = user?.role === 'CREATOR';

  useEffect(() => {
    const state = location.state as { accessError?: string } | null;
    if (state?.accessError) {
      setAccessError(state.accessError);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const fetchCampaigns = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/campaigns');
        if (res.ok) {
          const body = await res.json();
          const list: Campaign[] = (body.data || []).map((c: Campaign) => ({
            ...c,
            status: getEffectiveStatus(c),
          }));
          setCampaigns(
            isCreator ? list : list.filter((c) => getEffectiveStatus(c) === 'PUBLISHED')
          );
        } else {
          setError('Failed to load surveys.');
        }
      } catch {
        setError('Network error loading surveys.');
      } finally {
        setLoading(false);
      }
    };

    fetchCampaigns();
  }, [user, isCreator]);

  useEffect(() => {
    if (isCreator || !user) return;
    const fetchHistory = async () => {
      setHistoryLoading(true);
      setHistoryError('');
      try {
        const res = await apiFetch('/api/submissions/mine');
        if (res.ok) {
          const body = await res.json();
          setHistory(body.data || []);
        } else {
          const body = await res.json().catch(() => ({}));
          setHistoryError(body.error?.message || 'Failed to load submission history.');
        }
      } catch {
        setHistoryError('Network error loading submission history.');
      } finally {
        setHistoryLoading(false);
      }
    };

    fetchHistory();
  }, [user, isCreator]);

  const handleLifecycleAction = async (campaignId: string, action: 'publish' | 'close') => {
    setActionLoadingId(campaignId);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch(`/api/campaigns/${campaignId}/${action}`, {
        method: 'PATCH',
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error?.message || `Failed to ${action} survey.`);
        return;
      }
      const updatedStatus: CampaignStatus = body.data?.status ?? (action === 'publish' ? 'PUBLISHED' : 'CLOSED');
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: updatedStatus } : c))
      );
      setSuccessMsg(
        action === 'publish'
          ? 'Survey published and now open to respondents.'
          : 'Survey closed. New submissions are now disabled.'
      );
    } catch {
      setError(`Network error attempting to ${action} survey.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="container" style={{ width: '100%', boxSizing: 'border-box' }}>
      {accessError && (
        <Alert type="error" message={accessError} onClose={() => setAccessError('')} />
      )}
      {successMsg && (
        <Alert type="success" message={successMsg} onClose={() => setSuccessMsg('')} />
      )}

      {/* Tabs */}
      <div className="tabs">
        <div
          className={`tab-item ${activeTab === 'surveys' ? 'active' : ''}`}
          onClick={() => setActiveTab('surveys')}
        >
          {isCreator ? 'My Surveys' : 'All Open Surveys'} ({campaigns.length})
        </div>
        {!isCreator && (
          <div
            className={`tab-item ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            My Submissions ({history.length})
          </div>
        )}
        {isCreator && (
          <div
            className="tab-item"
            onClick={() => navigate('/campaigns/new')}
          >
            + Create Survey
          </div>
        )}
      </div>

      {/* Respondent Submission History Tab */}
      {!isCreator && activeTab === 'history' && (
        <div>
          {historyError && <Alert type="error" message={historyError} />}
          {historyLoading ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <div style={{ color: 'var(--color-text-muted)', fontSize: '1rem' }}>
                Loading your submission history...
              </div>
            </div>
          ) : history.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <h3 style={{ marginBottom: '0.5rem', color: 'var(--color-text-primary)' }}>
                No submissions yet
              </h3>
              <p style={{ color: 'var(--color-text-muted)' }}>
                You have not submitted any feedback yet.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {history.map((item) => (
                <div key={item.submissionId} className="card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      borderBottom: '1px solid var(--color-border-subtle)',
                      paddingBottom: '0.75rem',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        {item.campaignTitle}
                      </span>
                      <span
                        className={`badge ${
                          item.campaignStatus === 'PUBLISHED'
                            ? 'badge-published'
                            : item.campaignStatus === 'DRAFT'
                              ? 'badge-draft'
                              : 'badge-closed'
                        }`}
                      >
                        {item.campaignStatus}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                      Submitted:{' '}
                      {new Date(item.submittedAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    {item.answers.map((ans) => (
                      <div
                        key={ans.questionId}
                        style={{
                          padding: '0.65rem 0.9rem',
                          borderRadius: '6px',
                          backgroundColor: 'var(--color-bg-page)',
                          border: '1px solid var(--color-border-subtle)',
                        }}
                      >
                        <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '0.2rem' }}>
                          {ans.questionPrompt}
                        </div>
                        {ans.questionType === 'RATING_5' || ans.ratingValue !== null ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span style={{ fontWeight: 700, fontSize: '1.05rem' }}>{ans.ratingValue}</span>
                            <span style={{ color: '#eab308', fontSize: '1.05rem' }}>★</span>
                            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>/ 5</span>
                          </div>
                        ) : (
                          <div style={{ color: 'var(--color-text-primary)', fontSize: '0.95rem', whiteSpace: 'pre-wrap' }}>
                            {ans.formattedAnswer || ans.textValue || (
                              <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                                No response provided
                              </span>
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
      )}

      {/* Survey List Tab Content */}
      {(isCreator || activeTab === 'surveys') && (
        <>

      {/* Alert banner */}
      {error && <Alert type="error" message={error} />}

      {/* Loading State */}
      {loading && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <div style={{ color: 'var(--color-text-muted)', fontSize: '1rem' }}>
            Loading surveys...
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && campaigns.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <h3 style={{ marginBottom: '0.5rem', color: 'var(--color-text-primary)' }}>
            No surveys found
          </h3>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
            {isCreator
              ? "You haven't created any surveys yet. Click below to start your first one!"
              : 'There are no active surveys available for review at this moment.'}
          </p>
          {isCreator && (
            <Link to="/campaigns/new" className="btn-primary">
              Create Your First Survey
            </Link>
          )}
        </div>
      )}

      {/* Survey List */}
      {!loading && campaigns.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {campaigns.map((campaign) => {
            const status = getEffectiveStatus(campaign);
            const badgeClass =
              status === 'PUBLISHED'
                ? 'badge-published'
                : status === 'DRAFT'
                  ? 'badge-draft'
                  : 'badge-closed';

            return (
              <div
                key={campaign.id}
                className="card"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  transition: 'box-shadow 0.15s ease',
                }}
              >
                <div style={{ flex: '1 1 300px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
                    {isCreator ? (
                      <span
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 700,
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        {campaign.title}
                      </span>
                    ) : (
                      <Link
                        to={`/campaigns/${campaign.id}/respond`}
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 700,
                          color: 'var(--color-text-primary)',
                          textDecoration: 'none',
                        }}
                      >
                        {campaign.title}
                      </Link>
                    )}
                    <span className={`badge ${badgeClass}`}>
                      {status}
                    </span>
                    {campaign.hasSubmitted && (
                      <span
                        className="badge"
                        style={{
                          backgroundColor: '#f0fdf4',
                          color: 'var(--color-success)',
                          border: '1px solid #bbf7d0',
                        }}
                      >
                        ✓ Submitted
                      </span>
                    )}
                  </div>

                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                    {campaign.description}
                  </p>

                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    {campaign.questions?.length || 0} Questions
                    {isCreator && campaign._count?.submissions !== undefined && (
                      <span> • {campaign._count.submissions} Submissions</span>
                    )}
                    {campaign.creator?.fullName && (
                      <span> • By {campaign.creator.fullName}</span>
                    )}
                    {campaign.closesAt && (
                      <span>
                        {' '}
                        • Closes:{' '}
                        {new Date(campaign.closesAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {isCreator ? (
                    status === 'DRAFT' ? (
                      <>
                        <Link to={`/campaigns/${campaign.id}/edit`} className="btn-outline">
                          Edit Draft
                        </Link>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={actionLoadingId === campaign.id}
                          onClick={() => handleLifecycleAction(campaign.id, 'publish')}
                        >
                          {actionLoadingId === campaign.id ? 'Publishing...' : 'Publish Survey'}
                        </button>
                      </>
                    ) : status === 'PUBLISHED' ? (
                      <>
                        <Link to={`/campaigns/${campaign.id}/results`} className="btn-outline">
                          View Responses
                        </Link>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={actionLoadingId === campaign.id}
                          onClick={() => handleLifecycleAction(campaign.id, 'close')}
                        >
                          {actionLoadingId === campaign.id ? 'Closing...' : 'Close Survey'}
                        </button>
                      </>
                    ) : (
                      <Link to={`/campaigns/${campaign.id}/results`} className="btn-outline">
                        View Responses
                      </Link>
                    )
                  ) : campaign.hasSubmitted ? (
                    <Link to={`/campaigns/${campaign.id}/respond`} className="btn-outline">
                      View Responses
                    </Link>
                  ) : (
                    <Link to={`/campaigns/${campaign.id}/respond`} className="btn-primary">
                      Take Survey
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default CampaignsPage;
