import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, ShieldCheck } from 'lucide-react'
import DottedWaves from '../components/DottedWaves'
import { Field } from '../components/Field'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../api/client'

export default function LoginPage() {
  const { signIn, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: typeof errors = {}
    if (!email.trim()) nextErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = 'Enter a valid email'
    if (!password) nextErrors.password = 'Password is required'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
      toast.push('Welcome back!', 'success')
      const from = (location.state as { from?: string } | null)?.from ?? '/'
      navigate(from, { replace: true })
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to sign in'
      setErrors({ form: message })
      toast.push(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-[calc(100svh-4rem)] w-full flex-col justify-center overflow-hidden py-12">
      {/* Rolling dotted-waves backdrop (login page only). The violet dots
          blend with the lavender/peach page gradients. The mask only
          fades the outermost edges, so the shade stays even across the
          whole page (no empty white oval behind the card), matching the
          fixed body background in index.css. */}
      <DottedWaves className="[mask-image:radial-gradient(85%_75%_at_50%_50%,black_60%,transparent_100%)]" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-10 top-16 h-64 w-64 rounded-full bg-[#cdb9de]/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 right-10 h-64 w-64 rounded-full bg-[#eed3c8]/35 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-md px-4">
        <div className="glass-panel relative p-6 sm:p-8">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef1f7] text-[#3b4661]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-[#141418]">Welcome back</h1>
          <p className="mt-1 text-sm text-[#6c6a75]">
            Sign in to book tickets and manage your bookings.
          </p>

          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            {errors.form && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700"
              >
                {errors.form}
              </div>
            )}
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
            />
            <Field
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
            />
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#6c6a75]">
            New here?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#111115] underline decoration-black/20 underline-offset-2 hover:decoration-black/60"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
