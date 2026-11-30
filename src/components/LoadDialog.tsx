import { useState, type FormEvent, type ReactNode } from 'react'
import { api, ApiError } from '../api'
import type { LoadRequest, WarehouseLocation } from '../types'

interface Props {
  freeLocations: string[]
  initialLocation: string
  onClose: () => void
  onLoaded: (message: string) => void
}

function Field(props: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={props.id}>{props.label}</label>
      {props.children}
      {props.error && <p className="error" role="alert">{props.error}</p>}
    </div>
  )
}

export default function LoadDialog({ freeLocations, initialLocation, onClose, onLoaded }: Props) {
  const [form, setForm] = useState({
    pallet_number: '',
    barcode: '',
    item_name: '',
    quantity: '1',
    location: freeLocations.includes(initialLocation) ? initialLocation : freeLocations[0] ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    setMessage('')
    setBusy(true)
    const body: LoadRequest = {
      pallet_number: form.pallet_number.trim(),
      barcode: form.barcode.trim(),
      item_name: form.item_name.trim(),
      quantity: Number(form.quantity),
      location: form.location,
    }
    try {
      await api<WarehouseLocation>('/api/pallets/load/', { method: 'POST', body })
      onLoaded(
        `Pallet ${body.pallet_number} was palletized at A1 and moved by the shuttle to ${body.location}.`,
      )
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors ?? {})
        setMessage(err.message)
      } else {
        setMessage('Cannot reach the server. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overlay">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="load-title">
        <h2 id="load-title">Load pallet</h2>
        <form onSubmit={onSubmit}>
          <Field id="pallet_number" label="Pallet number" error={errors.pallet_number}>
            <input id="pallet_number" value={form.pallet_number}
              onChange={(e) => update('pallet_number', e.target.value)} required />
          </Field>
          <Field id="barcode" label="Barcode" error={errors.barcode}>
            <input id="barcode" value={form.barcode}
              onChange={(e) => update('barcode', e.target.value)} required />
          </Field>
          <Field id="item_name" label="Item name" error={errors.item_name}>
            <input id="item_name" value={form.item_name}
              onChange={(e) => update('item_name', e.target.value)} required />
          </Field>
          <Field id="quantity" label="Quantity" error={errors.quantity}>
            <input id="quantity" type="number" min={1} step={1} value={form.quantity}
              onChange={(e) => update('quantity', e.target.value)} required />
          </Field>
          <Field id="location" label="Destination location" error={errors.location}>
            <select id="location" value={form.location}
              onChange={(e) => update('location', e.target.value)} required>
              {freeLocations.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </Field>
          {freeLocations.length === 0 && (
            <p className="error" role="alert">No free storage locations right now.</p>
          )}
          {message && <p className="error" role="alert">{message}</p>}
          <div className="row" style={{ marginTop: '1rem' }}>
            <button type="submit" className="primary" disabled={busy || freeLocations.length === 0}>
              {busy ? 'Loading…' : 'Load'}
            </button>
            <button type="button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  )
}