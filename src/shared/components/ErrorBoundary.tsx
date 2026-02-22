import type { PropsWithChildren, ReactNode } from 'react'
import { Component } from 'react'

interface ErrorBoundaryState {
  hasError: boolean
}

interface ErrorBoundaryProps extends PropsWithChildren {
  fallback?: ReactNode
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Application error captured by ErrorBoundary:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <section className="page-section centered">
            <h1>Something went wrong</h1>
            <p>Please refresh the page and try again.</p>
          </section>
        )
      )
    }

    return this.props.children
  }
}
