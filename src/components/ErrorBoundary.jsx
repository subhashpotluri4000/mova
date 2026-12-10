import { Component } from 'react'

/**
 * Catches a crash in one screen so the person sees a friendly message instead of a blank white page.
 * `resetKey` (the page address) clears the error when they go somewhere else.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) { return { error } }

  componentDidCatch(error, info) { console.error('MOVA screen crashed:', error, info?.componentStack) }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const details = `${error?.name ?? 'Error'}: ${error?.message ?? error}\nPage: ${location.pathname}\nBrowser: ${navigator.userAgent}`
    return (
      <div className="ap-card p-4 mx-auto text-center" style={{ maxWidth: 480, marginTop: this.props.full ? '12vh' : '3rem' }} role="alert">
        <h2 className="fs-5 mb-2">Something went wrong on this screen</h2>
        <p className="text-muted-2 mb-3">Nothing was lost. Reload the page and it should work again. If it keeps happening, send the details below to Subhash.</p>
        <div className="d-flex gap-2 justify-content-center mb-3">
          <button className="btn btn-primary" onClick={() => location.reload()}>Reload page</button>
          {!this.props.full && <button className="btn btn-outline-secondary" onClick={() => { location.href = '/dashboard' }}>Go to dashboard</button>}
        </div>
        <details className="text-start"><summary className="text-faint" style={{ fontSize: '0.78rem', cursor: 'pointer' }}>Details for support</summary>
          <pre style={{ fontSize: '0.72rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: '0.5rem 0 0' }}>{details}</pre>
        </details>
      </div>
    )
  }
}
