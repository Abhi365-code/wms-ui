import { expect, test } from '@playwright/test'
import {
  API, apiToken, authHeaders, creds, freeLocations, login, unloadQuietly, waitForMap,
} from './helpers.js'

test.describe('warehouse workflows', () => {
  test('wrong password shows an error and stays on the login page', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Username').fill(creds('TECHNICIAN').username)
    await page.getByLabel('Password').fill('definitely-the-wrong-password')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toContainText('Invalid username or password')
    await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0)
  })

  test('technician loads a pallet, sees it on the map, then unloads it', async ({ page, request }) => {
    const token = await apiToken(request, 'TECHNICIAN')
    const [code] = await freeLocations(request, token)
    expect(code, 'test needs one free storage location').toBeTruthy()
    const palletNumber = `E2E-${Date.now()}`

    try {
      await login(page, 'TECHNICIAN')
      await waitForMap(page)

      await page.getByRole('button', { name: 'Load pallet', exact: true }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('Pallet number').fill(palletNumber)
      await dialog.getByLabel('Barcode').fill(`BC-${Date.now()}`)
      await dialog.getByLabel('Item name').fill('E2E test item')
      await dialog.getByLabel('Quantity').fill('7')
      await dialog.getByLabel('Destination location').selectOption(code)
      await dialog.getByRole('button', { name: 'Load', exact: true }).click()

      await expect(page.getByRole('status')).toContainText(`${palletNumber} was palletized at A1`)
      const cell = page.getByTestId(`cell-${code}`)
      await expect(cell).toHaveAttribute('aria-label', `${code} Occupied`)

      await cell.click()
      const details = page.locator('.details')
      await expect(details).toContainText(palletNumber)
      await expect(details).toContainText('E2E test item')

      await page.getByRole('button', { name: 'Unload', exact: true }).click()
      await page.getByRole('button', { name: 'Confirm unload' }).click()
      await expect(cell).toHaveAttribute('aria-label', `${code} Free`)
    } finally {
      await unloadQuietly(request, token, code)
    }
  })

  test('API rejects invalid and conflicting loads with clear status codes', async ({ request }) => {
    const token = await apiToken(request, 'TECHNICIAN')
    const headers = authHeaders(token)
    const load = (data: Record<string, unknown>) =>
      request.post(`${API}/api/pallets/load/`, { headers, data })

    const free = await freeLocations(request, token)
    expect(free.length, 'test needs two free storage locations').toBeGreaterThanOrEqual(2)
    const stamp = Date.now()
    const base = { pallet_number: `E2E-${stamp}`, barcode: `BC-${stamp}`, item_name: 'x', quantity: 1 }

    expect((await load({ ...base, location: 'A1' })).status(), 'transfer point').toBe(400)
    expect((await load({ ...base, location: 'Z9' })).status(), 'unknown location').toBe(404)
    expect((await load({ ...base, quantity: 0, location: free[0] })).status(), 'zero quantity').toBe(400)

    expect((await load({ ...base, location: free[0] })).status(), 'valid load').toBe(201)
    try {
      const sameLocation = await load({
        pallet_number: `E2E-${stamp}-b`, barcode: `BC-${stamp}-b`,
        item_name: 'x', quantity: 1, location: free[0],
      })
      expect(sameLocation.status(), 'occupied location').toBe(409)

      const samePallet = await load({ ...base, barcode: `BC-${stamp}-c`, location: free[1] })
      expect(samePallet.status(), 'pallet number already in stock').toBe(409)
    } finally {
      await unloadQuietly(request, token, free[0])
    }
  })

  test('auditor can inspect but not operate; technician has no admin pages', async ({ page, request }) => {
    await login(page, 'AUDITOR')
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0)
    await waitForMap(page)
    await expect(page.getByRole('button', { name: 'Load pallet', exact: true })).toHaveCount(0)

    // The server enforces roles too, not just the UI.
    const auditorToken = await apiToken(request, 'AUDITOR')
    const blockedLoad = await request.post(`${API}/api/pallets/load/`, {
      headers: authHeaders(auditorToken),
      data: { pallet_number: 'X', barcode: 'X', item_name: 'x', quantity: 1, location: 'B1' },
    })
    expect(blockedLoad.status(), 'auditor load').toBe(403)
    const blockedUsers = await request.get(`${API}/api/users/`, { headers: authHeaders(auditorToken) })
    expect(blockedUsers.status(), 'auditor user list').toBe(403)

    await page.getByRole('button', { name: 'Log out' }).click()
    await login(page, 'TECHNICIAN')
    await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0)
    await page.goto('/#/dashboard')
    await expect(page.getByRole('heading', { name: 'Warehouse floor' })).toBeVisible()
  })

  test('dashboard totals match the warehouse map', async ({ page }) => {
    await login(page, 'AUDITOR')
    await waitForMap(page)
    const occupiedOnMap = await page.locator('[data-testid^="cell-"].occupied').count()

    await page.getByRole('link', { name: 'Dashboard' }).click()
    await expect(page.getByTestId('stat-total')).toHaveText('24')
    await expect(page.getByTestId('stat-occupied')).toHaveText(String(occupiedOnMap))
    await expect(page.getByTestId('stat-free')).toHaveText(String(24 - occupiedOnMap))
  })
})