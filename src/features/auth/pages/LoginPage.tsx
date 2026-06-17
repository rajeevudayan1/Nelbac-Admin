import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { login } from '../../../services/api/auth.api'
import { setTokens } from '../../../services/http/tokenStorage'

const REASON_MESSAGES: Record<string, string> = {
  permissions_changed: 'Your access was updated. Please sign in again to continue.',
  session_revoked: 'Your session has ended. Please sign in again.',
}

export function LoginPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')

  const reason = searchParams.get('reason')
  const reasonMessage = reason ? REASON_MESSAGES[reason] : null

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (tokens) => {
      setTokens(tokens.access_token, tokens.refresh_token)
      // Drop any identity/permissions cached from a previous session in this tab.
      queryClient.removeQueries({ queryKey: ['me'] })
      navigate('/')
    },
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    mutation.mutate({ username_or_email: usernameOrEmail, password })
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={handleSubmit}>
        <h1>NelBac Admin</h1>
        <p>Sign in with your admin account.</p>

        {reasonMessage ? <div className="info-banner">{reasonMessage}</div> : null}

        <label htmlFor="username">Username or Email</label>
        <input
          id="username"
          type="text"
          value={usernameOrEmail}
          onChange={(event) => setUsernameOrEmail(event.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <button type="submit" className="primary-btn" disabled={mutation.isPending}>
          {mutation.isPending ? 'Signing in...' : 'Sign In'}
        </button>

        {mutation.isError ? <span className="error-text">Invalid credentials or missing API connection.</span> : null}
      </form>
    </div>
  )
}
