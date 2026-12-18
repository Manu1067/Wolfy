import { useCallback, useEffect, useState } from 'react'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type CampusNotificationsPage,
} from '../api/authApi'

export function NotificationCenter({ accessToken }: { accessToken: string }) {
  const [data, setData] = useState<CampusNotificationsPage | null>(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await fetchNotifications(accessToken, page))
      setError('')
    } catch {
      setError('Could not load notifications. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [accessToken, page])

  useEffect(() => {
    void load()
  }, [load])

  const act = async (action: () => Promise<unknown>) => {
    try {
      await action()
      await load()
    } catch {
      setError('Could not update notifications.')
    }
  }

  return (
    <section className="dashboard-card" aria-labelledby="notifications-title">
      <h3 id="notifications-title">
        Notifications {data && data.unreadCount > 0 && <span className="status-pill">{data.unreadCount} unread</span>}
      </h3>
      {error && <p role="alert">{error}</p>}
      {loading && !data && <p className="dashboard-meta">Loading notifications…</p>}
      {data && data.items.length === 0 && <p className="dashboard-meta">You're all caught up.</p>}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
        {data?.items.map((n) => (
          <li key={n.id} style={{ opacity: n.read ? 0.7 : 1, borderBottom: '1px solid #EFEFEB', paddingBottom: 8 }}>
            <strong>{n.title}</strong> <small>({n.category.replace(/_/g, ' ').toLowerCase()})</small>
            <p style={{ margin: '4px 0' }}>{n.message}</p>
            <small>{new Date(n.createdAt).toLocaleString()}</small>
            {!n.read && (
              <button type="button" className="text-button" onClick={() => act(() => markNotificationRead(accessToken, n.id))}>
                Mark as read
              </button>
            )}
          </li>
        ))}
      </ul>
      {data && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <button type="button" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          {data.unreadCount > 0 && (
            <button type="button" onClick={() => act(() => markAllNotificationsRead(accessToken))}>Mark all as read</button>
          )}
        </div>
      )}
    </section>
  )
}
