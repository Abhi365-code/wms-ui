import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../api'
import { useAuth } from '../AuthContext'
import LoadDialog from '../components/LoadDialog'
import type { WarehouseLocation } from '../types'

const COLUMNS = ['A', 'B', 'C', 'D', 'E']
const ROWS = [1, 2, 3, 4, 5]
const POLL_MS = 3000

interface Notice {
  kind: 'success' | 'error'
  text: string
}

export default function MapPage() {
  const { hasRole } = useAuth()
  const canOperate = hasRole('admin', 'technician')

  const [locations, setLocations] = useState<WarehouseLocation[]>([])
  const [loadError, setLoadError] = useState('')
  const [updatedAt, setUpdatedAt] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [confirmUnload, setConfirmUnload] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const refresh = useCallback(async () => {
    try {
      const data = await api<WarehouseLocation[]>('/api/map/')
      setLocations(data)
      setLoadError('')
      setUpdatedAt(new Date().toLocaleTimeString())
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Cannot reach the server.')
    }
  }, [])

  
   // Fetch right away, then poll so changes from other sessions show up within seconds.
  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0)
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh()
    }, POLL_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [refresh])

  async function doUnload(code: string) {
    setBusy(true)
    setNotice(null)
    try {
      const res = await api<{ detail: string }>('/api/pallets/unload/', {
        method: 'POST',
        body: { location: code },
      })
      setNotice({
        kind: 'success',
        text: `${res.detail} The shuttle returned it to A1 and it has left stock.`,
      })
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'Cannot reach the server.',
      })
    } finally {
      setConfirmUnload(false)
      setBusy(false)
      void refresh()
    }
  }

  const byCode = new Map(locations.map((l) => [l.code, l]))
  const freeLocations = locations
    .filter((l) => !l.is_transfer && !l.occupied)
    .map((l) => l.code)
  const selectedLoc = selected ? byCode.get(selected) : undefined

  return (
    <div>
      <div className="toolbar">
        <h1 style={{ margin: 0, fontSize: '1.3rem' }}>Warehouse floor</h1>
        <div className="legend" aria-label="Legend">
          <span className="l-free">Free</span>
          <span className="l-occupied">Occupied</span>
          <span className="l-transfer">A1 Transfer point</span>
        </div>
        <span className="spacer" />
        {canOperate && (
          <button className="primary" onClick={() => { setNotice(null); setDialogOpen(true) }}>
            Load pallet
          </button>
        )}
      </div>

      <p className="muted">
        Refreshes automatically every {POLL_MS / 1000} s{updatedAt && ` · last updated ${updatedAt}`}
      </p>

      {loadError && <p className="error" role="alert">{loadError}</p>}
      {notice && (
        <p className={`notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}

      <div className="layout">
        <div className="grid" aria-label="Warehouse floor map">
          {ROWS.flatMap((row) =>
            COLUMNS.map((col) => {
              const code = `${col}${row}`
              const loc = byCode.get(code)
              const state = !loc ? 'unknown' : loc.is_transfer ? 'transfer' : loc.occupied ? 'occupied' : 'free'
              const label = { unknown: '…', transfer: 'Transfer', occupied: 'Occupied', free: 'Free' }[state]
              return (
                <button
                  key={code}
                  type="button"
                  data-testid={`cell-${code}`}
                  aria-label={`${code} ${label}`}
                  className={`cell ${state}${selected === code ? ' selected' : ''}`}
                  onClick={() => { setSelected(code); setConfirmUnload(false) }}
                >
                  <span className="code">{code}</span>
                  <span className="state">{label}</span>
                  {loc?.pallet && <span className="sub">{loc.pallet.pallet_number}</span>}
                </button>
              )
            }),
          )}
        </div>

        <aside className="details" aria-live="polite">
          {!selectedLoc && <p>Select a location to see its details.</p>}

          {selectedLoc?.is_transfer && (
            <>
              <h2>A1 · Transfer point</h2>
              <p>
                Pallets are palletized here, then the shuttle moves them to storage. Unloaded
                pallets return here. A1 cannot store pallets.
              </p>
            </>
          )}

          {selectedLoc && !selectedLoc.is_transfer && !selectedLoc.pallet && (
            <>
              <h2>{selectedLoc.code} · Free</h2>
              <p>No pallet is stored here.</p>
              {canOperate && (
                <button className="primary" onClick={() => { setNotice(null); setDialogOpen(true) }}>
                  Load pallet here
                </button>
              )}
            </>
          )}

          {selectedLoc?.pallet && (
            <>
              <h2>{selectedLoc.code} · Occupied</h2>
              <dl>
                <dt>Pallet number</dt><dd>{selectedLoc.pallet.pallet_number}</dd>
                <dt>Barcode</dt><dd>{selectedLoc.pallet.barcode}</dd>
                <dt>Item</dt><dd>{selectedLoc.pallet.item_name}</dd>
                <dt>Quantity</dt><dd>{selectedLoc.pallet.quantity}</dd>
                <dt>Loaded at</dt><dd>{new Date(selectedLoc.pallet.loaded_at).toLocaleString()}</dd>
              </dl>
              {canOperate && !confirmUnload && (
                <button className="danger" onClick={() => setConfirmUnload(true)}>Unload</button>
              )}
              {canOperate && confirmUnload && (
                <div>
                  <p>Unload pallet {selectedLoc.pallet.pallet_number} from {selectedLoc.code}?</p>
                  <div className="row">
                    <button className="danger" disabled={busy}
                      onClick={() => doUnload(selectedLoc.code)}>
                      {busy ? 'Unloading…' : 'Confirm unload'}
                    </button>
                    <button onClick={() => setConfirmUnload(false)}>Cancel</button>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {dialogOpen && (
        <LoadDialog
          freeLocations={freeLocations}
          initialLocation={selected ?? ''}
          onClose={() => setDialogOpen(false)}
          onLoaded={(text) => {
            setDialogOpen(false)
            setNotice({ kind: 'success', text })
            void refresh()
          }}
        />
      )}
    </div>
  )
}