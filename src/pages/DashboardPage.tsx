import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { usePolled } from '../usePolled'
import type { DashboardData } from '../types'

export default function DashboardPage() {
  const { data, error } = usePolled<DashboardData>('/api/dashboard/', 5000)

  if (error && !data) return <p className="error" role="alert">{error}</p>
  if (!data) return <p>Loading…</p>

  const utilisation = data.total_storage
    ? Math.round((data.occupied / data.total_storage) * 100)
    : 0
  const chartData = data.history.map((h) => ({
    date: h.date.slice(5),
    Occupied: h.occupied,
    Free: h.free,
  }))

  return (
    <div>
      <h1 style={{ fontSize: '1.3rem' }}>Auditor dashboard</h1>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="stats">
        <div className="stat">
          <span className="stat-value" data-testid="stat-total">{data.total_storage}</span>
          <span>Storage locations</span>
        </div>
        <div className="stat">
          <span className="stat-value" data-testid="stat-occupied">{data.occupied}</span>
          <span>Occupied</span>
        </div>
        <div className="stat">
          <span className="stat-value" data-testid="stat-free">{data.free}</span>
          <span>Free</span>
        </div>
        <div className="stat">
          <span className="stat-value">{utilisation}%</span>
          <span>Utilisation</span>
        </div>
      </div>

      <h2>Last seven days</h2>
      <div className="chart" role="img"
        aria-label="Occupied and free storage locations over the last seven days">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis allowDecimals={false} domain={[0, data.total_storage]} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="Occupied" stroke="#c62828" strokeWidth={2} />
            <Line type="monotone" dataKey="Free" stroke="#2e7d32" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="muted">
        How daily values are defined: each past day is an end-of-day count of occupied and free
        storage locations (A1, the transfer point, is excluded, so capacity is{' '}
        {data.total_storage}). Past days are reproducible sample history created by the seed
        command. Today's point is calculated live from the current stock, so it always matches the
        counts above. A day with no stored value is shown as a gap.
      </p>

      <div className="table-wrap">
        <table>
          <caption>Daily values</caption>
          <thead>
            <tr><th>Date</th><th>Occupied</th><th>Free</th><th>Source</th></tr>
          </thead>
          <tbody>
            {data.history.map((h) => (
              <tr key={h.date}>
                <td>{h.date}</td>
                <td>{h.occupied ?? '–'}</td>
                <td>{h.free ?? '–'}</td>
                <td>{h.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Pallets in stock</h2>
      <div className="table-wrap">
        <table data-testid="pallet-table">
          <thead>
            <tr>
              <th>Location</th><th>Pallet</th><th>Barcode</th><th>Item</th><th>Qty</th><th>Loaded</th>
            </tr>
          </thead>
          <tbody>
            {data.pallets.length === 0 && (
              <tr><td colSpan={6}>No pallets in stock.</td></tr>
            )}
            {data.pallets.map((p) => (
              <tr key={p.id}>
                <td>{p.location}</td>
                <td>{p.pallet_number}</td>
                <td>{p.barcode}</td>
                <td>{p.item_name}</td>
                <td>{p.quantity}</td>
                <td>{new Date(p.loaded_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Recent activity</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Time</th><th>Action</th><th>Pallet</th><th>Location</th><th>By</th></tr>
          </thead>
          <tbody>
            {data.recent_movements.length === 0 && (
              <tr><td colSpan={5}>No activity yet.</td></tr>
            )}
            {data.recent_movements.map((m, i) => (
              <tr key={`${m.timestamp}-${i}`}>
                <td>{new Date(m.timestamp).toLocaleString()}</td>
                <td>{m.action}</td>
                <td>{m.pallet_number}</td>
                <td>{m.location}</td>
                <td>{m.by ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}