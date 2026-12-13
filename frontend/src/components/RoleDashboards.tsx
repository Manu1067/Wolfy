import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Laptop,
  Loader2,
  LogOut,
  ShieldAlert,
  Trash2,
  UserRound,
} from 'lucide-react'
import {
  ApiRequestError,
  fetchActiveSessions,
  fetchCollegeAdminDashboard,
  fetchPlatformAdminDashboard,
  revokeSessionById,
  updateStudentCollegeVerification,
  updateStudentProfile,
  updateUserAccountStatus,
} from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import type {
  AccountStatus,
  AppView,
  CollegeAdminDashboardResponse,
  PlatformDashboardResponse,
  SessionView,
} from '../types/auth'
import { CollegeRegistrationWorkspace, PlatformCollegeManagement } from './CollegeWorkflowViews'
import { SwiggyConnectPanel, type PendingSwiggyCallback } from './SwiggyConnectPanel'

export function RoleDashboards({
  onNavigate,
  pendingSwiggyCallback = null,
  onSwiggyCallbackHandled = () => {},
}: {
  onNavigate: (view: AppView) => void
  pendingSwiggyCallback?: PendingSwiggyCallback | null
  onSwiggyCallbackHandled?: () => void
}) {
  const { user, accessToken, setUser, ensureFreshAccessToken, logout, logoutAll } = useAuthStore()

  const [sessions, setSessions] = useState<SessionView[]>([])
  const [collegeDashboard, setCollegeDashboard] = useState<CollegeAdminDashboardResponse | null>(null)
  const [platformDashboard, setPlatformDashboard] = useState<PlatformDashboardResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [editName, setEditName] = useState(user?.fullName ?? '')
  const [editPhone, setEditPhone] = useState(user?.phoneNumber ?? '')

  useEffect(() => {
    setEditName(user?.fullName ?? '')
    setEditPhone(user?.phoneNumber ?? '')
  }, [user])

  const loadRoleData = useCallback(async () => {
    if (!user || !accessToken) return
    setLoading(true)
    setErrorMessage(null)
    try {
      const token = await ensureFreshAccessToken()
      if (!token) {
        onNavigate('login')
        return
      }
      const activeSessions = await fetchActiveSessions(token)
      setSessions(activeSessions)

      if (user.role === 'COLLEGE_ADMIN' && user.college) {
        setCollegeDashboard(await fetchCollegeAdminDashboard(token))
      } else if (user.role === 'PLATFORM_ADMIN') {
        setPlatformDashboard(await fetchPlatformAdminDashboard(token))
      }
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : 'Unable to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [user, accessToken, ensureFreshAccessToken, onNavigate])

  useEffect(() => {
    void loadRoleData()
  }, [loadRoleData])

  if (!user || !accessToken) {
    return (
      <section className="dashboard-shell">
        <div className="dashboard-guard">
          <ShieldAlert size={36} />
          <h2>Sign In Required</h2>
          <p>This area is role-protected. Sign in to view your Wolfy account or administrator dashboard.</p>
          <div className="registration-success-actions">
            <button className="primary-action" type="button" onClick={() => onNavigate('login')}>
              Sign In
            </button>
            <button className="secondary-dark-action" type="button" onClick={() => onNavigate('home')}>
              Back to Home
            </button>
          </div>
        </div>
      </section>
    )
  }

  const handleStudentSave = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const updated = await updateStudentProfile(accessToken, {
        fullName: editName.trim(),
        phoneNumber: editPhone.trim(),
      })
      setUser(updated)
      setStatusMessage('Student profile updated.')
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : 'Failed to update profile.')
    }
  }

  const handleRevokeSession = async (sessionId: string) => {
    setErrorMessage(null)
    try {
      await revokeSessionById(accessToken, sessionId)
      setStatusMessage('Session revoked.')
      await loadRoleData()
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : 'Could not revoke session.')
    }
  }

  const handleToggleStudentVerification = async (collegeId: string, studentId: string, nextValue: boolean) => {
    setErrorMessage(null)
    try {
      await updateStudentCollegeVerification(accessToken, collegeId, studentId, nextValue)
      setStatusMessage('Student college verification updated.')
      await loadRoleData()
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : 'Failed to update student verification.')
    }
  }

  const handleUpdateUserStatus = async (userId: string, accountStatus: AccountStatus) => {
    setErrorMessage(null)
    try {
      await updateUserAccountStatus(accessToken, userId, accountStatus)
      setStatusMessage('User account status updated.')
      await loadRoleData()
    } catch (error) {
      setErrorMessage(error instanceof ApiRequestError ? error.message : 'Failed to update user status.')
    }
  }

  return (
    <section className="dashboard-shell">
      <div className="dashboard-header">
        <div>
          <button className="auth-back-link dark" type="button" onClick={() => onNavigate('home')}>
            <ArrowLeft size={16} /> Back to Wolfy Home
          </button>
          <span className="section-kicker">{user.role.replace('_', ' ')} PORTAL</span>
          <h1>Welcome, {user.fullName}</h1>
          <p>
            {user.email} · Account status: <b>{user.accountStatus}</b>
            {user.college ? ` · Campus: ${user.college.name} (${user.college.onboardingStatus} / ${user.college.serviceabilityStatus})` : ''}
          </p>
        </div>
        <div className="dashboard-header-actions">
          <button
            className="secondary-dark-action"
            type="button"
            onClick={() => {
              void logout().then(() => onNavigate('home'))
            }}
          >
            <LogOut size={16} /> Sign Out
          </button>
          <button
            className="primary-action"
            type="button"
            onClick={() => {
              void logoutAll().then(() => onNavigate('login'))
            }}
          >
            Sign Out All Devices
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}
      {statusMessage && (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{statusMessage}</span>
        </div>
      )}

      {loading && (
        <div className="dashboard-loading">
          <Loader2 size={20} className="spin" /> Loading account and role data...
        </div>
      )}

      {user.role === 'STUDENT' && (
        <div className="dashboard-stack">
          <div className="dashboard-grid">
            <article className="dashboard-card">
              <div className="card-heading">
                <UserRound size={19} />
                <h2>My Student Profile</h2>
              </div>
              <div className="status-pills">
                <span className={user.emailVerified ? 'status-pill ok' : 'status-pill warn'}>
                  Email {user.emailVerified ? 'Verified' : 'Unverified'}
                </span>
                <span className={user.collegeVerified ? 'status-pill ok' : 'status-pill neutral'}>
                  College Benefits {user.collegeVerified ? 'Verified' : 'Pending Campus Verification'}
                </span>
              </div>
              <p className="dashboard-meta">
                Student ID: <b>{user.studentIdCode ?? '—'}</b> · College:{' '}
                <b>{user.college?.name ?? '—'}</b> ({user.college?.onboardingStatus ?? 'PENDING_REVIEW'} ·{' '}
                {user.college?.serviceabilityStatus ?? 'UNSERVICED'})
              </p>
              <form className="auth-form" onSubmit={handleStudentSave}>
                <label className="auth-field">
                  <span>Full name</span>
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} />
                </label>
                <label className="auth-field">
                  <span>Phone number</span>
                  <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </label>
                <button className="primary-action" type="submit">
                  Save Profile
                </button>
              </form>
            </article>
          </div>

          <SwiggyConnectPanel
            accessToken={accessToken}
            pendingCallback={pendingSwiggyCallback}
            onCallbackHandled={onSwiggyCallbackHandled}
          />
        </div>
      )}

      {user.role === 'COLLEGE_ADMIN' && (
        <div className="dashboard-stack">
          <CollegeRegistrationWorkspace
            accessToken={accessToken}
            defaultAdminName={user.fullName}
            defaultAdminEmail={user.email}
            defaultAdminPhone={user.phoneNumber ?? ''}
            defaultDesignation={user.adminDesignation ?? 'College Administrator'}
            onChanged={() => void loadRoleData()}
          />

          {collegeDashboard && (
            <article className="dashboard-card">
              <div className="card-heading">
                <Building2 size={19} />
                <h2>
                  Assigned College Students ({collegeDashboard.totalStudents} enrolled ·{' '}
                  {collegeDashboard.collegeVerifiedStudents} verified)
                </h2>
              </div>
              {collegeDashboard.students.length === 0 ? (
                <p className="dashboard-meta">No students have registered for {collegeDashboard.college.name} yet.</p>
              ) : (
                <div className="table-scroll">
                  <table className="wolfy-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Student ID</th>
                        <th>Email Verified</th>
                        <th>College Verified</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {collegeDashboard.students.map((student) => (
                        <tr key={student.id}>
                          <td>
                            <b>{student.fullName}</b>
                            <div className="table-sub">{student.email}</div>
                          </td>
                          <td>{student.studentIdCode}</td>
                          <td>{student.emailVerified ? 'Yes' : 'No'}</td>
                          <td>{student.collegeVerified ? 'Verified' : 'Pending'}</td>
                          <td>
                            <button
                              className="secondary-dark-action small"
                              type="button"
                              onClick={() =>
                                void handleToggleStudentVerification(
                                  collegeDashboard.college.id,
                                  student.id,
                                  !student.collegeVerified,
                                )
                              }
                            >
                              <BadgeCheck size={14} /> {student.collegeVerified ? 'Revoke' : 'Verify Student'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          )}
        </div>
      )}

      {user.role === 'PLATFORM_ADMIN' && (
        <div className="dashboard-stack">
          <PlatformCollegeManagement accessToken={accessToken} onReviewed={() => void loadRoleData()} />

          {platformDashboard && (
            <article className="dashboard-card">
              <div className="card-heading">
                <UserRound size={19} />
                <h2>
                  Platform Users ({platformDashboard.totalStudents} Students · {platformDashboard.totalCollegeAdmins} College Admins)
                </h2>
              </div>
              <div className="table-scroll">
                <table className="wolfy-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {platformDashboard.users.map((account) => (
                      <tr key={account.id}>
                        <td>
                          <b>{account.fullName}</b>
                          <div className="table-sub">{account.email}</div>
                        </td>
                        <td>{account.role}</td>
                        <td>{account.accountStatus}</td>
                        <td>
                          {account.id !== user.id && (
                            <button
                              className="secondary-dark-action small"
                              type="button"
                              onClick={() =>
                                void handleUpdateUserStatus(
                                  account.id,
                                  account.accountStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED',
                                )
                              }
                            >
                              {account.accountStatus === 'SUSPENDED' ? 'Activate' : 'Suspend'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </div>
      )}

      <article className="dashboard-card sessions-card">
        <div className="card-heading">
          <Laptop size={19} />
          <h2>Active Sessions</h2>
        </div>
        {sessions.length === 0 ? (
          <p className="dashboard-meta">No active sessions found.</p>
        ) : (
          <div className="session-list">
            {sessions.map((session) => (
              <div className="session-row" key={session.id}>
                <div>
                  <strong>
                    {session.deviceLabel ?? 'Web Session'}{' '}
                    {session.current && <span className="status-pill ok">Current</span>}
                  </strong>
                  <p className="dashboard-meta">
                    IP: {session.ipAddress ?? '—'} · Last active:{' '}
                    {new Date(session.lastUsedAt).toLocaleString()}
                  </p>
                </div>
                {!session.current && (
                  <button
                    className="secondary-dark-action small"
                    type="button"
                    onClick={() => void handleRevokeSession(session.id)}
                  >
                    <Trash2 size={14} /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  )
}
