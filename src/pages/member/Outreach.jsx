import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { Button, Pill } from '../../components/ui.jsx';
import { formatDate } from '../../lib/format.js';

const CONSENT_VERSION = 'cloutlabs-outreach-v1';

function OutreachError({ error, onRetry }) {
  return (
    <div className="score-error" role="alert">
      <p>{error}</p>
      <Button className="line sm" onClick={onRetry}>Retry</Button>
    </div>
  );
}

export default function CreatorOutreach() {
  const [summary, setSummary] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const nextSummary = await api('/agent/summary');
      const nextLeads = await api('/agent/leads');
      setSummary(nextSummary);
      setLeads(nextLeads.leads || []);
    } catch (err) {
      setError(err.code === 'OUTREACH_UNAVAILABLE'
        ? 'Brand outreach is not connected yet. Please contact the CloutLabs team.'
        : err.message || 'Could not load brand outreach.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (path, options) => {
    setBusy(true);
    setActionError('');
    try {
      await api(path, options);
      await load();
    } catch (err) {
      setActionError(err.message || 'Could not update your outreach settings.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !summary) {
    return <section className="score-page"><div className="score-skeleton" aria-busy="true" aria-label="Loading brand outreach"><div /><div /><div /></div></section>;
  }

  if (error && !summary) {
    return <section className="score-page"><OutreachError error={error} onRetry={load} /></section>;
  }

  if (!summary) return null;

  const consentGiven = Boolean(summary.consent_at);
  const paused = summary.agent_state === 'paused';
  const statusLabel = !consentGiven ? 'Consent needed' : paused ? 'Paused' : summary.agent_state.replace(/_/g, ' ');

  return (
    <section className="score-page" aria-labelledby="outreach-heading">
      <header className="score-header">
        <div>
          <h1 id="outreach-heading">Brand outreach</h1>
          <p>Discover brands that fit your creator profile and manage interest from your dashboard.</p>
        </div>
        <Pill tone={!consentGiven || paused ? 'wait' : 'ok'}>{statusLabel}</Pill>
      </header>

      {error && <OutreachError error={error} onRetry={load} />}
      {actionError && <p className="db-error" role="alert">{actionError}</p>}

      <section className="score-card" aria-labelledby="outreach-consent-heading">
        <h2 id="outreach-consent-heading">Your permission</h2>
        <p>
          If you opt in, CloutLabs may use your creator profile details (such as your name, niche,
          location, social handles, audience size and public portfolio links) to identify suitable
          brands and contact them on your behalf. You can withdraw permission at any time.
        </p>
        {consentGiven ? (
          <div className="flex flex-wrap gap-3">
            <Button className="line sm" loading={busy} onClick={() => act('/agent/consent', { method: 'PUT', body: { given: false } })}>
              Withdraw permission
            </Button>
            <Button
              className="line sm"
              loading={busy}
              onClick={() => act(paused ? '/agent/resume' : '/agent/pause', { method: 'POST', body: {} })}
            >
              {paused ? 'Resume outreach' : 'Pause outreach'}
            </Button>
          </div>
        ) : (
          <Button
            className="primary sm"
            loading={busy}
            onClick={() => act('/agent/consent', { method: 'PUT', body: { given: true, version: CONSENT_VERSION } })}
          >
            Give permission and start
          </Button>
        )}
      </section>

      <div className="db-stat-grid" aria-label="Brand outreach summary">
        <div className="db-stat"><span>Brands contacted</span><strong>{summary.brands_contacted ?? 0}</strong></div>
        <div className="db-stat"><span>Brand replies</span><strong>{summary.replies ?? 0}</strong></div>
        <div className="db-stat"><span>New leads</span><strong>{summary.new_leads ?? 0}</strong></div>
      </div>

      {summary.locked && (
        <p className="db-fallback" role="status">
          Brand details are hidden while your account is locked. Your leads remain here, and you can still confirm your availability.
        </p>
      )}

      <section className="score-card" aria-labelledby="outreach-leads-heading">
        <div className="score-card-heading">
          <div><h2 id="outreach-leads-heading">Brand leads</h2><p>Review and respond to interest from brands.</p></div>
          <Button className="line sm" loading={loading} onClick={load}>Refresh</Button>
        </div>
        {leads.length ? (
          <ul className="score-reviews">
            {leads.map((lead) => (
              <li key={lead.id}>
                <div>
                  <strong>{lead.brand_name || 'A brand is interested'}</strong>
                  {lead.interest && <span>{lead.interest.replace(/_/g, ' ')}</span>}
                </div>
                <p>{lead.summary || (lead.masked ? 'Brand details are currently hidden.' : 'A brand lead is ready for your review.')}</p>
                <div className="flex flex-wrap gap-3">
                  {lead.category && <Pill tone="off">{lead.category}</Pill>}
                  {lead.city && <Pill tone="off">{lead.city}</Pill>}
                  <Pill tone={lead.status === 'confirmed_available' ? 'ok' : 'wait'}>{lead.status.replace(/_/g, ' ')}</Pill>
                </div>
                {lead.created_at && <time dateTime={lead.created_at}>{formatDate(lead.created_at)}</time>}
                {lead.status === 'new' && (
                  <Button
                    className="line sm"
                    loading={busy}
                    onClick={() => act(`/agent/leads/${encodeURIComponent(lead.id)}/confirm`, { method: 'POST', body: {} })}
                  >
                    I'm available
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="score-muted">{consentGiven ? "No brand leads yet. We'll show them here when a brand replies." : 'Give permission to start receiving suitable brand outreach.'}</p>
        )}
      </section>
    </section>
  );
}
