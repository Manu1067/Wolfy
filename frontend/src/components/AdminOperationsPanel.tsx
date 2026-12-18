import { useCallback, useEffect, useState } from 'react'
import {
  fetchAdminNotifications,
  fetchGovernanceOverview,
  retryCollegeOutbox,
  type AdminNotificationsOverview,
  type PlatformGovernanceOverview,
} from '../api/authApi'

interface Props {
  accessToken: string
  collegeId?: string
}

const STATUS_TEXT: Record<string, string> = {
  SMTP_ACCEPTED: 'Accepted by mail server (not proof of inbox delivery)',
  IN_APP_ONLY: 'In-app only (email not configured)',
  FAILED: 'Failed, will retry',
  DEAD_LETTER: 'Failed permanently',
}

export function AdminOperationsPanel({ accessToken, collegeId }: Props) {
  const [gov, setGov] = useState<PlatformGovernanceOverview | null>(null)
  const [mail, setMail] = useState<AdminNotificationsOverview | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [m, g] = await Promise.all([
        fetchAdminNotifications(accessToken, collegeId),
        collegeId ? Promise.resolve(null) : fetchGovernanceOverview(accessToken),
      ])
      setMail(m)
      setGov(g)
      setError('')
    } catch {
      setError('Could not load admin operations data.')
    }
  }, [accessToken, collegeId])

  useEffect(() => {
    void load()
  }, [load])

  const kpis: Array<[string, number]> = gov
    ? [
        ['Colleges', gov.totalColleges],
        ['Pending', gov.pendingColleges],
        ['Verified', gov.verifiedColleges],
        ['Suspended', gov.suspendedColleges],
        ['Provider-serviceable', gov.serviceableColleges],
        ['Students', gov.registeredStudents],
        ['Verified students', gov.verifiedStudents],
        ['Confirmed orders', gov.confirmedCampusOrders],
        ['Delivered orders', gov.deliveredCampusOrders],
        ['Active batches', gov.activeDeliveryBatches],
      ]
    : []

  return (
    <section className="dashboard-card" aria-labelledby="admin-ops-title">
      <h3 id="admin-ops-title">{collegeId ? 'Notification status' : 'Platform overview and notifications'}</h3>
      {error && <p role="alert">{error}</p>}
      {kpis.length > 0 && (
        <div className="wolfy-kpi-row" style={{ flexWrap: 'wrap' }}>
          {kpis.map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      {mail && (
        <>
          <p className="dashboard-meta">
            Email: {mail.emailConfigured ? `configured (${mail.emailProvider})` : 'not configured'} · Mail server accepted:{' '}
            {mail.smtpAcceptedCount} · In-app only: {mail.inAppOnlyCount} · Pending or failed: {mail.pendingOrFailedCount}
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr><th align="left">Event</th><th align="left">Recipient</th><th align="left">Status</th><th align="left">Attempts</th></tr>
              </thead>
              <tbody>
                {mail.recentEvents.map((e) => (
                  <tr key={e.id}>
                    <td>{e.subject}</td>
                    <td>{e.maskedRecipientEmail}</td>
                    <td>{STATUS_TEXT[e.status] ?? e.status}{e.lastError ? ` – ${e.lastError}` : ''}</td>
                    <td>{e.attemptCount}/{e.maxAttempts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {collegeId && mail.pendingOrFailedCount > 0 && (
            <button type="button" onClick={() => retryCollegeOutbox(accessToken, collegeId).then(load).catch(() => setError('Retry failed.'))}>
              Retry failed notifications
            </button>
          )}
        </>
      )}
    </section>
  )
}
