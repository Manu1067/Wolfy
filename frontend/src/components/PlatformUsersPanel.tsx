import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchPlatformUserSessions,
  fetchPlatformUsers,
  updatePlatformUserRole,
  updatePlatformUserStatus,
  type UserSessionSummary,
} from '../api/authApi'
import type { AccountStatus, UserProfile, UserRole } from '../types/auth'

interface Props {
  accessToken: string
  currentUserId: string
  colleges: Array<{ id: string; name: string }>
}

const ROLES: UserRole[] = ['STUDENT', 'COLLEGE_ADMIN', 'PLATFORM_ADMIN']

export function PlatformUsersPanel({ accessToken, currentUserId, colleges }: Props) {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [sessions, setSessions] = useState<{ user: string; items: UserSessionSummary[] } | null>(null)
  const [roleDraft, setRoleDraft] = useState<Record<string, { role: UserRole; collegeId: string }>>({})

  const load = useCallback(async () => {
    try {
      setUsers(await fetchPlatformUsers(accessToken))
    } catch {
      setMessage('Could not load users.')
    }
  }, [accessToken])

  useEffect(() => {
    void load()
  }, [load])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? users.filter((u) => `${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(q)) : users
  }, [users, query])

  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action()
      setMessage(done)
      await load()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Action failed.')
    }
  }

  return (
    <section className="dashboard-card" aria-labelledby="platform-users-title">
      <h3 id="platform-users-title">User management</h3>
      <label>
        Search users
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, email or role" />
      </label>
      {message && <p role="status">{message}</p>}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th align="left">User</th><th align="left">Role</th><th align="left">Status</th>
              <th align="left">Verified</th><th align="left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((u) => {
              const self = u.id === currentUserId
              const draft = roleDraft[u.id] ?? { role: u.role, collegeId: u.college?.id ?? '' }
              const needsCollege = draft.role !== 'PLATFORM_ADMIN' && !draft.collegeId
              const nextStatus: AccountStatus = u.accountStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED'
              return (
                <tr key={u.id}>
                  <td>{u.fullName}<br /><small>{u.email}</small></td>
                  <td>
                    <select
                      aria-label={`Role for ${u.email}`}
                      disabled={self}
                      value={draft.role}
                      onChange={(e) => setRoleDraft({ ...roleDraft, [u.id]: { ...draft, role: e.target.value as UserRole } })}
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                    </select>
                    {draft.role !== 'PLATFORM_ADMIN' && (
                      <select
                        aria-label={`College for ${u.email}`}
                        disabled={self}
                        value={draft.collegeId}
                        onChange={(e) => setRoleDraft({ ...roleDraft, [u.id]: { ...draft, collegeId: e.target.value } })}
                      >
                        <option value="">Select college</option>
                        {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    )}
                  </td>
                  <td>{u.accountStatus.replace('_', ' ')}</td>
                  <td>{u.emailVerified ? 'Email ✓' : 'Email –'} {u.collegeVerified ? 'College ✓' : ''}</td>
                  <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={self || draft.role === u.role && draft.collegeId === (u.college?.id ?? '') || needsCollege}
                      onClick={() => {
                        if (window.confirm(`Change ${u.email} to ${draft.role}?`)) {
                          void run(() => updatePlatformUserRole(accessToken, u.id, draft.role, draft.collegeId), 'Role updated.')
                        }
                      }}
                    >
                      Save role
                    </button>
                    <button
                      type="button"
                      disabled={self}
                      onClick={() => {
                        if (window.confirm(`${nextStatus === 'SUSPENDED' ? 'Suspend' : 'Reactivate'} ${u.email}?`)) {
                          void run(() => updatePlatformUserStatus(accessToken, u.id, nextStatus), 'Account status updated.')
                        }
                      }}
                    >
                      {nextStatus === 'SUSPENDED' ? 'Suspend' : 'Reactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void fetchPlatformUserSessions(accessToken, u.id)
                          .then((items) => setSessions({ user: u.email, items }))
                          .catch(() => setMessage('Could not load sessions.'))
                      }
                    >
                      Sessions
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {sessions && (
        <div>
          <h4>Active sessions for {sessions.user}</h4>
          {sessions.items.length === 0 && <p className="dashboard-meta">No active sessions.</p>}
          <ul>
            {sessions.items.map((s) => (
              <li key={s.id}>
                {s.deviceLabel} · {s.maskedIpAddress} · last used {s.lastUsedAt ? new Date(s.lastUsedAt).toLocaleString() : 'never'}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setSessions(null)}>Close</button>
        </div>
      )}
    </section>
  )
}
