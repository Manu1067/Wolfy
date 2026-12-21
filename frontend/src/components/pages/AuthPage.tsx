import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Shield,
  Store,
  UserPlus,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { useAuthStore } from '../../store/authStore'
import { loginUser } from '../../api/authApi'
import { FoodEmojiBackground } from '../ui/FoodEmojiBackground'
import type { RouteView } from '../../types/app'

export function AuthPage({
  initialTab = 'login',
  onNavigate,
}: {
  initialTab?: 'login' | 'register' | 'forgot'
  onNavigate: (view: RouteView) => void
}) {
  const colleges = useWolfyStore((s) => s.colleges)
  const demoLogin = useWolfyStore((s) => s.demoLogin)
  const registerDemoStudent = useWolfyStore((s) => s.registerDemoStudent)
  const showToast = useWolfyStore((s) => s.showToast)
  const setAuthSession = useAuthStore((s) => s.setAuthSession)
  const clearBackendSession = useAuthStore((s) => s.clearSession)

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(initialTab)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Login state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Register state
  const [fullName, setFullName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [collegeId, setCollegeId] = useState(colleges[0]?.id ?? '')
  const [department, setDepartment] = useState('Computer Science & Engineering')
  const [yearOfStudy, setYearOfStudy] = useState('3rd Year')
  const [studentIdCode, setStudentIdCode] = useState('')

  // Forgot state
  const [forgotEmail, setForgotEmail] = useState('')

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!email.trim() || !password) {
      setError('Enter both email and password.')
      return
    }
    // Check demo credentials first for seamless prototype usage
    const demoRes = demoLogin(email)
    if (demoRes.ok && demoRes.user) {
      clearBackendSession()
      if (demoRes.user.role === 'ADMIN') onNavigate('admin')
      else if (demoRes.user.role === 'COLLEGE_ADMIN') onNavigate('college-admin')
      else if (demoRes.user.role === 'RESTAURANT_PARTNER') onNavigate('partner')
      else onNavigate('dashboard')
      return
    }
    // Fall back to live Spring Boot backend login if available
    try {
      const response = await loginUser({ email: email.trim(), password })
      useWolfyStore.setState({ currentDemoUser: null })
      setAuthSession(response)
      showToast('Signed in via live WOLFY backend!')
      if (response.user.role === 'COLLEGE_ADMIN') onNavigate('college-admin')
      else if (response.user.role === 'PLATFORM_ADMIN') onNavigate('admin')
      else onNavigate('dashboard')
    } catch {
      setError('Account not found. Try a demo credential below or start the Spring Boot backend for live DB accounts.')
    }
  }

  const handleRegister = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (fullName.trim().length < 2) return setError('Enter your full name.')
    if (!regEmail.includes('@')) return setError('Enter a valid email address.')
    if (phone.trim().length < 8) return setError('Enter a valid phone number.')
    if (regPassword.length < 6) return setError('Password must be at least 6 characters.')
    if (!studentIdCode.trim()) return setError('Enter your student ID / roll number.')

    const created = registerDemoStudent({
      fullName,
      email: regEmail,
      phone,
      collegeId,
      department,
      yearOfStudy,
      studentIdCode,
    })
    showToast(`Welcome ${created.fullName}! Student verification is pending admin approval.`)
    onNavigate('dashboard')
  }

  const handleForgot = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!forgotEmail.includes('@')) return setError('Enter a valid email address.')
    setSuccess(`Prototype note: Password reset instructions simulated for ${forgotEmail}. Configure SMTP on the Spring Boot backend for real emails.`)
  }

  const quickLogin = (demoEmail: string, target: RouteView) => {
    setError(null)
    const res = demoLogin(demoEmail)
    if (res.ok) {
      clearBackendSession()
      onNavigate(target)
    } else {
      setError(res.error ?? 'Unable to sign in with this demo account.')
    }
  }

  return (
    <div className="wolfy-container flex flex-col gap-4 py-5 sm:py-7">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#17233D] hover:text-[#FC8019]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </button>

      {/* Card-level wrapper ensures both decorative sticker columns match exact card top & bottom */}
      <div className="relative w-full overflow-x-clip">
        <FoodEmojiBackground />

        <div className="relative z-10 mx-auto grid w-full max-w-[1040px] grid-cols-1 overflow-hidden rounded-[20px] border border-[#EAE2D8] bg-white shadow-[0_8px_30px_rgba(23,35,61,0.08)] lg:grid-cols-12">
        {/* Left brand panel */}
        <div className="flex flex-col justify-between bg-[#17233D] p-7 text-white lg:col-span-5">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <img src="/brand/wolfy-logo.jpg" alt="WOLFY" className="h-11 w-11 rounded-2xl object-cover" />
              <div>
                <p className="font-display text-xl font-extrabold">
                  WOLF<span className="text-[#FC8019]">Y</span>
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                  Campus Connect
                </p>
              </div>
            </div>
            <h1 className="font-display text-2xl font-extrabold leading-tight">
              Verified Access for <span className="text-[#FC8019]">Every Campus Role.</span>
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Unverified accounts never receive student-exclusive discounts automatically — college verification protects partner offers.
            </p>

            {/* Quick Demo Login Cards */}
            <div className="mt-5 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                One-Click Hackathon Demo Logins
              </p>
              <button
                type="button"
                onClick={() => quickLogin('student@iiitt.ac.in', 'dashboard')}
                className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-left text-xs transition hover:bg-[#FC8019]"
              >
                <GraduationCap className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Verified Student (IIIT Trichy)</p>
                  <p className="text-slate-300">student@iiitt.ac.in</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('collegeadmin@iiitt.ac.in', 'college-admin')}
                className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-left text-xs transition hover:bg-[#FC8019]"
              >
                <Building2 className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">College Admin (IIIT Trichy)</p>
                  <p className="text-slate-300">collegeadmin@iiitt.ac.in</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('admin@wolfy.demo', 'admin')}
                className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-left text-xs transition hover:bg-[#FC8019]"
              >
                <Shield className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Platform Admin Console</p>
                  <p className="text-slate-300">admin@wolfy.demo</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('partner@wolfy.demo', 'partner')}
                className="flex w-full items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-left text-xs transition hover:bg-[#FC8019]"
              >
                <Store className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Restaurant Partner Portal</p>
                  <p className="text-slate-300">partner@wolfy.demo</p>
                </div>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('register-college')}
            className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/30 py-2.5 text-xs font-bold text-slate-200 transition hover:border-[#FC8019] hover:text-[#FC8019]"
          >
            <Building2 className="h-4 w-4" /> Register a New College Instead
          </button>
        </div>

        {/* Right form panel — natural top-to-bottom flow (28px gap from tabs to heading) */}
        <div className="flex flex-col p-7 sm:p-9 lg:col-span-7">
          <div className="mb-7 flex gap-2 rounded-xl bg-[#FFF9F3] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('login')
                setError(null)
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === 'login' ? 'bg-white text-[#17233D] shadow-xs' : 'text-slate-500'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register')
                setError(null)
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === 'register' ? 'bg-white text-[#17233D] shadow-xs' : 'text-slate-500'
              }`}
            >
              Student Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('forgot')
                setError(null)
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === 'forgot' ? 'bg-white text-[#17233D] shadow-xs' : 'text-slate-500'
              }`}
            >
              Forgot Password
            </button>
          </div>

          <div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#17233D]">Welcome back</h2>
                <p className="text-xs text-slate-500">Sign in with your college email or one-click demo role.</p>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#17233D]">Email address</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@iiitt.ac.in"
                  className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/50 px-3.5 py-2.5 text-sm text-[#17233D]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#17233D]">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (any value for demo emails)"
                  className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/50 px-3.5 py-2.5 text-sm text-[#17233D]"
                />
              </label>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FC8019] py-3 text-sm font-bold text-white transition hover:bg-[#E06B0A]"
              >
                <KeyRound className="h-4 w-4" /> Sign In
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#17233D]">Create Student Account</h2>
                <p className="text-xs text-slate-500">
                  New accounts start as <strong>Pending Verification</strong> until approved by your college/admin.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Full name</span>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Kumar" className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Phone number</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">College email</span>
                  <input type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="you@iiitt.ac.in" className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Select college</span>
                  <select value={collegeId} onChange={(e) => setCollegeId(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] bg-white px-3 py-2 text-sm">
                    {colleges.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.approvalStatus})</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Department</span>
                  <input value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Year of study</span>
                  <select value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] bg-white px-3 py-2 text-sm">
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                    <option>Postgraduate / PhD</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Student ID / Roll No.</span>
                  <input value={studentIdCode} onChange={(e) => setStudentIdCode(e.target.value)} placeholder="2024BCS042" className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Password</span>
                  <input type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="Min 6 characters" className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-800">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Your application enters the Admin Verification Queue. You can browse & order immediately; student-exclusive coupons unlock upon approval.</span>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FC8019] py-3 text-sm font-bold text-white transition hover:bg-[#E06B0A]"
              >
                <UserPlus className="h-4 w-4" /> Register Student Account
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#17233D]">Reset Password</h2>
                <p className="text-xs text-slate-500">Enter your registered email address to request a reset link.</p>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#17233D]">Email address</span>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#17233D] py-3 text-sm font-bold text-white hover:bg-[#223254]"
              >
                Send Reset Instructions
              </button>
            </form>
          )}
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
