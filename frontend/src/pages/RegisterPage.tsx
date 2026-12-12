import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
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
    <div className="tixora-glass-panel mx-auto max-w-md rounded-2xl p-6 sm:p-7">
      <h1 className="text-2xl font-bold text-white">Create an account</h1>
      <p className="mt-1 text-sm text-[#C7E6E4]">It takes less than a minute.</p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {errors.form && (
          <div role="alert" className="rounded-xl border border-rose-400/45 bg-[#2A0E16]/90 px-3 py-2 text-sm text-rose-100">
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
        <button
          type="submit"
          disabled={submitting}
          className="tixora-cta-btn w-full rounded-xl px-4 py-2.5 text-sm font-bold"
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-5 border-t border-white/10 pt-4 text-center text-sm text-[#C7E6E4]">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-[#6CE7DD] transition hover:text-[#FAFFB2]">
          Sign in
        </Link>
      </p>
    </div>
  )
}
