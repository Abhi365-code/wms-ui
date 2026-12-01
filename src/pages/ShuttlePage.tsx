import { usePolled } from '../usePolled'
import type { Shuttle } from '../types'

export default function ShuttlePage() {
  const { data, error } = usePolled<Shuttle>('/api/shuttle/', 10000)

  return (
    <div>
      <h1 style={{ fontSize: '1.3rem' }}>Shuttle status</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && (
        <dl className="card-dl">
          <dt>Identifier</dt>
          <dd data-testid="shuttle-id">{data.identifier}</dd>
          <dt>Status</dt>
          <dd data-testid="shuttle-status">{data.status}</dd>
          <dt>Battery</dt>
          <dd>
            <progress max={100} value={data.battery_percent} aria-label="Battery level" />{' '}
            {data.battery_percent}%
          </dd>
        </dl>
      )}
    </div>
  )
}