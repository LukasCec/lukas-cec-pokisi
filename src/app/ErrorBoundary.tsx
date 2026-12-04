import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-5 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-100">
        <h1 className="text-lg font-semibold">Niečo sa pokazilo</h1>
        <p className="mt-1 text-sm">Tvoje uložené dáta sú v poriadku. Skús sa vrátiť na prehľad.</p>
        <pre className="mt-3 max-w-full overflow-x-auto text-xs whitespace-pre-wrap">{this.state.error.message}</pre>
        <a
          href="#/"
          onClick={() => this.setState({ error: null })}
          className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white"
        >
          Späť na prehľad
        </a>
      </div>
    )
  }
}
