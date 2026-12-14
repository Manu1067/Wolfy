import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock3,
  Edit3,
  ExternalLink,
  FileSearch,
  History,
  Loader2,
  MessageSquareWarning,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import {
  ApiRequestError,
  approveCollegeApplication,
  fetchAdminCollegeDetail,
  fetchAdminColleges,
  fetchMyCollegeRegistration,
  rejectCollegeApplication,
  requestCollegeInformation,
  submitCollegeRegistration,
  updateMyCollegeRegistration,
} from '../api/authApi'
import type {
  AdminCollegeListResponse,
  CollegeApplicationDetail,
  CollegeOnboardingStatus,
  CollegeServiceabilityStatus,
  VerificationHistoryItem,
} from '../types/auth'

function registrationBadgeClass(status: CollegeOnboardingStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'status-pill ok'
    case 'REJECTED':
    case 'SUSPENDED':
      return 'status-pill warn'
    case 'NEEDS_MORE_INFORMATION':
      return 'status-pill info'
    default:
      return 'status-pill neutral'
  }
}

function serviceabilityBadgeClass(status: CollegeServiceabilityStatus): string {
  if (status === 'SERVICEABLE') return 'status-pill ok'
  if (status === 'PENDING_SWIGGY_REVIEW') return 'status-pill info'
  return 'status-pill muted'
}

function formatRegistrationLabel(status: CollegeOnboardingStatus): string {
  return status.replace(/_/g, ' ')
}

function formatServiceabilityLabel(status: CollegeServiceabilityStatus): string {
  if (status === 'SERVICEABLE') return 'Swiggy Serviceable'
  if (status === 'PENDING_SWIGGY_REVIEW') return 'Pending Swiggy Review'
  return 'Not Swiggy Serviced'
}

function VerificationTimeline({ history }: { history: VerificationHistoryItem[] }) {
  if (history.length === 0) {
    return <p className="dashboard-meta">No verification decisions recorded yet.</p>
  }
  return (
    <div className="timeline-list">
      {history.map((item) => (
        <div className="timeline-item" key={item.id}>
          <div className="timeline-dot" aria-hidden="true" />
          <div className="timeline-content">
            <div className="timeline-top">
              <strong>{item.action.replace(/_/g, ' ')}</strong>
              <span>{new Date(item.createdAt).toLocaleString()}</span>
            </div>
            <p className="timeline-meta">
              By <b>{item.actorName}</b> ({item.actorEmail} · {item.actorRole})
              {item.previousStatus ? ` · ${item.previousStatus} → ${item.newStatus}` : ` · Status: ${item.newStatus}`}
            </p>
            {item.comments && <p className="timeline-comment">{item.comments}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}

interface CollegeRegistrationWorkspaceProps {
  accessToken: string
  defaultAdminName: string
  defaultAdminEmail: string
  defaultAdminPhone: string
  defaultDesignation: string
  onChanged?: () => void
}

export function CollegeRegistrationWorkspace({
  accessToken,
  defaultAdminName,
  defaultAdminEmail,
  defaultAdminPhone,
  defaultDesignation,
  onChanged,
}: CollegeRegistrationWorkspaceProps) {
  const [application, setApplication] = useState<CollegeApplicationDetail | null>(null)
  const [missingRegistration, setMissingRegistration] = useState(false)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // Form fields
  const [collegeName, setCollegeName] = useState('')
  const [campusCode, setCampusCode] = useState('')
  const [officialEmailDomain, setOfficialEmailDomain] = useState('')
  const [officialContactEmail, setOfficialContactEmail] = useState(defaultAdminEmail)
  const [contactPhone, setContactPhone] = useState(defaultAdminPhone)
  const [addressLine, setAddressLine] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [country, setCountry] = useState('India')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [collegeType, setCollegeType] = useState('Engineering & Technology')
  const [affiliationDetails, setAffiliationDetails] = useState('')
  const [deliveryPoint, setDeliveryPoint] = useState('')
  const [adminContactName, setAdminContactName] = useState(defaultAdminName)
  const [adminDesignation, setAdminDesignation] = useState(defaultDesignation)
  const [resubmissionNotes, setResubmissionNotes] = useState('')

  const onChangedRef = useRef(onChanged)
  useEffect(() => {
    onChangedRef.current = onChanged
  }, [onChanged])

  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const inFlightRegRef = useRef<{ token: string; promise: Promise<void> } | null>(null)

  const populateForm = useCallback(
    (app: CollegeApplicationDetail) => {
      setCollegeName(app.collegeName)
      setCampusCode(app.campusCode)
      setOfficialEmailDomain(app.officialEmailDomain ?? '')
      setOfficialContactEmail(app.officialContactEmail ?? defaultAdminEmail)
      setContactPhone(app.contactPhone ?? defaultAdminPhone)
      setAddressLine(app.addressLine ?? '')
      setCity(app.city ?? '')
      setState(app.state ?? '')
      setPinCode(app.pinCode ?? '')
      setCountry(app.country || 'India')
      setWebsiteUrl(app.websiteUrl ?? '')
      setCollegeType(app.collegeType ?? 'Engineering & Technology')
      setAffiliationDetails(app.affiliationDetails ?? '')
      setDeliveryPoint(app.deliveryPoint ?? '')
      setAdminContactName(app.adminContactName ?? defaultAdminName)
      setAdminDesignation(app.adminDesignation ?? defaultDesignation)
    },
    [defaultAdminEmail, defaultAdminName, defaultAdminPhone, defaultDesignation],
  )

  const loadRegistration = useCallback(async () => {
    if (!accessToken) return
    if (inFlightRegRef.current?.token === accessToken) {
      return inFlightRegRef.current.promise
    }

    const task = (async () => {
      if (mountedRef.current) {
        setLoading(true)
        setErrorMsg(null)
      }
      try {
        const detail = await fetchMyCollegeRegistration(accessToken)
        if (!mountedRef.current) return
        setApplication(detail)
        setMissingRegistration(false)
        populateForm(detail)
      } catch (error) {
        if (!mountedRef.current) return
        if (error instanceof ApiRequestError && error.status === 404) {
          setMissingRegistration(true)
          setApplication(null)
        } else {
          setErrorMsg(error instanceof ApiRequestError ? error.message : 'Unable to load college registration.')
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false)
        }
        if (inFlightRegRef.current?.token === accessToken) {
          inFlightRegRef.current = null
        }
      }
    })()

    inFlightRegRef.current = { token: accessToken, promise: task }
    return task
  }, [accessToken, populateForm])

  useEffect(() => {
    void loadRegistration()
  }, [loadRegistration])

  const validateFields = (requireCampusCode: boolean): boolean => {
    const errors: Record<string, string> = {}
    if (collegeName.trim().length < 3) errors.collegeName = 'Enter official college name.'
    if (requireCampusCode && !/^[A-Za-z0-9-]{3,32}$/.test(campusCode.trim())) {
      errors.campusCode = 'Use 3–32 alphanumeric/hyphen characters.'
    }
    if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(officialEmailDomain.trim())) {
      errors.officialEmailDomain = 'Enter a valid email domain (e.g., college.ac.in).'
    }
    if (!officialContactEmail.includes('@')) errors.officialContactEmail = 'Enter a valid official contact email.'
    if (!/^\+?[0-9\s-]{8,20}$/.test(contactPhone.trim())) errors.contactPhone = 'Enter a valid phone number.'
    if (addressLine.trim().length < 5) errors.addressLine = 'Enter complete college address.'
    if (!city.trim()) errors.city = 'Enter city.'
    if (!state.trim()) errors.state = 'Enter state.'
    if (!/^[A-Za-z0-9\s-]{4,16}$/.test(pinCode.trim())) errors.pinCode = 'Enter a valid PIN code.'
    if (!country.trim()) errors.country = 'Enter country.'
    if (!/^https?:\/\/.+/.test(websiteUrl.trim())) errors.websiteUrl = 'Website must start with http:// or https://'
    if (!collegeType.trim()) errors.collegeType = 'Select college type.'
    if (affiliationDetails.trim().length < 3) errors.affiliationDetails = 'Enter affiliation or recognition details.'
    if (!deliveryPoint.trim()) errors.deliveryPoint = 'Enter campus delivery point.'
    if (adminContactName.trim().length < 2) errors.adminContactName = 'Enter administrator name.'

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setErrorMsg('Please fix the highlighted college registration fields.')
      return false
    }
    return true
  }

  const handleSubmitNew = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    if (!validateFields(true)) return

    setSaving(true)
    try {
      const created = await submitCollegeRegistration(accessToken, {
        collegeName: collegeName.trim(),
        campusCode: campusCode.trim().toUpperCase(),
        officialEmailDomain: officialEmailDomain.trim(),
        officialContactEmail: officialContactEmail.trim(),
        contactPhone: contactPhone.trim(),
        addressLine: addressLine.trim(),
        city: city.trim(),
        state: state.trim(),
        pinCode: pinCode.trim(),
        country: country.trim(),
        websiteUrl: websiteUrl.trim(),
        collegeType: collegeType.trim(),
        affiliationDetails: affiliationDetails.trim(),
        deliveryPoint: deliveryPoint.trim(),
        adminContactName: adminContactName.trim(),
        adminDesignation: adminDesignation.trim(),
      })
      setApplication(created)
      setMissingRegistration(false)
      setSuccessMsg('College registration submitted and is now PENDING REVIEW.')
      onChangedRef.current?.()
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrorMsg(error.message)
        setFieldErrors(error.fields)
      } else {
        setErrorMsg('Failed to submit college registration.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async (resubmit: boolean) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    if (!validateFields(false)) return

    setSaving(true)
    try {
      const updated = await updateMyCollegeRegistration(accessToken, {
        collegeName: collegeName.trim(),
        officialEmailDomain: officialEmailDomain.trim(),
        officialContactEmail: officialContactEmail.trim(),
        contactPhone: contactPhone.trim(),
        addressLine: addressLine.trim(),
        city: city.trim(),
        state: state.trim(),
        pinCode: pinCode.trim(),
        country: country.trim(),
        websiteUrl: websiteUrl.trim(),
        collegeType: collegeType.trim(),
        affiliationDetails: affiliationDetails.trim(),
        deliveryPoint: deliveryPoint.trim(),
        adminContactName: adminContactName.trim(),
        adminDesignation: adminDesignation.trim(),
        resubmit,
        resubmissionNotes: resubmissionNotes.trim() || undefined,
      })
      setApplication(updated)
      populateForm(updated)
      setEditing(false)
      setResubmissionNotes('')
      setSuccessMsg(
        resubmit
          ? 'Application updated and resubmitted for Wolfy platform verification.'
          : 'College profile details updated.',
      )
      onChangedRef.current?.()
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrorMsg(error.message)
        setFieldErrors(error.fields)
      } else {
        setErrorMsg('Failed to update college profile.')
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="dashboard-loading">
        <Loader2 size={18} className="spin" /> Loading college registration...
      </div>
    )
  }

  const canResubmit =
    application?.registrationStatus === 'REJECTED' || application?.registrationStatus === 'NEEDS_MORE_INFORMATION'

  return (
    <div className="dashboard-stack">
      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {missingRegistration && (
        <article className="dashboard-card">
          <div className="card-heading">
            <Building2 size={20} />
            <h2>Submit College Registration</h2>
          </div>
          <p className="dashboard-meta">
            Submit your institution profile for Wolfy verification. Note: College verification is separate from Swiggy
            delivery serviceability.
          </p>
          <form className="auth-form" onSubmit={handleSubmitNew} noValidate>
            {renderCollegeFormFields({
              includeCampusCode: true,
              collegeName, setCollegeName,
              campusCode, setCampusCode,
              officialEmailDomain, setOfficialEmailDomain,
              officialContactEmail, setOfficialContactEmail,
              contactPhone, setContactPhone,
              addressLine, setAddressLine,
              city, setCity,
              state, setState,
              pinCode, setPinCode,
              country, setCountry,
              websiteUrl, setWebsiteUrl,
              collegeType, setCollegeType,
              affiliationDetails, setAffiliationDetails,
              deliveryPoint, setDeliveryPoint,
              adminContactName, setAdminContactName,
              adminDesignation, setAdminDesignation,
              fieldErrors,
            })}
            <button className="primary-action" type="submit" disabled={saving}>
              {saving ? <Loader2 size={16} className="spin" /> : <Building2 size={16} />}
              {saving ? 'Submitting registration...' : 'Submit College Registration'}
            </button>
          </form>
        </article>
      )}

      {application && (
        <>
          <article className="dashboard-card">
            <div className="card-header-split">
              <div>
                <div className="card-heading">
                  <Building2 size={20} />
                  <h2>{application.collegeName}</h2>
                </div>
                <p className="dashboard-meta">
                  Campus Code: <b>{application.campusCode}</b> · Resubmissions: <b>{application.resubmissionCount}</b>
                </p>
              </div>
              <div className="status-pills">
                <span className={registrationBadgeClass(application.registrationStatus)}>
                  Wolfy Registration: {formatRegistrationLabel(application.registrationStatus)}
                </span>
                <span className={serviceabilityBadgeClass(application.serviceabilityStatus)}>
                  Swiggy Status: {formatServiceabilityLabel(application.serviceabilityStatus)}
                </span>
              </div>
            </div>

            {application.latestFeedback && (
              <div
                className={
                  application.registrationStatus === 'REJECTED'
                    ? 'feedback-banner rejected'
                    : application.registrationStatus === 'NEEDS_MORE_INFORMATION'
                      ? 'feedback-banner needs-info'
                      : 'feedback-banner verified'
                }
              >
                <MessageSquareWarning size={18} />
                <div>
                  <strong>Platform Review Feedback</strong>
                  <p>{application.latestFeedback}</p>
                </div>
              </div>
            )}

            <div className="rule-note">
              Wolfy verification confirms your institution registration only. Swiggy campus serviceability is evaluated
              independently and never automatically activated upon college approval.
            </div>

            {!editing ? (
              <>
                <div className="detail-grid">
                  <div><span>Email Domain</span><strong>{application.officialEmailDomain ?? 'Not specified'}</strong></div>
                  <div><span>Official Contact Email</span><strong>{application.officialContactEmail ?? '—'}</strong></div>
                  <div><span>Contact Phone</span><strong>{application.contactPhone ?? '—'}</strong></div>
                  <div><span>College Type</span><strong>{application.collegeType ?? 'Not specified'}</strong></div>
                  <div><span>Address</span><strong>{application.addressLine ?? 'Not specified'}</strong></div>
                  <div>
                    <span>City / State / PIN</span>
                    <strong>
                      {[application.city, application.state, application.pinCode].filter(Boolean).join(', ')} ({application.country})
                    </strong>
                  </div>
                  <div>
                    <span>Website</span>
                    <strong>
                      {application.websiteUrl ? (
                        <a className="inline-ext-link" href={application.websiteUrl} target="_blank" rel="noreferrer">
                          {application.websiteUrl} <ExternalLink size={13} />
                        </a>
                      ) : (
                        'Not specified'
                      )}
                    </strong>
                  </div>
                  <div><span>Affiliation / Recognition</span><strong>{application.affiliationDetails ?? 'Not specified'}</strong></div>
                  <div><span>Delivery Point</span><strong>{application.deliveryPoint ?? '—'}</strong></div>
                  <div>
                    <span>Administrator</span>
                    <strong>
                      {application.adminContactName ?? '—'}
                      {application.adminDesignation ? ` (${application.adminDesignation})` : ''}
                    </strong>
                  </div>
                </div>

                <div className="registration-success-actions">
                  {application.registrationStatus !== 'SUSPENDED' && (
                    <button className="secondary-dark-action" type="button" onClick={() => setEditing(true)}>
                      <Edit3 size={15} /> {canResubmit ? 'Edit & Resubmit Application' : 'Edit College Profile'}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="edit-profile-box">
                <div className="card-header-split">
                  <h3>{canResubmit ? 'Update & Resubmit College Application' : 'Edit College Profile'}</h3>
                  <button className="text-link-action" type="button" onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                </div>

                <form
                  className="auth-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void handleUpdate(false)
                  }}
                  noValidate
                >
                  {renderCollegeFormFields({
                    includeCampusCode: false,
                    collegeName, setCollegeName,
                    campusCode, setCampusCode,
                    officialEmailDomain, setOfficialEmailDomain,
                    officialContactEmail, setOfficialContactEmail,
                    contactPhone, setContactPhone,
                    addressLine, setAddressLine,
                    city, setCity,
                    state, setState,
                    pinCode, setPinCode,
                    country, setCountry,
                    websiteUrl, setWebsiteUrl,
                    collegeType, setCollegeType,
                    affiliationDetails, setAffiliationDetails,
                    deliveryPoint, setDeliveryPoint,
                    adminContactName, setAdminContactName,
                    adminDesignation, setAdminDesignation,
                    fieldErrors,
                  })}

                  <label className="auth-field">
                    <span>Notes / explanation for reviewers {canResubmit ? '(recommended for resubmission)' : '(optional)'}</span>
                    <textarea
                      rows={3}
                      value={resubmissionNotes}
                      onChange={(e) => setResubmissionNotes(e.target.value)}
                      placeholder="Describe the updated institution details or clarifications..."
                    />
                  </label>

                  <div className="registration-success-actions">
                    <button className="secondary-dark-action" type="submit" disabled={saving}>
                      {saving ? <Loader2 size={15} className="spin" /> : null}
                      Save Profile Changes
                    </button>
                    {canResubmit && (
                      <button
                        className="primary-action"
                        type="button"
                        disabled={saving}
                        onClick={() => void handleUpdate(true)}
                      >
                        <RefreshCw size={15} /> Save & Resubmit for Verification
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}
          </article>

          <article className="dashboard-card">
            <div className="card-heading">
              <History size={19} />
              <h2>Verification Decision History</h2>
            </div>
            <VerificationTimeline history={application.history} />
          </article>
        </>
      )}
    </div>
  )
}

interface PlatformCollegeManagementProps {
  accessToken: string
  onReviewed?: () => void
}

export function PlatformCollegeManagement({ accessToken, onReviewed }: PlatformCollegeManagementProps) {
  const [data, setData] = useState<AdminCollegeListResponse | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<CollegeApplicationDetail | null>(null)
  const [statusFilter, setStatusFilter] = useState<CollegeOnboardingStatus | ''>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [reviewComments, setReviewComments] = useState('')
  const [confirmDecision, setConfirmDecision] = useState<'APPROVE' | 'REJECT' | 'REQUEST_INFO' | null>(null)

  const onReviewedRef = useRef(onReviewed)
  useEffect(() => {
    onReviewedRef.current = onReviewed
  }, [onReviewed])

  const loadList = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const response = await fetchAdminColleges(accessToken, { status: statusFilter, query: searchQuery })
      setData(response)
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Unable to load colleges.')
    } finally {
      setLoading(false)
    }
  }, [accessToken, statusFilter, searchQuery])

  useEffect(() => {
    let active = true
    setLoading(true)
    setErrorMsg(null)
    fetchAdminColleges(accessToken, { status: statusFilter, query: searchQuery })
      .then((response) => {
        if (active) setData(response)
      })
      .catch((error) => {
        if (active) setErrorMsg(error instanceof ApiRequestError ? error.message : 'Unable to load colleges.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [accessToken, statusFilter, searchQuery])

  const openApplication = async (collegeId: string) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setConfirmDecision(null)
    setReviewComments('')
    setActionLoading(true)
    try {
      const detail = await fetchAdminCollegeDetail(accessToken, collegeId)
      setSelectedDetail(detail)
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to open college application.')
    } finally {
      setActionLoading(false)
    }
  }

  const executeDecision = async () => {
    if (!selectedDetail || !confirmDecision) return
    setErrorMsg(null)
    setSuccessMsg(null)

    if ((confirmDecision === 'REJECT' || confirmDecision === 'REQUEST_INFO') && reviewComments.trim().length < 5) {
      setErrorMsg(
        confirmDecision === 'REJECT'
          ? 'A rejection reason (at least 5 characters) is mandatory.'
          : 'Please specify what additional information is needed (at least 5 characters).',
      )
      return
    }

    setActionLoading(true)
    try {
      let updated: CollegeApplicationDetail
      if (confirmDecision === 'APPROVE') {
        updated = await approveCollegeApplication(accessToken, selectedDetail.id, reviewComments.trim())
        setSuccessMsg(`${updated.collegeName} approved as VERIFIED. Swiggy serviceability remains ${updated.serviceabilityStatus}.`)
      } else if (confirmDecision === 'REJECT') {
        updated = await rejectCollegeApplication(accessToken, selectedDetail.id, reviewComments.trim())
        setSuccessMsg(`${updated.collegeName} marked REJECTED with feedback.`)
      } else {
        updated = await requestCollegeInformation(accessToken, selectedDetail.id, reviewComments.trim())
        setSuccessMsg(`Requested additional information from ${updated.collegeName}.`)
      }
      setSelectedDetail(updated)
      setConfirmDecision(null)
      setReviewComments('')
      await loadList()
      onReviewedRef.current?.()
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Review action failed.')
    } finally {
      setActionLoading(false)
    }
  }

  if (selectedDetail) {
    return (
      <div className="dashboard-stack">
        {errorMsg && (
          <div className="auth-alert error" role="alert">
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="auth-alert success" role="status">
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        <article className="dashboard-card">
          <div className="card-header-split">
            <div>
              <button
                className="auth-back-link dark"
                type="button"
                onClick={() => {
                  setSelectedDetail(null)
                  setConfirmDecision(null)
                  setErrorMsg(null)
                }}
              >
                <ArrowLeft size={16} /> Back to College Management
              </button>
              <h2>{selectedDetail.collegeName}</h2>
              <p className="dashboard-meta">
                Campus Code: <b>{selectedDetail.campusCode}</b> · Submitted:{' '}
                {selectedDetail.submittedAt ? new Date(selectedDetail.submittedAt).toLocaleString() : '—'} ·
                Resubmissions: <b>{selectedDetail.resubmissionCount}</b>
              </p>
            </div>
            <div className="status-pills">
              <span className={registrationBadgeClass(selectedDetail.registrationStatus)}>
                Registration: {formatRegistrationLabel(selectedDetail.registrationStatus)}
              </span>
              <span className={serviceabilityBadgeClass(selectedDetail.serviceabilityStatus)}>
                Swiggy: {formatServiceabilityLabel(selectedDetail.serviceabilityStatus)}
              </span>
            </div>
          </div>

          <div className="rule-note">
            Approving Wolfy registration verifies the institution only. It never marks the college Swiggy-serviceable.
          </div>

          <div className="detail-grid">
            <div><span>Official Email Domain</span><strong>{selectedDetail.officialEmailDomain ?? '—'}</strong></div>
            <div><span>Official Contact Email</span><strong>{selectedDetail.officialContactEmail ?? '—'}</strong></div>
            <div><span>Contact Phone</span><strong>{selectedDetail.contactPhone ?? '—'}</strong></div>
            <div><span>College Type</span><strong>{selectedDetail.collegeType ?? '—'}</strong></div>
            <div><span>Address</span><strong>{selectedDetail.addressLine ?? '—'}</strong></div>
            <div>
              <span>Location</span>
              <strong>
                {[selectedDetail.city, selectedDetail.state, selectedDetail.pinCode].filter(Boolean).join(', ')} ({selectedDetail.country})
              </strong>
            </div>
            <div><span>Website</span><strong>{selectedDetail.websiteUrl ?? '—'}</strong></div>
            <div><span>Affiliation / Recognition</span><strong>{selectedDetail.affiliationDetails ?? '—'}</strong></div>
            <div><span>Delivery Point</span><strong>{selectedDetail.deliveryPoint ?? '—'}</strong></div>
            <div>
              <span>College Admin Contact</span>
              <strong>
                {selectedDetail.adminContactName ?? '—'}
                {selectedDetail.adminDesignation ? ` (${selectedDetail.adminDesignation})` : ''}
              </strong>
            </div>
          </div>

          <div className="review-decision-box">
            <h3>Verification Decision</h3>
            <label className="auth-field">
              <span>Reviewer feedback / reason (mandatory for Reject or Request Info)</span>
              <textarea
                rows={3}
                value={reviewComments}
                onChange={(e) => setReviewComments(e.target.value)}
                placeholder="Enter verification notes, missing documentation details, or rejection reason..."
              />
            </label>

            {!confirmDecision ? (
              <div className="registration-success-actions">
                <button
                  className="primary-action"
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setConfirmDecision('APPROVE')}
                >
                  <ShieldCheck size={16} /> Approve College
                </button>
                <button
                  className="secondary-dark-action"
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setConfirmDecision('REQUEST_INFO')}
                >
                  <Clock3 size={16} /> Request Additional Info
                </button>
                <button
                  className="danger-action"
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setConfirmDecision('REJECT')}
                >
                  <XCircle size={16} /> Reject College
                </button>
              </div>
            ) : (
              <div className="confirm-panel" role="alertdialog" aria-label="Confirm verification decision">
                <strong>
                  Confirm action:{' '}
                  {confirmDecision === 'APPROVE'
                    ? 'Approve college as VERIFIED (Swiggy serviceability remains separate)?'
                    : confirmDecision === 'REJECT'
                      ? 'Reject this college registration?'
                      : 'Mark as NEEDS_MORE_INFORMATION and notify college admin?'}
                </strong>
                <div className="registration-success-actions">
                  <button className="primary-action" type="button" disabled={actionLoading} onClick={() => void executeDecision()}>
                    {actionLoading ? <Loader2 size={15} className="spin" /> : null}
                    Confirm {confirmDecision.replace('_', ' ')}
                  </button>
                  <button
                    className="secondary-dark-action"
                    type="button"
                    disabled={actionLoading}
                    onClick={() => setConfirmDecision(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>

        <article className="dashboard-card">
          <div className="card-heading">
            <History size={19} />
            <h2>Audit & Verification History</h2>
          </div>
          <VerificationTimeline history={selectedDetail.history} />
        </article>
      </div>
    )
  }

  return (
    <div className="dashboard-stack">
      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {data && (
        <div className="metric-strip">
          <article className="metric-card">
            <span>Total Colleges</span>
            <strong>{data.statistics.totalColleges}</strong>
            <small>{data.statistics.swiggyUnserviced} not Swiggy-serviced</small>
          </article>
          <article className="metric-card">
            <span>Pending Review</span>
            <strong>{data.statistics.pendingReview}</strong>
            <small>Awaiting platform verification</small>
          </article>
          <article className="metric-card">
            <span>Verified Colleges</span>
            <strong>{data.statistics.verified}</strong>
            <small>{data.statistics.swiggyServiceable} Swiggy-serviceable</small>
          </article>
          <article className="metric-card">
            <span>Needs Info / Rejected</span>
            <strong>{data.statistics.needsMoreInformation + data.statistics.rejected}</strong>
            <small>
              {data.statistics.needsMoreInformation} info · {data.statistics.rejected} rejected
            </small>
          </article>
        </div>
      )}

      <article className="dashboard-card">
        <div className="card-header-split">
          <div className="card-heading">
            <FileSearch size={20} />
            <h2>College Registration Management</h2>
          </div>
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, code, city, domain..."
              aria-label="Search registered colleges"
            />
          </div>
        </div>

        <div className="filter-chips" role="tablist" aria-label="Filter colleges by registration status">
          {(['', 'PENDING_REVIEW', 'NEEDS_MORE_INFORMATION', 'VERIFIED', 'REJECTED'] as const).map((status) => (
            <button
              key={status || 'ALL'}
              type="button"
              className={statusFilter === status ? 'filter-chip active' : 'filter-chip'}
              onClick={() => setStatusFilter(status)}
            >
              {status ? formatRegistrationLabel(status) : 'All Registrations'}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <div className="dashboard-loading">
            <Loader2 size={18} className="spin" /> Loading college registrations...
          </div>
        ) : !data || data.colleges.length === 0 ? (
          <p className="dashboard-meta">No colleges match the current search or filter.</p>
        ) : (
          <div className="table-scroll">
            <table className="wolfy-table">
              <thead>
                <tr>
                  <th>Institution</th>
                  <th>Location & Domain</th>
                  <th>Wolfy Status</th>
                  <th>Swiggy Serviceability</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.colleges.map((college) => (
                  <tr key={college.id}>
                    <td>
                      <b>{college.collegeName}</b>
                      <div className="table-sub">
                        {college.campusCode} · {college.collegeType ?? 'Institution'}
                      </div>
                    </td>
                    <td>
                      <div>{[college.city, college.state].filter(Boolean).join(', ') || '—'}</div>
                      <div className="table-sub">{college.officialEmailDomain ?? college.officialContactEmail ?? '—'}</div>
                    </td>
                    <td>
                      <span className={registrationBadgeClass(college.registrationStatus)}>
                        {formatRegistrationLabel(college.registrationStatus)}
                      </span>
                    </td>
                    <td>
                      <span className={serviceabilityBadgeClass(college.serviceabilityStatus)}>
                        {formatServiceabilityLabel(college.serviceabilityStatus)}
                      </span>
                    </td>
                    <td>
                      <button
                        className="secondary-dark-action small"
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void openApplication(college.id)}
                      >
                        Review Application
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  )
}

interface CollegeFormProps {
  includeCampusCode: boolean
  collegeName: string
  setCollegeName: (v: string) => void
  campusCode: string
  setCampusCode: (v: string) => void
  officialEmailDomain: string
  setOfficialEmailDomain: (v: string) => void
  officialContactEmail: string
  setOfficialContactEmail: (v: string) => void
  contactPhone: string
  setContactPhone: (v: string) => void
  addressLine: string
  setAddressLine: (v: string) => void
  city: string
  setCity: (v: string) => void
  state: string
  setState: (v: string) => void
  pinCode: string
  setPinCode: (v: string) => void
  country: string
  setCountry: (v: string) => void
  websiteUrl: string
  setWebsiteUrl: (v: string) => void
  collegeType: string
  setCollegeType: (v: string) => void
  affiliationDetails: string
  setAffiliationDetails: (v: string) => void
  deliveryPoint: string
  setDeliveryPoint: (v: string) => void
  adminContactName: string
  setAdminContactName: (v: string) => void
  adminDesignation: string
  setAdminDesignation: (v: string) => void
  fieldErrors: Record<string, string>
}

function renderCollegeFormFields(props: CollegeFormProps) {
  return (
    <>
      <div className="auth-grid-two">
        <label className="auth-field">
          <span>Official college name</span>
          <input value={props.collegeName} onChange={(e) => props.setCollegeName(e.target.value)} />
          {props.fieldErrors.collegeName && <small className="field-error">{props.fieldErrors.collegeName}</small>}
        </label>

        {props.includeCampusCode ? (
          <label className="auth-field">
            <span>Campus code</span>
            <input value={props.campusCode} onChange={(e) => props.setCampusCode(e.target.value)} />
            {props.fieldErrors.campusCode && <small className="field-error">{props.fieldErrors.campusCode}</small>}
          </label>
        ) : (
          <label className="auth-field">
            <span>Campus code (immutable)</span>
            <input value={props.campusCode} disabled />
          </label>
        )}
      </div>

      <div className="auth-grid-two">
        <label className="auth-field">
          <span>College email domain</span>
          <input value={props.officialEmailDomain} onChange={(e) => props.setOfficialEmailDomain(e.target.value)} />
          {props.fieldErrors.officialEmailDomain && (
            <small className="field-error">{props.fieldErrors.officialEmailDomain}</small>
          )}
        </label>

        <label className="auth-field">
          <span>College website</span>
          <input type="url" value={props.websiteUrl} onChange={(e) => props.setWebsiteUrl(e.target.value)} />
          {props.fieldErrors.websiteUrl && <small className="field-error">{props.fieldErrors.websiteUrl}</small>}
        </label>
      </div>

      <div className="auth-grid-two">
        <label className="auth-field">
          <span>Official contact email</span>
          <input
            type="email"
            value={props.officialContactEmail}
            onChange={(e) => props.setOfficialContactEmail(e.target.value)}
          />
          {props.fieldErrors.officialContactEmail && (
            <small className="field-error">{props.fieldErrors.officialContactEmail}</small>
          )}
        </label>

        <label className="auth-field">
          <span>Contact phone number</span>
          <input type="tel" value={props.contactPhone} onChange={(e) => props.setContactPhone(e.target.value)} />
          {props.fieldErrors.contactPhone && <small className="field-error">{props.fieldErrors.contactPhone}</small>}
        </label>
      </div>

      <label className="auth-field">
        <span>Complete college address</span>
        <input value={props.addressLine} onChange={(e) => props.setAddressLine(e.target.value)} />
        {props.fieldErrors.addressLine && <small className="field-error">{props.fieldErrors.addressLine}</small>}
      </label>

      <div className="auth-grid-two">
        <label className="auth-field">
          <span>City</span>
          <input value={props.city} onChange={(e) => props.setCity(e.target.value)} />
          {props.fieldErrors.city && <small className="field-error">{props.fieldErrors.city}</small>}
        </label>

        <label className="auth-field">
          <span>State</span>
          <input value={props.state} onChange={(e) => props.setState(e.target.value)} />
          {props.fieldErrors.state && <small className="field-error">{props.fieldErrors.state}</small>}
        </label>
      </div>

      <div className="auth-grid-two">
        <label className="auth-field">
          <span>PIN code</span>
          <input value={props.pinCode} onChange={(e) => props.setPinCode(e.target.value)} />
          {props.fieldErrors.pinCode && <small className="field-error">{props.fieldErrors.pinCode}</small>}
        </label>

        <label className="auth-field">
          <span>Country</span>
          <input value={props.country} onChange={(e) => props.setCountry(e.target.value)} />
          {props.fieldErrors.country && <small className="field-error">{props.fieldErrors.country}</small>}
        </label>
      </div>

      <div className="auth-grid-two">
        <label className="auth-field">
          <span>College type</span>
          <select value={props.collegeType} onChange={(e) => props.setCollegeType(e.target.value)}>
            <option value="Engineering & Technology">Engineering & Technology</option>
            <option value="University">University</option>
            <option value="Arts & Science">Arts & Science</option>
            <option value="Medical & Health Sciences">Medical & Health Sciences</option>
            <option value="Management">Management</option>
            <option value="Polytechnic">Polytechnic</option>
            <option value="Other">Other</option>
          </select>
        </label>

        <label className="auth-field">
          <span>Campus delivery point</span>
          <input value={props.deliveryPoint} onChange={(e) => props.setDeliveryPoint(e.target.value)} />
          {props.fieldErrors.deliveryPoint && <small className="field-error">{props.fieldErrors.deliveryPoint}</small>}
        </label>
      </div>

      <label className="auth-field">
        <span>Institution affiliation or recognition details</span>
        <input value={props.affiliationDetails} onChange={(e) => props.setAffiliationDetails(e.target.value)} />
        {props.fieldErrors.affiliationDetails && (
          <small className="field-error">{props.fieldErrors.affiliationDetails}</small>
        )}
      </label>

      <div className="auth-grid-two">
        <label className="auth-field">
          <span>Administrator name</span>
          <input value={props.adminContactName} onChange={(e) => props.setAdminContactName(e.target.value)} />
          {props.fieldErrors.adminContactName && (
            <small className="field-error">{props.fieldErrors.adminContactName}</small>
          )}
        </label>

        <label className="auth-field">
          <span>Administrator designation</span>
          <input value={props.adminDesignation} onChange={(e) => props.setAdminDesignation(e.target.value)} />
        </label>
      </div>
    </>
  )
}
