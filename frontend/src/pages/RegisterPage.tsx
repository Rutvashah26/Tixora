import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Sparkles, UserPlus } from 'lucide-react'
import { Field } from '../components/Field'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../api/client'

export default function RegisterPage() {
  const { signUp, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{
    name?: string
    email?: string
    password?: string
    confirm?: string
    form?: string
  }>({})
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: typeof errors = {}
    if (!name.trim()) nextErrors.name = 'Name is required'
    if (!email.trim()) nextErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = 'Enter a valid email'
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters'
    if (password !== confirm) nextErrors.confirm = 'Passwords do not match'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await signUp(name.trim(), email.trim(), password)
      toast.push('Account created. Welcome!', 'success')
      navigate('/', { replace: true })
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to register'
      setErrors({ form: message })
      toast.push(message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-md flex-col justify-center px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-1/4 h-64 rounded-full bg-teal-500/10 blur-3xl"
      />
      <div className="glass-panel relative p-6 sm:p-8">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef1f7] text-[#3b4661]">
          <Sparkles className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-2xl font-bold text-[#141418]">Create an account</h1>
        <p className="mt-1 text-sm text-[#6c6a75]">It takes less than a minute.</p>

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
            label="Full name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={errors.name}
          />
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
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            hint="At least 8 characters"
          />
          <Field
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            error={errors.confirm}
          />
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#6c6a75]">
          Already registered?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#111115] underline decoration-black/20 underline-offset-2 hover:decoration-black/60"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
