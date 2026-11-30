export type Role = 'admin' | 'auditor' | 'technician'

export interface User {
  id: number
  username: string
  role: Role
}

export interface Pallet {
  id: number
  pallet_number: string
  barcode: string
  item_name: string
  quantity: number
  loaded_at: string
}

export interface WarehouseLocation {
  code: string
  is_transfer: boolean
  occupied: boolean
  pallet: Pallet | null
}

export interface LoadRequest {
  pallet_number: string
  barcode: string
  item_name: string
  quantity: number
  location: string
}

export interface Shuttle {
  identifier: string
  status: string
  battery_percent: number
}

export interface HistoryPoint {
  date: string
  occupied: number | null
  free: number | null
  source: 'live' | 'snapshot' | 'missing'
}

export interface Movement {
  action: 'load' | 'unload'
  pallet_number: string
  location: string
  by: string | null
  timestamp: string
}

export interface DashboardData {
  total_storage: number
  occupied: number
  free: number
  history: HistoryPoint[]
  pallets: (Pallet & { location: string })[]
  recent_movements: Movement[]
}

export interface ManagedUser {
  id: number
  username: string
  role: Role
  is_active: boolean
  date_joined: string
}