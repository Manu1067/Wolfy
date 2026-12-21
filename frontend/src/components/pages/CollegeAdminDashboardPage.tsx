import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  Lock,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react'
import {
  ApiRequestError,
  fetchCollegeAdminDashboard,
  updateStudentCollegeVerification,
} from '../../api/authApi'
import { useAuthStore } from '../../store/authStore'
import { useWolfyStore } from '../../store/wolfyStore'
import type { CollegeAdminDashboardResponse } from '../../types/auth'
import type { RouteView } from '../../types/app'
import { RoleDashboards } from '../RoleDashboards'
import { ApprovalBadge } from '../ui/StatusBadge'

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'

export function CollegeAdminDashboardPage({
  onNavigate,
}: {
  onNavigate: (view: RouteView) => void
}) {
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const colleges = useWolfyStore((s) => s.colleges)
  const verificationRequests = useWolfyStore((s) => s.verificationRequests)
  const users = useWolfyStore((s) => s.users)
  const decideStudentVerification = useWolfyStore((s) => s.decideStudentVerification)

  const backendUser = useAuthStore((s) => s.user)
  const accessToken = useAuthStore((s) => s.accessToken)
  const ensureFreshAccessToken = useAuthStore((s) => s.ensureFreshAccessToken)

  const isBackendCollegeAdmin = backendUser?.role === 'COLLEGE_ADMIN'
  const isDemoCollegeAdmin = demoUser?.role === 'COLLEGE_ADMIN'
  const isAuthorized = isBackendCollegeAdmin || isDemoCollegeAdmin

  const [tab, setTab] = useState<'verifications' | 'students' | 'operations'>('verifications')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')

  // Live backend state (used only when logged in via Spring Boot as COLLEGE_ADMIN)
  const [liveDashboard, setLiveDashboard] = useState<CollegeAdminDashboardResponse | null>(null)
  const [liveLoading, setLiveLoading] = useState(false)
  const [liveError, setLiveError] = useState<string | null>(null)
  const [liveBusyId, setLiveBusyId] = useState<string | null>(null)

  const loadLiveDashboard = useCallback(async () => {
    if (!isBackendCollegeAdmin || !accessToken) return
    setLiveLoading(true)
    setLiveError(null)
    try {
      const freshToken = (await ensureFreshAccessToken()) ?? accessToken
      const data = await fetchCollegeAdminDashboard(freshToken)
      setLiveDashboard(data)
    } catch (err) {
      setLiveError(
        err instanceof ApiRequestError ? err.message : 'Unable to load college admin records.',
      )
    } finally {
      setLiveLoading(false)
    }
  }, [accessToken, ensureFreshAccessToken, isBackendCollegeAdmin])

  useEffect(() => {
    if (isBackendCollegeAdmin) {
      void loadLiveDashboard()
    }
  }, [isBackendCollegeAdmin, loadLiveDashboard])

  const handleLiveVerify = async (studentId: string, verify: boolean) => {
    if (!liveDashboard || !accessToken) return
    setLiveBusyId(studentId)
    setLiveError(null)
    try {
      const freshToken = (await ensureFreshAccessToken()) ?? accessToken
      await updateStudentCollegeVerification(
        freshToken,
        liveDashboard.college.id,
        studentId,
        verify,
      )
      await loadLiveDashboard()
    } catch (err) {
      setLiveError(
        err instanceof ApiRequestError ? err.message : 'Failed to update student verification.',
      )
    } finally {
      setLiveBusyId(null)
    }
  }

  // Strictly college-scoped demo data
  const assignedCollege = useMemo(() => {
    if (!isDemoCollegeAdmin || !demoUser?.collegeId) return null
    return colleges.find((c) => c.id === demoUser.collegeId) ?? null
  }, [colleges, demoUser?.collegeId, isDemoCollegeAdmin])

  const scopedRequests = useMemo(() => {
    if (!isDemoCollegeAdmin || !demoUser?.collegeId) return []
    return verificationRequests.filter((r) => r.collegeId === demoUser.collegeId)
  }, [demoUser?.collegeId, isDemoCollegeAdmin, verificationRequests])

  const scopedStudents = useMemo(() => {
    if (!isDemoCollegeAdmin || !demoUser?.collegeId) return []
    return users.filter((u) => u.role === 'STUDENT' && u.collegeId === demoUser.collegeId)
  }, [demoUser?.collegeId, isDemoCollegeAdmin, users])

  const filteredDemoRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return scopedRequests.filter((req) => {
      if (statusFilter !== 'ALL' && req.status !== statusFilter) return false
      if (!q) return true
      return (
        req.studentName.toLowerCase().includes(q) ||
        req.email.toLowerCase().includes(q) ||
        req.studentIdCode.toLowerCase().includes(q) ||
        req.department.toLowerCase().includes(q)
      )
    })
  }, [scopedRequests, searchQuery, statusFilter])

  const filteredLiveStudents = useMemo(() => {
    if (!liveDashboard) return []
    const q = searchQuery.trim().toLowerCase()
    return liveDashboard.students.filter((student) => {
      if (statusFilter === 'PENDING' && student.collegeVerified) return false
      if (statusFilter === 'APPROVED' && !student.collegeVerified) return false
      if (statusFilter === 'REJECTED') return false
      if (!q) return true
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q) ||
        (student.studentIdCode ?? '').toLowerCase().includes(q)
      )
    })
  }, [liveDashboard, searchQuery, statusFilter])

  if (!isAuthorized) {
    return (
      <div className="wolfy-page">
        <div className="mx-auto max-w-xl rounded-[20px] border border-[#EAE2D8] bg-white p-8 text-center shadow-[0_8px_28px_rgba(23,35,61,0.06)]">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#FC8019]">
            <Lock className="h-7 w-7" />
          </div>
          <span className="wolfy-kicker mx-auto">
            <ShieldAlert className="h-3.5 w-3.5" /> College Administrator Access Only
          </span>
          <h1 className="wolfy-page-title mt-3">Dedicated College Admin Dashboard</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            This portal is restricted strictly to authorized College Administrators managing their own campus&apos;s student identity verification. Students and external roles cannot access college verification controls.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="wolfy-btn-primary"
            >
              Sign In as College Admin
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="wolfy-btn-secondary"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Stats calculation (live backend or college-scoped demo)
  const pendingCount = isBackendCollegeAdmin
    ? (liveDashboard?.students.filter((s) => !s.collegeVerified).length ?? 0)
    : scopedRequests.filter((r) => r.status === 'PENDING').length
  const verifiedCount = isBackendCollegeAdmin
    ? (liveDashboard?.collegeVerifiedStudents ?? 0)
    : scopedRequests.filter((r) => r.status === 'APPROVED').length
  const rejectedCount = isBackendCollegeAdmin
    ? 0
    : scopedRequests.filter((r) => r.status === 'REJECTED').length
  const totalEnrolled = isBackendCollegeAdmin
    ? (liveDashboard?.totalStudents ?? 0)
    : Math.max(assignedCollege?.registeredStudents ?? 0, scopedStudents.length)

  const collegeTitle = isBackendCollegeAdmin
    ? liveDashboard?.college.name ?? backendUser?.college?.name ?? 'Assigned Campus'
    : assignedCollege?.name ?? 'Assigned Campus'

  const collegeLocationLabel = isBackendCollegeAdmin
    ? [liveDashboard?.college.city, liveDashboard?.college.state].filter(Boolean).join(', ') ||
      liveDashboard?.college.campusCode ||
      ''
    : assignedCollege
      ? `${assignedCollege.city}, ${assignedCollege.state} · ${assignedCollege.campusCode}`
      : ''

  return (
    <div className="wolfy-page">
      {/* Header */}
      <div className="wolfy-page-header">
        <div className="min-w-0 flex-1">
          <span className="wolfy-kicker">
            <Building2 className="h-3.5 w-3.5" /> Campus-Scoped Administration
          </span>
          <h1 className="wolfy-page-title mt-1.5">{collegeTitle} — College Admin Portal</h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify student identities and manage campus records strictly for{' '}
            <strong className="text-[#17233D]">{collegeTitle}</strong>
            {collegeLocationLabel ? ` (${collegeLocationLabel})` : ''}. Platform-wide controls remain isolated in the Platform Admin Console.
          </p>
        </div>
        {assignedCollege && (
          <div className="flex shrink-0 flex-col items-start gap-1.5 rounded-2xl border border-[#ECE6DE] bg-[#FFF9F3] px-4 py-3 sm:items-end">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Campus Registration
            </span>
            <ApprovalBadge status={assignedCollege.approvalStatus} />
          </div>
        )}
      </div>

      {/* Verification KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: 'Pending Verification',
            value: String(pendingCount),
            sub: 'Awaiting campus check',
            icon: Clock,
          },
          {
            label: 'Verified Students',
            value: verifiedCount.toLocaleString('en-IN'),
            sub: 'Eligible for campus perks',
            icon: BadgeCheck,
          },
          {
            label: 'Rejected Requests',
            value: String(rejectedCount),
            sub: 'Declined / invalid IDs',
            icon: XCircle,
          },
          {
            label: 'College Students',
            value: totalEnrolled.toLocaleString('en-IN'),
            sub: 'Scoped to your campus only',
            icon: Users,
          },
        ].map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="wolfy-stat-card">
            <div className="wolfy-stat-icon">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-[#17233D]">{value}</p>
              <p className="text-xs font-semibold text-slate-700">{label}</p>
              <p className="text-[11px] text-slate-500">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="wolfy-tabs no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('verifications')}
          className={`wolfy-tab ${tab === 'verifications' ? 'wolfy-tab-active' : ''}`}
        >
          <UserCheck className="h-3.5 w-3.5" /> Student Verifications ({pendingCount} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab('students')}
          className={`wolfy-tab ${tab === 'students' ? 'wolfy-tab-active' : ''}`}
        >
          <GraduationCap className="h-3.5 w-3.5" /> My College Students
        </button>
        {isBackendCollegeAdmin && (
          <button
            type="button"
            onClick={() => setTab('operations')}
            className={`wolfy-tab ${tab === 'operations' ? 'wolfy-tab-active' : ''}`}
          >
            <Building2 className="h-3.5 w-3.5" /> Live Campus Operations
          </button>
        )}
      </div>

      {/* TAB 1: STUDENT VERIFICATIONS */}
      {tab === 'verifications' && (
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#17233D]">
                Student Verification Queue — {collegeTitle}
              </h2>
              <p className="text-xs text-slate-500">
                Only students registered under your college appear here. Approving unlocks verified campus benefits.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, email, roll no..."
                  className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFFDFB] py-2 pr-3 pl-8 text-xs text-[#17233D] outline-none focus:border-[#FC8019]"
                />
              </div>
              <div className="flex rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-0.5 text-[11px] font-bold">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'PENDING', label: 'Pending' },
                    { id: 'APPROVED', label: 'Verified' },
                    ...(isBackendCollegeAdmin ? [] : [{ id: 'REJECTED', label: 'Rejected' }]),
                  ] as Array<{ id: StatusFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    className={`rounded-lg px-2.5 py-1.5 transition ${
                      statusFilter === item.id
                        ? 'bg-[#17233D] text-white'
                        : 'text-slate-600 hover:text-[#17233D]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {liveError && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {liveError}
            </div>
          )}

          {isBackendCollegeAdmin ? (
            liveLoading && !liveDashboard ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading campus verification records...
              </p>
            ) : filteredLiveStudents.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No matching student records found for {collegeTitle}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4">Student</th>
                      <th className="py-2.5 pr-4">Student ID</th>
                      <th className="py-2.5 pr-4">Email Status</th>
                      <th className="py-2.5 pr-4">Verification Status</th>
                      <th className="py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredLiveStudents.map((student) => (
                      <tr key={student.id}>
                        <td className="py-3 pr-4">
                          <p className="font-bold text-[#17233D]">{student.fullName}</p>
                          <p className="text-slate-500">{student.email}</p>
                        </td>
                        <td className="py-3 pr-4 font-mono font-bold text-[#17233D]">
                          {student.studentIdCode ?? '—'}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              student.emailVerified
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {student.emailVerified ? 'Verified' : 'Unverified'}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              student.collegeVerified
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {student.collegeVerified ? 'VERIFIED' : 'PENDING'}
                          </span>
                        </td>
                        <td className="py-3">
                          <button
                            type="button"
                            disabled={liveBusyId === student.id}
                            onClick={() =>
                              void handleLiveVerify(student.id, !student.collegeVerified)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold text-white transition disabled:opacity-60 ${
                              student.collegeVerified
                                ? 'bg-slate-600 hover:bg-slate-700'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {student.collegeVerified ? 'Revoke Verification' : 'Approve Student'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredDemoRequests.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No verification requests match your current filter for {collegeTitle}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 pr-4">Student ID / Dept</th>
                    <th className="py-2.5 pr-4">Submitted</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredDemoRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-[#17233D]">{req.studentName}</p>
                        <p className="text-slate-500">{req.email}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-mono font-bold text-[#17233D]">{req.studentIdCode}</p>
                        <p className="text-slate-500">
                          {req.department} · {req.yearOfStudy}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-slate-500">
                        {new Date(req.submittedAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : req.status === 'REJECTED'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {req.status === 'APPROVED' ? 'VERIFIED' : req.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-2">
                          {req.status !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => decideStudentVerification(req.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          {req.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => decideStudentVerification(req.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-bold text-red-600 hover:bg-red-100"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COLLEGE'S OWN STUDENTS */}
      {tab === 'students' && (
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#17233D]">
                Registered Students — {collegeTitle}
              </h2>
              <p className="text-xs text-slate-500">
                Complete roster scoped exclusively to your college. Other campuses remain isolated.
              </p>
            </div>
            <span className="rounded-full bg-[#FFF3E8] px-3 py-1 text-xs font-bold text-[#FC8019]">
              {(isBackendCollegeAdmin ? liveDashboard?.students.length : scopedStudents.length) ?? 0}{' '}
              directory records
            </span>
          </div>

          {isBackendCollegeAdmin ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Student ID</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {(liveDashboard?.students ?? []).map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4 font-bold text-[#17233D]">{s.fullName}</td>
                      <td className="py-3 pr-4 text-slate-600">{s.email}</td>
                      <td className="py-3 pr-4 font-mono">{s.studentIdCode ?? '—'}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            s.collegeVerified
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {s.collegeVerified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 pr-4">Roll No.</th>
                    <th className="py-2.5 pr-4">Department</th>
                    <th className="py-2.5 pr-4">Pickup Spot</th>
                    <th className="py-2.5">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {scopedStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-[#17233D]">{s.fullName}</p>
                        <p className="text-slate-500">{s.email}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono font-bold">{s.studentIdCode}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {s.department} · {s.yearOfStudy}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{s.savedLocations[0] ?? 'Campus Gate'}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            s.collegeVerified
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {s.collegeVerified ? 'VERIFIED' : 'PENDING'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE BACKEND OPERATIONS (only when signed in via Spring Boot COLLEGE_ADMIN) */}
      {tab === 'operations' && isBackendCollegeAdmin && (
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-4">
          <RoleDashboards onNavigate={() => onNavigate('home')} />
        </div>
      )}
    </div>
  )
}
