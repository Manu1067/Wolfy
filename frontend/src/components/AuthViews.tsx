import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldCheck,
} from 'lucide-react'
import {
  ApiRequestError,
  fetchPublicColleges,
  forgotPassword,
  loginUser,
  registerCollegeAdmin,
  registerStudent,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import type { AppView, CollegeSummary, RegistrationResponse } from '../types/auth'

interface AuthViewProps {
  view: Exclude<AppView, 'home' | 'dashboard'>
  initialToken?: string
  onNavigate: (view: AppView) => void
}

function validatePasswordRule(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.'
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9\W_]/.test(password)) {
    return 'Include uppercase, lowercase, and a number or symbol.'
  }
  return null
}

function formatServiceabilityLabel(status: CollegeSummary['serviceabilityStatus']): string {
  if (status === 'SERVICEABLE') return 'Swiggy Serviceable'
  if (status === 'PENDING_SWIGGY_REVIEW') return 'Pending Swiggy Review'
  return 'Not Yet Serviced (Demand Collection)'
}

export function AuthViews({ view, initialToken = '', onNavigate }: AuthViewProps) {
  const setAuthSession = useAuthStore((state) => state.setAuthSession)

  const [colleges, setColleges] = useState<CollegeSummary[]>([])
  const [collegesLoading, setCollegesLoading] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [registrationResult, setRegistrationResult] = useState<RegistrationResponse | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  // Login state
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Student registration state
  const [studentName, setStudentName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [studentPassword, setStudentPassword] = useState('')
  const [studentCollegeId, setStudentCollegeId] = useState('')
  const [studentIdCode, setStudentIdCode] = useState('')
  const [studentPhone, setStudentPhone] = useState('')

  // College admin registration state
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminPhone, setAdminPhone] = useState('')
  const [adminDesignation, setAdminDesignation] = useState('')
  const [collegeName, setCollegeName] = useState('')
  const [campusCode, setCampusCode] = useState('')
  const [addressLine, setAddressLine] = useState('')
  const [collegeCity, setCollegeCity] = useState('')
  const [collegeState, setCollegeState] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [country, setCountry] = useState('India')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [collegeType, setCollegeType] = useState('Engineering & Technology')
  const [affiliationDetails, setAffiliationDetails] = useState('')
  const [deliveryPoint, setDeliveryPoint] = useState('')
  const [officialEmailDomain, setOfficialEmailDomain] = useState('')

  // Verification / Reset state
  const [tokenInput, setTokenInput] = useState(initialToken)
  const [emailInput, setEmailInput] = useState('')
  const [newPassword, setNewPassword] = useState('')

  useEffect(() => {
    setErrorBanner(null)
    setFieldErrors({})
    setSuccessMessage(null)
    setRegistrationResult(null)
    if (initialToken) {
      setTokenInput(initialToken)
    }
  }, [view, initialToken])

  useEffect(() => {
    if (view !== 'register-student') return
    let active = true
    setCollegesLoading(true)
    fetchPublicColleges()
      .then((items) => {
        if (!active) return
        setColleges(items)
        if (items.length > 0) {
          setStudentCollegeId((current) => current || items[0].id)
        }
      })
      .catch(() => {
        if (active) setColleges([])
      })
      .finally(() => {
        if (active) setCollegesLoading(false)
      })
    return () => {
      active = false
    }
  }, [view])

  const handleApiError = (error: unknown) => {
    if (error instanceof ApiRequestError) {
      setErrorBanner(error.message)
      setFieldErrors(error.fields)
      return
    }
    setErrorBanner('Something went wrong. Please try again.')
  }

  const submitLogin = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setFieldErrors({})
    if (!loginEmail.trim() || !loginPassword) {
      setErrorBanner('Enter both your email address and password.')
      return
    }
    setLoading(true)
    try {
      const response = await loginUser({ email: loginEmail.trim(), password: loginPassword })
      setAuthSession(response)
      onNavigate('dashboard')
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  const submitStudentRegister = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setFieldErrors({})

    const nextErrors: Record<string, string> = {}
    if (studentName.trim().length < 2) nextErrors.fullName = 'Enter your full name.'
    if (!studentEmail.includes('@')) nextErrors.email = 'Enter a valid email address.'
    const passwordIssue = validatePasswordRule(studentPassword)
    if (passwordIssue) nextErrors.password = passwordIssue
    if (!studentCollegeId) nextErrors.collegeId = 'Select your college.'
    if (studentIdCode.trim().length < 2) nextErrors.studentIdCode = 'Enter your student ID.'
    if (!/^\+?[0-9\s-]{8,20}$/.test(studentPhone.trim())) nextErrors.phoneNumber = 'Enter a valid phone number.'

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setErrorBanner('Please review the highlighted student registration fields.')
      return
    }

    setLoading(true)
    try {
      const result = await registerStudent({
        fullName: studentName.trim(),
        email: studentEmail.trim(),
        password: studentPassword,
        collegeId: studentCollegeId,
        studentIdCode: studentIdCode.trim(),
        phoneNumber: studentPhone.trim(),
      })
      setRegistrationResult(result)
      setSuccessMessage(result.message)
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  const submitCollegeAdminRegister = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setFieldErrors({})

    const nextErrors: Record<string, string> = {}
    if (adminName.trim().length < 2) nextErrors.name = 'Enter your name.'
    if (!adminEmail.includes('@')) nextErrors.officialEmail = 'Enter a valid official email.'
    const passwordIssue = validatePasswordRule(adminPassword)
    if (passwordIssue) nextErrors.password = passwordIssue
    if (!/^\+?[0-9\s-]{8,20}$/.test(adminPhone.trim())) nextErrors.phoneNumber = 'Enter a valid contact phone number.'
    if (collegeName.trim().length < 3) nextErrors.collegeName = 'Enter the official college name.'
    if (!/^[A-Za-z0-9-]{3,32}$/.test(campusCode.trim())) {
      nextErrors.campusCode = 'Use 3–32 letters, numbers, or hyphens (e.g., IIIT-TRICHY).'
    }
    if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(officialEmailDomain.trim())) {
      nextErrors.officialEmailDomain = 'Enter a valid domain (e.g., college.ac.in).'
    }
    if (addressLine.trim().length < 5) nextErrors.addressLine = 'Enter the complete college address.'
    if (!collegeCity.trim()) nextErrors.city = 'Enter city.'
    if (!collegeState.trim()) nextErrors.state = 'Enter state.'
    if (!/^[A-Za-z0-9\s-]{4,16}$/.test(pinCode.trim())) nextErrors.pinCode = 'Enter a valid PIN code.'
    if (!country.trim()) nextErrors.country = 'Enter country.'
    if (!/^https?:\/\/.+/.test(websiteUrl.trim())) nextErrors.websiteUrl = 'Enter a website starting with http:// or https://'
    if (!collegeType.trim()) nextErrors.collegeType = 'Select college type.'
    if (affiliationDetails.trim().length < 3) {
      nextErrors.affiliationDetails = 'Enter affiliation or recognition details (e.g., UGC / AICTE).'
    }
    if (!deliveryPoint.trim()) nextErrors.deliveryPoint = 'Enter campus delivery gate/drop point.'

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setErrorBanner('Please review the highlighted college administrator fields.')
      return
    }

    setLoading(true)
    try {
      const result = await registerCollegeAdmin({
        name: adminName.trim(),
        officialEmail: adminEmail.trim(),
        password: adminPassword,
        phoneNumber: adminPhone.trim(),
        designation: adminDesignation.trim(),
        collegeName: collegeName.trim(),
        campusCode: campusCode.trim().toUpperCase(),
        city: collegeCity.trim(),
        state: collegeState.trim(),
        deliveryPoint: deliveryPoint.trim(),
        officialEmailDomain: officialEmailDomain.trim(),
        addressLine: addressLine.trim(),
        pinCode: pinCode.trim(),
        country: country.trim(),
        websiteUrl: websiteUrl.trim(),
        collegeType: collegeType.trim(),
        affiliationDetails: affiliationDetails.trim(),
      })
      setRegistrationResult(result)
      setSuccessMessage(result.message)
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  const submitVerifyEmail = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setSuccessMessage(null)
    if (!tokenInput.trim()) {
      setErrorBanner('Paste the verification token from your email.')
      return
    }
    setLoading(true)
    try {
      const result = await verifyEmail(tokenInput.trim())
      setSuccessMessage(result.message)
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  const submitResendVerification = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setSuccessMessage(null)
    if (!emailInput.trim()) {
      setErrorBanner('Enter the email address used during registration.')
      return
    }
    setLoading(true)
    try {
      const result = await resendVerification(emailInput.trim())
      setSuccessMessage(
        result.emailDeliveryConfigured
          ? result.message
          : `${result.message} (SMTP email delivery is not configured yet on this environment.)`,
      )
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  const submitForgotPassword = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setSuccessMessage(null)
    if (!emailInput.trim()) {
      setErrorBanner('Enter your account email address.')
      return
    }
    setLoading(true)
    try {
      const result = await forgotPassword(emailInput.trim())
      setSuccessMessage(
        result.emailDeliveryConfigured
          ? result.message
          : `${result.message} (Note: SMTP email delivery is not configured on this server.)`,
      )
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  const submitResetPassword = async (event: FormEvent) => {
    event.preventDefault()
    setErrorBanner(null)
    setSuccessMessage(null)
    const passwordIssue = validatePasswordRule(newPassword)
    if (!tokenInput.trim() || passwordIssue) {
      setErrorBanner(passwordIssue ?? 'Enter your reset token and new password.')
      return
    }
    setLoading(true)
    try {
      const result = await resetPassword(tokenInput.trim(), newPassword)
      setSuccessMessage(result.message)
      setNewPassword('')
    } catch (error) {
      handleApiError(error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-shell">
      <div className="auth-panel">
        <aside className="auth-aside">
          <button className="auth-back-link" type="button" onClick={() => onNavigate('home')}>
            <ArrowLeft size={16} /> Back to Wolfy Home
          </button>
          <span className="auth-kicker">Campus Access & Security</span>
          <h2>
            Scheduled Campus Delivery, <span>Verified by College.</span>
          </h2>
          <p>
            Wolfy connects registered campuses with structured food delivery slots while keeping student benefits strictly
            verified and campus data isolated.
          </p>

          <div className="auth-role-highlights">
            <div>
              <GraduationCap size={18} />
              <div>
                <strong>Students</strong>
                <span>Verify your college identity for scheduled slots and campus benefits.</span>
              </div>
            </div>
            <div>
              <Building2 size={18} />
              <div>
                <strong>College Administrators</strong>
                <span>Onboard your campus, set drop points, and manage student verification.</span>
              </div>
            </div>
            <div>
              <ShieldCheck size={18} />
              <div>
                <strong>Platform Governance</strong>
                <span>Separate campus onboarding and Swiggy serviceability approval controls.</span>
              </div>
            </div>
          </div>

          <div className="auth-mode-switcher">
            <button
              className={view === 'login' ? 'active' : ''}
              type="button"
              onClick={() => onNavigate('login')}
            >
              Sign In
            </button>
            <button
              className={view === 'register-student' ? 'active' : ''}
              type="button"
              onClick={() => onNavigate('register-student')}
            >
              Student Sign Up
            </button>
            <button
              className={view === 'register-college-admin' ? 'active' : ''}
              type="button"
              onClick={() => onNavigate('register-college-admin')}
            >
              College Admin
            </button>
          </div>
        </aside>

        <div className="auth-card">
          {errorBanner && (
            <div className="auth-alert error" role="alert">
              <AlertCircle size={18} />
              <span>{errorBanner}</span>
            </div>
          )}

          {successMessage && (
            <div className="auth-alert success" role="status">
              <CheckCircle2 size={18} />
              <div>
                <strong>{successMessage}</strong>
                {registrationResult && (
                  <p className="auth-alert-sub">
                    Account status: <b>{registrationResult.user.accountStatus}</b> · Email delivery:{' '}
                    <b>{registrationResult.emailDeliveryStatus}</b>
                  </p>
                )}
              </div>
            </div>
          )}

          {view === 'login' && (
            <form className="auth-form" onSubmit={submitLogin} noValidate>
              <div className="auth-form-header">
                <span className="section-kicker">Welcome back</span>
                <h1>Sign in to Wolfy</h1>
                <p>Students, College Admins, and Platform Administrators sign in with their verified email.</p>
              </div>

              <label className="auth-field">
                <span>Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@college.edu"
                  required
                />
              </label>

              <label className="auth-field">
                <span>Password</span>
                <div className="password-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    className="password-toggle"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <div className="auth-inline-links">
                <button type="button" onClick={() => onNavigate('forgot-password')}>
                  Forgot password?
                </button>
                <button type="button" onClick={() => onNavigate('verify-email')}>
                  Verify email token
                </button>
              </div>

              <button className="primary-action auth-submit" type="submit" disabled={loading}>
                {loading ? <Loader2 size={17} className="spin" /> : <KeyRound size={17} />}
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <p className="auth-footer-note">
                New to Wolfy?{' '}
                <button type="button" onClick={() => onNavigate('register-student')}>
                  Register as Student
                </button>{' '}
                or{' '}
                <button type="button" onClick={() => onNavigate('register-college-admin')}>
                  Onboard a College
                </button>
                .
              </p>
            </form>
          )}

          {view === 'register-student' && !registrationResult && (
            <form className="auth-form" onSubmit={submitStudentRegister} noValidate>
              <div className="auth-form-header">
                <span className="section-kicker">Student onboarding</span>
                <h1>Create Student Account</h1>
                <p>Select your campus and provide your student ID for verification and scheduled slot access.</p>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Aarav Kumar"
                  />
                  {fieldErrors.fullName && <small className="field-error">{fieldErrors.fullName}</small>}
                </label>

                <label className="auth-field">
                  <span>Phone number</span>
                  <input
                    type="tel"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="+91 9876543210"
                  />
                  {fieldErrors.phoneNumber && <small className="field-error">{fieldErrors.phoneNumber}</small>}
                </label>
              </div>

              <label className="auth-field">
                <span>College email address</span>
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="student@iiitt.ac.in"
                />
                {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
              </label>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>College</span>
                  <select
                    value={studentCollegeId}
                    onChange={(e) => setStudentCollegeId(e.target.value)}
                    disabled={collegesLoading}
                  >
                    {colleges.length === 0 && <option value="">No registered colleges loaded</option>}
                    {colleges.map((college) => (
                      <option key={college.id} value={college.id}>
                        {college.name} ({formatServiceabilityLabel(college.serviceabilityStatus)})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.collegeId && <small className="field-error">{fieldErrors.collegeId}</small>}
                </label>

                <label className="auth-field">
                  <span>Student ID / Roll No.</span>
                  <input
                    type="text"
                    value={studentIdCode}
                    onChange={(e) => setStudentIdCode(e.target.value)}
                    placeholder="2024BCS001"
                  />
                  {fieldErrors.studentIdCode && <small className="field-error">{fieldErrors.studentIdCode}</small>}
                </label>
              </div>

              <label className="auth-field">
                <span>Password (8+ chars, upper, lower & number/symbol)</span>
                <div className="password-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={studentPassword}
                    onChange={(e) => setStudentPassword(e.target.value)}
                    placeholder="Create a strong password"
                  />
                  <button
                    className="password-toggle"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
              </label>

              <button className="primary-action auth-submit" type="submit" disabled={loading}>
                {loading ? <Loader2 size={17} className="spin" /> : <GraduationCap size={17} />}
                {loading ? 'Creating account...' : 'Register Student Account'}
              </button>
            </form>
          )}

          {view === 'register-college-admin' && !registrationResult && (
            <form className="auth-form" onSubmit={submitCollegeAdminRegister} noValidate>
              <div className="auth-form-header">
                <span className="section-kicker">Campus partnership</span>
                <h1>Register College & Admin</h1>
                <p>
                  Colleges may register even before Swiggy delivery is active. Campus serviceability stays{' '}
                  <b>UNSERVICED</b> until approved.
                </p>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>Administrator name</span>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Dr. Meera Iyer"
                  />
                  {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
                </label>

                <label className="auth-field">
                  <span>Designation</span>
                  <input
                    type="text"
                    value={adminDesignation}
                    onChange={(e) => setAdminDesignation(e.target.value)}
                    placeholder="Dean of Student Welfare"
                  />
                </label>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>Official email</span>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="dean@college.edu"
                  />
                  {fieldErrors.officialEmail && <small className="field-error">{fieldErrors.officialEmail}</small>}
                </label>

                <label className="auth-field">
                  <span>Contact phone</span>
                  <input
                    type="tel"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="+91 9876543210"
                  />
                  {fieldErrors.phoneNumber && <small className="field-error">{fieldErrors.phoneNumber}</small>}
                </label>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>Official college name</span>
                  <input
                    type="text"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="National Institute of Technology"
                  />
                  {fieldErrors.collegeName && <small className="field-error">{fieldErrors.collegeName}</small>}
                </label>

                <label className="auth-field">
                  <span>Campus code</span>
                  <input
                    type="text"
                    value={campusCode}
                    onChange={(e) => setCampusCode(e.target.value)}
                    placeholder="NIT-CAMPUS"
                  />
                  {fieldErrors.campusCode && <small className="field-error">{fieldErrors.campusCode}</small>}
                </label>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>College email domain</span>
                  <input
                    type="text"
                    value={officialEmailDomain}
                    onChange={(e) => setOfficialEmailDomain(e.target.value)}
                    placeholder="college.ac.in"
                  />
                  {fieldErrors.officialEmailDomain && <small className="field-error">{fieldErrors.officialEmailDomain}</small>}
                </label>

                <label className="auth-field">
                  <span>College website</span>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://www.college.ac.in"
                  />
                  {fieldErrors.websiteUrl && <small className="field-error">{fieldErrors.websiteUrl}</small>}
                </label>
              </div>

              <label className="auth-field">
                <span>Complete college address</span>
                <input
                  type="text"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="Campus Road, Sector 4"
                />
                {fieldErrors.addressLine && <small className="field-error">{fieldErrors.addressLine}</small>}
              </label>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>City</span>
                  <input
                    type="text"
                    value={collegeCity}
                    onChange={(e) => setCollegeCity(e.target.value)}
                    placeholder="Tiruchirappalli"
                  />
                  {fieldErrors.city && <small className="field-error">{fieldErrors.city}</small>}
                </label>

                <label className="auth-field">
                  <span>State</span>
                  <input
                    type="text"
                    value={collegeState}
                    onChange={(e) => setCollegeState(e.target.value)}
                    placeholder="Tamil Nadu"
                  />
                  {fieldErrors.state && <small className="field-error">{fieldErrors.state}</small>}
                </label>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>PIN code</span>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="620015"
                  />
                  {fieldErrors.pinCode && <small className="field-error">{fieldErrors.pinCode}</small>}
                </label>

                <label className="auth-field">
                  <span>Country</span>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                  />
                  {fieldErrors.country && <small className="field-error">{fieldErrors.country}</small>}
                </label>
              </div>

              <div className="auth-grid-two">
                <label className="auth-field">
                  <span>College type</span>
                  <select value={collegeType} onChange={(e) => setCollegeType(e.target.value)}>
                    <option value="Engineering & Technology">Engineering & Technology</option>
                    <option value="University">University</option>
                    <option value="Arts & Science">Arts & Science</option>
                    <option value="Medical & Health Sciences">Medical & Health Sciences</option>
                    <option value="Management">Management</option>
                    <option value="Polytechnic">Polytechnic</option>
                    <option value="Other">Other</option>
                  </select>
                  {fieldErrors.collegeType && <small className="field-error">{fieldErrors.collegeType}</small>}
                </label>

                <label className="auth-field">
                  <span>Designated campus delivery point</span>
                  <input
                    type="text"
                    value={deliveryPoint}
                    onChange={(e) => setDeliveryPoint(e.target.value)}
                    placeholder="Main Academic Gate"
                  />
                  {fieldErrors.deliveryPoint && <small className="field-error">{fieldErrors.deliveryPoint}</small>}
                </label>
              </div>

              <label className="auth-field">
                <span>Institution affiliation or recognition details</span>
                <input
                  type="text"
                  value={affiliationDetails}
                  onChange={(e) => setAffiliationDetails(e.target.value)}
                  placeholder="Institute of National Importance / AICTE & UGC Recognized"
                />
                {fieldErrors.affiliationDetails && <small className="field-error">{fieldErrors.affiliationDetails}</small>}
              </label>

              <label className="auth-field">
                <span>Administrator password</span>
                <div className="password-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Create a strong password"
                  />
                  <button
                    className="password-toggle"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
              </label>

              <button className="primary-action auth-submit" type="submit" disabled={loading}>
                {loading ? <Loader2 size={17} className="spin" /> : <Building2 size={17} />}
                {loading ? 'Submitting registration...' : 'Register College & Admin'}
              </button>
            </form>
          )}

          {(view === 'register-student' || view === 'register-college-admin') && registrationResult && (
            <div className="registration-success-box">
              <BadgeCheck size={34} />
              <h3>Registration Recorded</h3>
              <p>
                Registered <b>{registrationResult.user.fullName}</b> ({registrationResult.user.email}) with role{' '}
                <b>{registrationResult.user.role}</b>.
              </p>
              {registrationResult.user.college && (
                <p>
                  Campus: <b>{registrationResult.user.college.name}</b> · Serviceability:{' '}
                  <b>{registrationResult.user.college.serviceabilityStatus}</b>
                </p>
              )}
              <div className="registration-success-actions">
                <button className="primary-action" type="button" onClick={() => onNavigate('verify-email')}>
                  Verify Email Token
                </button>
                <button className="secondary-dark-action" type="button" onClick={() => onNavigate('login')}>
                  Go to Sign In
                </button>
              </div>
            </div>
          )}

          {view === 'verify-email' && (
            <div className="auth-form">
              <div className="auth-form-header">
                <span className="section-kicker">Email confirmation</span>
                <h1>Verify Your Email</h1>
                <p>Enter the verification token delivered to your inbox to activate your Wolfy account.</p>
              </div>

              <form className="auth-form" onSubmit={submitVerifyEmail}>
                <label className="auth-field">
                  <span>Verification token</span>
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Paste verification token"
                  />
                </label>
                <button className="primary-action auth-submit" type="submit" disabled={loading}>
                  {loading ? <Loader2 size={17} className="spin" /> : <MailCheck size={17} />}
                  {loading ? 'Verifying...' : 'Verify Email'}
                </button>
              </form>

              <form className="auth-subform" onSubmit={submitResendVerification}>
                <label className="auth-field">
                  <span>Need a new verification link?</span>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Enter your registered email"
                  />
                </label>
                <button className="secondary-dark-action" type="submit" disabled={loading}>
                  Resend Verification Email
                </button>
              </form>
            </div>
          )}

          {view === 'forgot-password' && (
            <form className="auth-form" onSubmit={submitForgotPassword}>
              <div className="auth-form-header">
                <span className="section-kicker">Account recovery</span>
                <h1>Forgot Password</h1>
                <p>Enter your email address to request a single-use password reset link.</p>
              </div>

              <label className="auth-field">
                <span>Registered email</span>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@college.edu"
                />
              </label>

              <button className="primary-action auth-submit" type="submit" disabled={loading}>
                {loading ? <Loader2 size={17} className="spin" /> : <KeyRound size={17} />}
                {loading ? 'Processing...' : 'Send Reset Instructions'}
              </button>

              <p className="auth-footer-note">
                Already have a reset token?{' '}
                <button type="button" onClick={() => onNavigate('reset-password')}>
                  Enter Reset Token
                </button>
              </p>
            </form>
          )}

          {view === 'reset-password' && (
            <form className="auth-form" onSubmit={submitResetPassword}>
              <div className="auth-form-header">
                <span className="section-kicker">Reset credentials</span>
                <h1>Set a New Password</h1>
                <p>Resetting your password revokes all existing active sessions across devices.</p>
              </div>

              <label className="auth-field">
                <span>Password reset token</span>
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Paste password reset token"
                />
              </label>

              <label className="auth-field">
                <span>New password</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower & number/symbol"
                />
              </label>

              <button className="primary-action auth-submit" type="submit" disabled={loading}>
                {loading ? <Loader2 size={17} className="spin" /> : <ShieldCheck size={17} />}
                {loading ? 'Updating password...' : 'Reset Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
