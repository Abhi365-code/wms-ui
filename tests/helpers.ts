import { expect, type APIRequestContext, type Page } from '@playwright/test'

export type RoleKey = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'

export const API = (process.env.API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export function creds(role: RoleKey) {
  const username = process.env[`EVAL_${role}_USERNAME`]
  const password = process.env[`EVAL_${role}_PASSWORD`]
  if (!username || !password) {
    throw new Error(`Set EVAL_${role}_USERNAME and EVAL_${role}_PASSWORD before running tests`)
  }
  return { username, password }
}

export async function login(page: Page, role: RoleKey) {
  const { username, password } = creds(role)
  await page.goto('/')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
}

// Map cells render as "unknown" until the first API response arrives.
export async function waitForMap(page: Page) {
  await expect(page.getByTestId('cell-A1')).toHaveAttribute('aria-label', 'A1 Transfer')
}

export async function apiToken(request: APIRequestContext, role: RoleKey) {
  const { username, password } = creds(role)
  const res = await request.post(`${API}/api/auth/login/`, { data: { username, password } })
  expect(res.ok(), 'API login for test setup').toBeTruthy()
  return ((await res.json()) as { token: string }).token
}

export function authHeaders(token: string) {
  return { Authorization: `Token ${token}` }
}

interface MapLocation {
  code: string
  is_transfer: boolean
  occupied: boolean
}

// Choose test locations from live data instead of hardcoding them.
export async function freeLocations(request: APIRequestContext, token: string) {
  const res = await request.get(`${API}/api/map/`, { headers: authHeaders(token) })
  expect(res.ok(), 'API map for test setup').toBeTruthy()
  const locations = (await res.json()) as MapLocation[]
  return locations.filter((l) => !l.is_transfer && !l.occupied).map((l) => l.code)
}

// Clean up test data. A 409 "already empty" response is fine here.
export async function unloadQuietly(request: APIRequestContext, token: string, code: string) {
  await request.post(`${API}/api/pallets/unload/`, {
    headers: authHeaders(token),
    data: { location: code },
  })
}