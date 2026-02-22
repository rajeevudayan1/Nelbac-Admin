import { useMutation } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../../../services/api/auth.api'
import { setTokens } from '../../../services/http/tokenStorage'

export function LoginPage() {
  const navigate = useNavigate()
  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (tokens) => {
      setTokens(tokens.access_token, tokens.refresh_token)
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
