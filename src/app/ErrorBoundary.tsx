import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Icon } from '@/shared/ui'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** Render xatolarini ushlab, oq ekran o'rniga tiklash tugmasini ko'rsatadi */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Render error:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-50 p-6 text-center">
          <div className="rounded-2xl bg-white p-4 text-danger-500 shadow-card">
            <Icon name="alert" className="h-8 w-8" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-ink-900">Xatolik yuz berdi</h1>
            <p className="mt-1 max-w-md text-sm text-ink-500">{this.state.error.message}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => this.setState({ error: null })}
              className="rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
            >
              Qayta urinish
            </button>
            <button
              onClick={() => window.location.reload()}
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
