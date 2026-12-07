import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

import { expect, test } from '@playwright/test';

const DASHBOARD_ORIGIN = 'http://127.0.0.1:5174';

/** Builds a valid RGB PNG buffer in memory for Playwright file-upload tests (zero external files). */
function makeSolidPng(
  width: number,
  height: number,
  rgb: readonly [number, number, number],
): Buffer {
  const [r, g, b] = rgb;
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(1 + width * 3);
    row[0] = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = 1 + x * 3;
      row[offset] = r;
      row[offset + 1] = g;
      row[offset + 2] = b;
    }
    rows.push(row);
  }
  const raw = Buffer.concat(rows);
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }
  function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (const byte of buf) {
      c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }
  function chunk(tag: string, data: Buffer): Buffer {
    const tagBuf = Buffer.from(tag, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([tagBuf, data])), 0);
    return Buffer.concat([len, tagBuf, data, crcBuf]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const SAMPLE_PHOTO_1 = {
  name: 'room-1.png',
  mimeType: 'image/png',
  buffer: makeSolidPng(640, 480, [48, 104, 212]),
};
const SAMPLE_PHOTO_2 = {
  name: 'room-2.png',
  mimeType: 'image/png',
  buffer: makeSolidPng(640, 480, [24, 152, 112]),
};
const SAMPLE_PHOTO_3 = {
  name: 'room-3.png',
  mimeType: 'image/png',
  buffer: makeSolidPng(640, 480, [218, 130, 42]),
};
const SAMPLE_SQUARE = {
  name: 'avatar-qr.png',
  mimeType: 'image/png',
  buffer: makeSolidPng(400, 400, [34, 88, 186]),
};

test.describe('Owner journeys (FIX-1 J)', () => {
  test('add a unit -> add 3 photos -> List this unit -> photos load on unit page and units list', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Marketing pack starts Ulap Suites at 8 of 8 units -> verify plan limit sheet first!
    await page.goto(`${DASHBOARD_ORIGIN}/units?clock=golden`, { waitUntil: 'networkidle' });
    await expect(page.getByText('8 of 8 units on your plan')).toBeVisible();
    await page.getByRole('button', { name: 'Add unit' }).click();
    await expect(page.getByText("You've used all 8 units on your plan")).toBeVisible();
    await expect(page.getByRole('link', { name: 'See plans' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Archive a unit' })).toBeVisible();
    await page.getByRole('button', { name: 'Archive a unit' }).click();

    // Switch to QA pack (2 of 5 units) and run the full create -> 3 photos -> list journey.
    await page.goto(`${DASHBOARD_ORIGIN}/units?pack=qa&clock=golden`, { waitUntil: 'networkidle' });
    await expect(page.getByText('2 of 5 units on your plan')).toBeVisible();
    await page.getByRole('button', { name: 'Add unit' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.getByLabel('Unit name').fill('Ridge View Loft');
    await page.getByLabel('Nightly price').fill('3200');
    await page.getByRole('button', { name: 'Save and add photos' }).click();

    // Lands on Photos section and sees the readiness card.
    await expect(page).toHaveURL(/\/units\/.+\/photos/);
    const readiness = page.locator('[data-slot="unit-readiness-card"]').first();
    await expect(readiness).toBeVisible();
    // R-5b (D108): one photo lists a unit; more raise its photo strength.
    await expect(readiness).toContainText('Add a photo and a price so guests can book.');

    // Upload 3 photos in one batch.
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles([SAMPLE_PHOTO_1, SAMPLE_PHOTO_2, SAMPLE_PHOTO_3]);

    // Wait for all 3 tiles to finish uploading and the readiness card to enable "List this unit".
    const listBtn = readiness.getByRole('button', { name: 'List this unit' });
    await expect(listBtn).toBeVisible({ timeout: 15_000 });
    await listBtn.click();

    // Status updates to Listed in place and uploaded photos render with naturalWidth > 0.
    await expect(page.getByText('Listed').first()).toBeVisible({ timeout: 10_000 });
    await expect(readiness).toBeHidden();
    const imgs = page.locator('img[src^="blob:"], img[src^="data:image/"]');
    await expect(imgs).toHaveCount(3);
    for (let i = 0; i < 3; i += 1) {
      const ok = await imgs
        .nth(i)
        .evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > 0);
      expect(ok, `uploaded photo ${i + 1} loaded`).toBe(true);
    }

    // Navigate back to /units and verify the new unit and its uploaded cover photo show up.
    await page.getByRole('link', { name: 'Units' }).first().click();
    await expect(page.getByRole('link', { name: 'Ridge View Loft' }).first()).toBeVisible();
    const listCardImg = page
      .locator('article:visible, tr:visible')
      .filter({ hasText: 'Ridge View Loft' })
      .locator('img')
      .first();
    await expect(listCardImg).toBeVisible();
    const coverLoaded = await listCardImg.evaluate(
      (el) => el instanceof HTMLImageElement && el.naturalWidth > 0,
    );
    expect(coverLoaded).toBe(true);
  });

  test('monthly property preselects Monthly rent and adding 2 beds to an existing room continues numbering', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${DASHBOARD_ORIGIN}/units?as=owner:tita-lorna-dorm&clock=golden`, {
      waitUntil: 'networkidle',
    });

    // 1. Monthly property preselects Monthly rent in Add unit.
    await page.getByRole('button', { name: 'Add unit' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a unit' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Monthly rent' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(dialog.getByLabel('Monthly rent')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // 2. Click "Add a bed" on Room 3B (which already has Beds 1..6) and add 2 beds -> Bed 7 & Bed 8.
    const room3bHeader = page
      .locator('tr:visible, article:visible')
      .filter({ hasText: 'Room 3B' })
      .filter({ has: page.getByRole('button', { name: 'Add a bed' }) })
      .first();
    await room3bHeader.getByRole('button', { name: 'Add a bed' }).click();
    const bedsDialog = page.getByRole('dialog', { name: 'Add bed spaces' });
    await expect(bedsDialog).toBeVisible();
    await expect(bedsDialog).toContainText('Bed 7 in Room 3B');

    // Increment beds from 1 to 2.
    await bedsDialog.getByRole('button', { name: 'More beds' }).click();
    await expect(bedsDialog).toContainText('Bed 7 … Bed 8 in Room 3B');

    await bedsDialog.getByLabel('Monthly rent for each bed').fill('3500');
    await bedsDialog.getByRole('button', { name: 'Add 2 beds' }).click();
    // Beds share their room, so the room page opens with the new beds in its list (R-1b).
    await expect(page).toHaveURL(/\/units\/rooms\//);
    await expect(page.getByRole('link', { name: /Bed 7/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Bed 8/ })).toBeVisible();

    // Back in /units, Room 3B now has 8 beds and no duplicate Bed 1.
    await page.getByRole('link', { name: 'Units' }).first().click();
    const visibleRows = page.locator('tr:visible, article:visible');
    await expect(visibleRows.filter({ hasText: /Bed 7/ }).first()).toBeVisible();
    await expect(
      visibleRows.filter({ hasText: 'Room 3B' }).filter({ hasText: '8 beds' }).first(),
    ).toBeVisible();
  });

  test('R-1 units: archive -> Archived filter -> Restore, table view remembered, delete a draft, edit a room (R-1b)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${DASHBOARD_ORIGIN}/units?clock=golden`, { waitUntil: 'networkidle' });

    // Archive one unit; it leaves the list and the Archived filter appears.
    await page.getByRole('button', { name: 'More for Studio Fog', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(page.getByText('Studio Fog archived')).toBeVisible();
    await page.getByRole('button', { name: /^Archived/ }).click();
    await expect(page).toHaveURL(/filter=archived/);
    await expect(page.getByRole('link', { name: 'Studio Fog' })).toBeVisible();

    // Restore brings it back hidden.
    await page.getByRole('button', { name: 'More for Studio Fog', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Restore' }).click();
    await expect(page.getByText('Studio Fog restored as hidden')).toBeVisible();
    await page.getByRole('button', { name: /^Hidden/ }).click();
    await expect(page.getByRole('link', { name: 'Studio Fog' })).toBeVisible();

    // Table view is remembered after a reload.
    await page.getByRole('button', { name: 'Table' }).click();
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('table:visible')).toBeVisible();

    // A draft that was never booked can be deleted (AUDIT-1 A20).
    await page.getByRole('button', { name: /^Drafts/ }).click();
    await page.getByRole('button', { name: 'More for Garden Patio Studio', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Garden Patio Studio deleted')).toBeVisible();

    // Edit a shared room once: the name and who can stay reach every bed (R-1b).
    await page.goto(`${DASHBOARD_ORIGIN}/units?as=owner:tita-lorna-dorm&clock=golden`, {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: 'More for Room 2A', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Edit room' }).click();
    await expect(page.getByRole('heading', { name: 'Room 2A', level: 1 })).toBeVisible();
    await page.getByLabel('Room name').fill('Ladies dorm');
    await page.getByRole('button', { name: 'Ladies only' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('heading', { name: 'Ladies dorm', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /Bed 1/ })).toBeVisible();
    // Back in the list (no reload: demo edits live in memory).
    await page
      .getByRole('navigation', { name: /breadcrumb/i })
      .getByRole('link', { name: 'Units' })
      .click();
    await expect(page.getByRole('button', { name: 'More for Ladies dorm · Bed 1' })).toBeVisible();
  });

  test('R-3 booking rules: fixed down payment, a custom longest stay, an own amenity with a picked icon', async ({
    page,
  }) => {
    const fog = 'dec0de10-0005-4000-8000-000000000001';
    await page.goto(`${DASHBOARD_ORIGIN}/units/${fog}/rules?clock=golden`, {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: /Down payment/ }).click();
    await page.getByRole('button', { name: 'Fixed amount' }).click();
    await page.getByLabel('Amount to confirm').fill('1000');
    await expect(page.getByText('guests pay ₱1,000 to confirm')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();

    await page.getByRole('button', { name: /Longest stay/ }).click();
    await page.getByRole('option', { name: /Custom/ }).click();
    await page.getByRole('textbox', { name: 'Longest stay' }).fill('45');
    await page.getByRole('button', { name: 'Use this' }).click();

    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: /Down payment.*₱1,000/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Longest stay.*45 nights/ })).toBeVisible();

    // An amenity of the owner's own, picked in the same sheet.
    await page
      .getByRole('link', { name: /Amenities/ })
      .first()
      .click();
    await page.getByLabel('Add your own amenity').fill('Mahjong table');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByRole('button', { name: 'dice 5' }).click();
    await page.getByRole('button', { name: 'Add amenity' }).click();
    await expect(page.getByRole('checkbox', { name: 'Mahjong table' })).toBeChecked();
  });

  test('upload a profile photo -> shows in Settings > Account, sidebar and account menu, survives navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${DASHBOARD_ORIGIN}/settings/account?clock=golden`, {
      waitUntil: 'networkidle',
    });

    await page.getByRole('button', { name: 'Change picture' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Your picture' });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('tab', { name: 'Photo' }).click();
    await dialog.locator('input[type="file"]').setInputFiles(SAMPLE_SQUARE);
    await expect(dialog.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await expect(dialog.getByText('1.3×')).toBeVisible();

    await dialog.getByRole('button', { name: 'Use this photo' }).click();
    await expect(dialog.getByRole('button', { name: 'Use this picture' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Use this picture' }).click();
    await expect(dialog).toBeHidden();

    // Verify new photo renders in Settings > Account and sidebar.
    const accountAvatarImg = page
      .locator('main img[src^="blob:"], main img[src^="data:image/"]')
      .first();
    await expect(accountAvatarImg).toBeVisible();
    expect(
      await accountAvatarImg.evaluate(
        (el) => el instanceof HTMLImageElement && el.naturalWidth > 0,
      ),
    ).toBe(true);

    const sidebarAvatarImg = page
      .locator(
        '[data-slot="sidebar"] img[src^="blob:"], [data-slot="sidebar"] img[src^="data:image/"]',
      )
      .first();
    await expect(sidebarAvatarImg).toBeVisible();
    expect(
      await sidebarAvatarImg.evaluate(
        (el) => el instanceof HTMLImageElement && el.naturalWidth > 0,
      ),
    ).toBe(true);

    // Open account menu and verify avatar renders inside menu too.
    await page.locator('[data-slot="sidebar"] [data-dev-panel-menu]').click();
    const menuAvatarImg = page
      .locator('[role="menu"] img[src^="blob:"], [role="menu"] img[src^="data:image/"]')
      .first();
    await expect(menuAvatarImg).toBeVisible();
    expect(
      await menuAvatarImg.evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > 0),
    ).toBe(true);
    await page.keyboard.press('Escape');

    // Navigate away and back to confirm profile photo survives a page change.
    await page.getByRole('link', { name: 'Home' }).first().click();
    await page.getByRole('link', { name: 'Settings' }).first().click();
    await page.getByRole('link', { name: 'Account' }).first().click();
    await expect(accountAvatarImg).toBeVisible();
  });

  test('upload a payment QR -> survives a page change', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${DASHBOARD_ORIGIN}/settings/payments?clock=golden`, {
      waitUntil: 'networkidle',
    });

    // Open edit sheet on the first existing payment method via its row menu.
    await page
      .getByRole('button', { name: /^More for /i })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const sheet = page.getByRole('dialog', { name: /^Edit /i });
    await expect(sheet).toBeVisible();

    await sheet.locator('#pay-qr').setInputFiles(SAMPLE_SQUARE);
    const cropDialog = page.getByRole('dialog', { name: 'Crop QR code' });
    const cropBtn = cropDialog.getByRole('button', { name: 'Use this QR' });
    await expect(cropBtn).toBeVisible();
    await cropBtn.click();

    await expect(sheet.getByAltText('Your QR code')).toBeVisible({ timeout: 10_000 });
    await sheet.getByLabel('Your password').fill('demo-owner-pass');
    await sheet.getByRole('button', { name: 'Save changes' }).click();
    await expect(sheet).toBeHidden();

    // Navigate away and back, reopen the same payment method, and confirm the QR image survives.
    await page
      .locator('main')
      .getByRole('link', { name: /Account/i, disabled: false })
      .first()
      .click();
    await expect(page).toHaveURL(/\/settings\/account/);
    await page
      .locator('main')
      // Not the breadcrumb: right after the route changes it can still read "Payments" (disabled).
      .getByRole('link', { name: /Payments/i, disabled: false })
      .first()
      .click();
    await expect(page).toHaveURL(/\/settings\/payments/);

    await page
      .getByRole('button', { name: /^More for /i })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const qrImg = page.getByRole('dialog', { name: /^Edit /i }).getByAltText('Your QR code');
    await expect(qrImg).toBeVisible();
    expect(
      await qrImg.evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > 0),
    ).toBe(true);
  });

  test('R-2 house rules: a long own rule wraps in the list, can move and be removed; special days and PH holidays (FIX-1 F, A15, A16, R-2b)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${DASHBOARD_ORIGIN}/settings/policies?clock=golden`, {
      waitUntil: 'networkidle',
    });

    const longRule =
      'Please remember to turn off all air conditioners, lights, and water heaters before leaving the studio.';
    await page.getByLabel('Add your own rule').fill(longRule);
    await page.getByRole('button', { name: 'Add rule' }).click();
    const list = page.getByRole('list', { name: /Your own rules/ });
    const items = list.getByRole('listitem');
    await expect(items.last()).toContainText(longRule);
    const count = await items.count();

    // Wrapped, not cut: no sideways scroll at 360 px.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);

    await page.getByRole('button', { name: `More for rule ${count}` }).click();
    await page.getByRole('menuitem', { name: 'Move up' }).click();
    await expect(items.nth(count - 2)).toContainText(longRule);
    await page.getByRole('button', { name: `More for rule ${count - 1}` }).click();
    await page.getByRole('menuitem', { name: 'Remove' }).click();
    await expect(list).not.toContainText(longRule);

    await page.goto(`${DASHBOARD_ORIGIN}/settings/hours?clock=golden`, {
      waitUntil: 'networkidle',
    });
    // Special days (R-2b): a range from our calendar, then the PH holidays in one tap.
    await page.getByRole('button', { name: 'Add a special day' }).click();
    const days = page.locator('[data-slot=calendar] button[data-day]:not([disabled])');
    await days.nth(8).click();
    await days.nth(10).click();
    await page.getByLabel('Reason (optional)').fill('Family event');
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText(/Closed · Replies and viewings · Family event/)).toBeVisible();
    await page.getByRole('button', { name: /Add PH holidays/ }).click();
    await page.getByRole('button', { name: /^Add \d+ holidays$/ }).click();
    await expect(page.getByText(/Rizal Day/)).toBeVisible();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeHidden();
  });

  test('calendar prices and check-out-only labels do not touch neighbours at 360 px (FIX-1 I)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${DASHBOARD_ORIGIN}/kit?tab=forms&clock=golden`, {
      waitUntil: 'networkidle',
    });

    const priceCal = page.locator('[data-slot="calendar-price-range"]').first();
    await priceCal.scrollIntoViewIfNeeded();
    await expect(priceCal).toBeVisible();

    const priceTouch = await priceCal.evaluate((el) => {
      const touches: string[] = [];
      for (const row of el.querySelectorAll('tbody tr')) {
        const labels = [...row.querySelectorAll('[data-slot="calendar-price-short"]')]
          .map((node) => ({
            text: node.textContent?.trim() ?? '',
            box: node.getBoundingClientRect(),
          }))
          .filter((item) => item.box.width > 0);
        for (let i = 1; i < labels.length; i += 1) {
          const prev = labels[i - 1];
          const curr = labels[i];
          if (prev && curr && prev.box.right >= curr.box.left) {
            touches.push(
              `"${prev.text}" (right=${prev.box.right.toFixed(1)}) touches "${curr.text}" (left=${curr.box.left.toFixed(1)})`,
            );
          }
        }
      }
      return touches;
    });
    expect(priceTouch).toEqual([]);

    const checkoutCal = page.locator('[data-slot="calendar-checkout-only"]').first();
    await checkoutCal.scrollIntoViewIfNeeded();
    await expect(checkoutCal).toBeVisible();
    const checkoutTouch = await checkoutCal.evaluate((el) => {
      const touches: string[] = [];
      for (const row of el.querySelectorAll('tbody tr')) {
        const buttons = [...row.querySelectorAll('button')]
          .map((btn) => btn.getBoundingClientRect())
          .filter((box) => box.width > 0);
        for (let i = 1; i < buttons.length; i += 1) {
          const prev = buttons[i - 1];
          const curr = buttons[i];
          if (prev && curr && prev.right > curr.left + 0.5) {
            touches.push(`button ${i - 1} overlaps button ${i}`);
          }
        }
      }
      return touches;
    });
    expect(checkoutTouch).toEqual([]);
  });
});

const STOREFRONT_ORIGIN = 'http://127.0.0.1:3100';

/** A December 2026 day in the stay calendar, read the way screen readers hear it. */
function dayName(day: number, extra?: string): RegExp {
  const date = `(December ${day}, 2026|${day} December 2026)`;
  return new RegExp(extra ? `${date}.*${extra}` : date);
}

test.describe('Guest journeys (P5-3)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('dates first: free units show their total, the unit page keeps the dates, Reserve carries them (D97)', async ({
    page,
  }) => {
    await page.goto(`${STOREFRONT_ORIGIN}/ulap-suites?clock=golden`, { waitUntil: 'networkidle' });
    await page.locator('[data-slot="guest-action-bar"]').getByText('Check dates').click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByText('When are you staying?')).toBeVisible();
    await sheet.getByRole('button', { name: dayName(14) }).click();
    await sheet.getByRole('button', { name: dayName(16) }).click();
    await sheet.getByRole('button', { name: 'Show units' }).click();
    await expect(page).toHaveURL(/in=2026-12-14&out=2026-12-16/);

    const ridge = page.locator('[data-slot="unit-card"]', { hasText: '1BR Ridge Suite' });
    await expect(ridge.getByText('₱7,600')).toBeVisible();
    await expect(page.locator('[data-slot="unit-card"]').first()).toContainText('1BR Ridge Suite');

    await ridge.locator('a').click();
    await expect(page).toHaveURL(/units\/ridge-suite-1br\?in=2026-12-14&out=2026-12-16/);
    const bar = page.locator('[data-slot="unit-reserve-bar"]');
    await expect(bar.getByText('₱7,600')).toBeVisible();
    await expect(bar.locator('a', { hasText: 'Reserve' })).toHaveAttribute(
      'href',
      /\/ulap-suites\/book\?in=2026-12-14&out=2026-12-16&adults=2&unit=ridge-suite-1br/,
    );
  });

  test('a stay can end on the morning of a taken night (D75), and taken dates say so', async ({
    page,
  }) => {
    await page.goto(`${STOREFRONT_ORIGIN}/ulap-suites/units/studio-fog?clock=golden`, {
      waitUntil: 'networkidle',
    });
    await page
      .locator('[data-slot="unit-reserve-bar"]')
      .getByRole('button', { name: 'Add dates', exact: true })
      .click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: dayName(16) }).click();
    await sheet.getByRole('button', { name: dayName(17, 'check-out only') }).click();
    await expect(sheet.getByText(/Check-out only on 17 Dec/)).toBeVisible();
    await sheet.getByRole('button', { name: 'Show the price' }).click();
    await expect(page).toHaveURL(/in=2026-12-16&out=2026-12-17/);
    await expect(
      page.locator('[data-slot="unit-reserve-bar"]').locator('a', { hasText: 'Reserve' }),
    ).toBeVisible();

    await page.goto(
      `${STOREFRONT_ORIGIN}/ulap-suites/units/studio-fog?clock=golden&in=2026-12-14&out=2026-12-16&adults=2`,
      { waitUntil: 'networkidle' },
    );
    await expect(page.getByText('Those dates are taken. Pick other dates.').first()).toBeVisible();
  });

  test('a monthly unit shows rent first and what it takes to move in (D98)', async ({ page }) => {
    await page.goto(`${STOREFRONT_ORIGIN}/ilaw-residences/units/studio-a?clock=golden`, {
      waitUntil: 'networkidle',
    });
    const card = page.locator('[data-slot="unit-monthly-card"]');
    await expect(card.getByText('Total to move in')).toBeVisible();
    await expect(card.getByText('₱42,000')).toBeVisible();
    // Q2 (D105): the ₱3,000 reservation fee is taken off the move-in total.
    await expect(card.getByText('−₱3,000')).toBeVisible();
    await expect(card.getByText('Left to pay at move-in')).toBeVisible();
    await expect(card.getByText('₱39,000')).toBeVisible();
    await expect(card.getByText(/taken off your move-in total/)).toBeVisible();
  });
});

test.describe('Install and share (P5-4)', () => {
  test('each property is its own app: manifest, icons and splash pictures load', async ({
    request,
  }) => {
    const manifest = await request.get(`${STOREFRONT_ORIGIN}/ulap-suites/manifest.webmanifest`);
    expect(manifest.ok()).toBe(true);
    const body: unknown = await manifest.json();
    expect(body).toMatchObject({
      id: '/ulap-suites/',
      scope: '/ulap-suites/',
      name: 'Ulap Suites',
      display: 'standalone',
    });
    for (const path of [
      '/ulap-suites/icon/icon-192.png',
      '/ulap-suites/icon/maskable-512.png',
      '/ulap-suites/splash/1290x2796',
      '/ulap-suites/og',
    ]) {
      const response = await request.get(`${STOREFRONT_ORIGIN}${path}`);
      expect(response.ok(), path).toBe(true);
      expect(response.headers()['content-type']).toContain('image/png');
    }
  });

  test('a guest shares the page with a link and a QR code; the owner shares from Home', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${STOREFRONT_ORIGIN}/ulap-suites`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /share/i }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Share Ulap Suites' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Save QR picture' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: /Copy link/ })).toBeVisible();

    await page.goto(`${DASHBOARD_ORIGIN}/home`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Your page' })).toBeVisible();
    await page.getByRole('button', { name: 'Share your page' }).click();
    await page.getByText('Print a QR poster').click();
    await expect(page.getByText('Scan to book direct')).toBeVisible();
  });
});

test.describe('Your Smart App (P5-5)', () => {
  test('change the tagline, undo, redo, publish: the preview follows and the page goes live', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(`${DASHBOARD_ORIGIN}/editor`, { waitUntil: 'networkidle' });
    const preview = page.frameLocator('iframe[title="Preview of your page"]');
    const nameBlock = preview.locator('[data-editor-part="style"]');
    await expect(nameBlock).toContainText('Wake up above the clouds in Tagaytay');

    // A tap on the preview picks the part; its panel opens on the right.
    await nameBlock.click();
    const tagline = page.getByLabel('Tagline', { exact: true });
    await expect(tagline).toBeVisible();
    await tagline.fill('Sunrise stays above Taal');
    await expect(nameBlock).toContainText('Sunrise stays above Taal');
    await expect(page.getByRole('status').filter({ hasText: /Draft, \d+ changes/ })).toBeVisible();

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(nameBlock).toContainText('Wake up above the clouds in Tagaytay');
    await page.getByRole('button', { name: 'Redo' }).click();
    await expect(nameBlock).toContainText('Sunrise stays above Taal');

    await page.getByRole('button', { name: /^Publish \(\d+\)$/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Publish your page' });
    await expect(sheet.getByText('Tagline changed')).toBeVisible();
    await sheet.getByRole('button', { name: 'Publish page' }).click();
    await expect(page.getByText('Page published')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /^Live$/ })).toBeVisible();
  });

  test('pick a style made from the logo and a new font, then publish (P5-6a)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(`${DASHBOARD_ORIGIN}/editor`, { waitUntil: 'networkidle' });
    const parts = page.locator('[data-slot="parts-list"]');
    await parts.getByText('Logo, colours and tagline').click();
    await expect(page.getByText('Styles made from your logo')).toBeVisible();
    await page.locator('[data-slot="style-cards"]').getByText('Night').click();
    await expect(page.locator('[data-slot="palette-check"]')).toContainText('Words on buttons');

    await parts.getByText('Fonts').click();
    await page.getByRole('radio', { name: /Elegant/ }).click();
    await expect(parts.getByText('Elegant')).toBeVisible();

    await page.getByRole('button', { name: /^Publish \(\d+\)$/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Publish your page' });
    await expect(sheet.getByText('Fonts: Elegant')).toBeVisible();
    await sheet.getByRole('button', { name: 'Publish page' }).click();
    await expect(page.getByText('Page published')).toBeVisible();
  });

  test('banners and questions: remove with Undo, edit, publish; the preview shows it (P5-6b)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(`${DASHBOARD_ORIGIN}/editor`, { waitUntil: 'networkidle' });
    const parts = page.locator('[data-slot="parts-list"]');
    const preview = page.frameLocator('iframe[title="Preview of your page"]');

    await parts.getByText('Promo banners').click();
    await page.getByRole('button', { name: 'Remove banner 3' }).click();
    await expect(page.getByRole('region', { name: 'Banner 3' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).last().click();
    await expect(page.getByRole('region', { name: 'Banner 3' })).toBeVisible();
    await page.locator('#banner-0-title').fill('Rainy season deal');
    await expect(preview.locator('[data-editor-part="banners"]')).toContainText(
      'Rainy season deal',
    );

    await parts.getByText('FAQ').click();
    await page.locator('#faq-0-q').fill('Do you ask for IDs before we arrive?');
    await expect(preview.locator('[data-editor-part="faq"]')).toContainText(
      'Do you ask for IDs before we arrive?',
    );

    await page.getByRole('button', { name: /^Publish \(\d+\)$/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Publish your page' });
    await expect(sheet.getByText('Banner 1 text')).toBeVisible();
    await sheet.getByRole('button', { name: 'Publish page' }).click();
    await expect(page.getByText('Page published')).toBeVisible();
  });

  test('on a phone: the docked sheet edits the tagline and the dock publishes (P5-7)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${DASHBOARD_ORIGIN}/editor`, { waitUntil: 'networkidle' });
    const dock = page.locator('[data-slot="bottom-dock"]');
    await dock.getByText('Style').click();
    const sheet = page.locator('[data-slot="docked-sheet"]');
    await expect(sheet.getByText('Logo, colours and tagline')).toBeVisible();
    await sheet.getByLabel('Tagline', { exact: true }).fill('Coffee and clouds in Tagaytay');
    await expect(
      page
        .frameLocator('iframe[title="Preview of your page"]')
        .locator('[data-editor-part="style"]'),
    ).toContainText('Coffee and clouds in Tagaytay');
    await dock.getByText(/^Publish/).click();
    await page
      .getByRole('dialog', { name: 'Publish your page' })
      .getByRole('button', { name: 'Publish page' })
      .click();
    await expect(page.getByText('Page published')).toBeVisible();
  });

  test('crop a new logo, see it in its 4 places, upload a 16:9 banner photo (P5 extras)', async ({
    page,
  }) => {
    const media = (name: string) =>
      fileURLToPath(
        new URL(`../../apps/storefront/public/demo-media/ulap-suites/${name}`, import.meta.url),
      );
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto(`${DASHBOARD_ORIGIN}/editor`, { waitUntil: 'networkidle' });
    const parts = page.locator('[data-slot="parts-list"]');
    const preview = page.frameLocator('iframe[title="Preview of your page"]');

    await parts.getByText('Logo, colours and tagline').click();
    await page.getByLabel('Logo file').setInputFiles(media('banners/hero-1-800.webp'));
    const logoSheet = page.getByRole('dialog', { name: 'Fit your logo' });
    await expect(logoSheet).toBeVisible();
    await logoSheet.getByRole('button', { name: 'Use this crop' }).click();
    await expect(logoSheet).toBeHidden();
    const places = page.locator('[data-slot="logo-places"]');
    await expect(places.getByText('Home-screen icon')).toBeVisible();
    await expect(places.getByText('Shared link')).toBeVisible();
    await expect(places.locator('img').first()).toHaveAttribute('src', /^data:image\/png/);

    await parts.getByText('Promo banners').click();
    const chooser = page.waitForEvent('filechooser');
    await page
      .getByRole('region', { name: 'Banner 1' })
      .getByRole('button', { name: 'Upload' })
      .click();
    await (await chooser).setFiles(media('banners/hero-1-1376.webp'));
    const bannerSheet = page.getByRole('dialog', { name: 'Fit your banner photo' });
    await expect(bannerSheet).toBeVisible();
    await bannerSheet.getByRole('button', { name: 'Use this photo' }).click();
    await expect(bannerSheet).toBeHidden();
    // The preview shows the new photo at once, from this session's copy.
    await expect(
      preview.locator('[data-editor-part="banners"] img[src^="data:image"]').first(),
    ).toBeAttached();
  });
});

test.describe('Brand logos (R-5a)', () => {
  test('the same logos show on the guest page, in contact settings and in the payment picker (D107)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${STOREFRONT_ORIGIN}/ulap-suites?clock=golden`, { waitUntil: 'networkidle' });
    const location = page.locator('#location');
    for (const brand of ['google_maps', 'messenger', 'facebook', 'instagram', 'viber', 'google']) {
      await expect(location.locator(`[data-brand="${brand}"]`).first()).toBeAttached();
    }

    await page.goto(`${DASHBOARD_ORIGIN}/settings/property?clock=golden`, {
      waitUntil: 'networkidle',
    });
    const whatsapp = page.getByLabel('WhatsApp number');
    await whatsapp.fill('0917 123 4567');
    await expect(page.locator('[data-brand="whatsapp"]')).toBeVisible();
    await expect(page.getByLabel('Viber number')).toHaveValue('+639170000101');
    await expect(page.locator('#prop-instagram')).toHaveValue(/instagram\.com/);

    await page.goto(`${DASHBOARD_ORIGIN}/settings/payments?clock=golden`, {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: 'Add a way to pay' }).first().click();
    const picker = page.getByRole('radiogroup', { name: 'Type' });
    for (const brand of ['gcash', 'maya', 'bank', 'qr_ph']) {
      await expect(picker.locator(`[data-brand="${brand}"]`)).toBeVisible();
    }
    await picker.getByText('Maya', { exact: true }).click();
    await expect(page.getByLabel('Maya number')).toBeVisible();
  });
});

test.describe('Brand logos (R-5a)', () => {
  test('the same logos show on the guest page, in contact settings and in the payment picker (D107)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${STOREFRONT_ORIGIN}/ulap-suites?clock=golden`, { waitUntil: 'networkidle' });
    const location = page.locator('#location');
    for (const brand of ['google_maps', 'messenger', 'facebook', 'instagram', 'viber', 'google']) {
      await expect(location.locator(`[data-brand="${brand}"]`).first()).toBeAttached();
    }

    await page.goto(`${DASHBOARD_ORIGIN}/settings/property?clock=golden`, {
      waitUntil: 'networkidle',
    });
    const whatsapp = page.getByLabel('WhatsApp number');
    await whatsapp.fill('0917 123 4567');
    await expect(page.locator('[data-brand="whatsapp"]')).toBeVisible();
    await expect(page.getByLabel('Viber number')).toHaveValue('+639170000101');
    await expect(page.locator('#prop-instagram')).toHaveValue(/instagram\.com/);

    await page.goto(`${DASHBOARD_ORIGIN}/settings/payments?clock=golden`, {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: 'Add a way to pay' }).first().click();
    const picker = page.getByRole('radiogroup', { name: 'Type' });
    for (const brand of ['gcash', 'maya', 'bank', 'qr_ph']) {
      await expect(picker.locator(`[data-brand="${brand}"]`)).toBeVisible();
    }
    await picker.getByText('Maya', { exact: true }).click();
    await expect(page.getByLabel('Maya number')).toBeVisible();
  });
});

test.describe('Rooms and photos (R-5b)', () => {
  test('a room sets one bed price and a whole-room price; guests see it; a bed shows the room photos (D108)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const owner = 'as=owner:tita-lorna-dorm&clock=golden';
    await page.goto(
      `${DASHBOARD_ORIGIN}/units/rooms/dec0de40-0040-4000-8000-000000000001?${owner}`,
      {
        waitUntil: 'networkidle',
      },
    );
    const booking = page.locator('#room-booking');
    await expect(
      booking.getByRole('radio', { name: /By the bed or the whole room/ }),
    ).toBeChecked();
    await expect(page.locator('#room-whole-price')).toHaveValue('17,000');

    await page.locator('#room-bed-price').fill('5000');
    await page.locator('#room-whole-price').fill('18000');
    await page.getByRole('button', { name: /^Save( changes)?$/ }).click();
    await expect(page.getByText('Saved').first()).toBeVisible();

    // "Whole room only" points to a private room instead of saving anything.
    await booking.getByText('Whole room only').click();
    await expect(page.locator('[data-slot="room-whole-only-note"]')).toBeVisible();

    // A bed has no photos of its own yet; it shows the room's and can add its own.
    await page.goto(`${DASHBOARD_ORIGIN}/units?${owner}`, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: /Bed 1/ }).first().click();
    await page
      .getByRole('link', { name: /^Photos/ })
      .first()
      .click();
    await expect(page.getByText('Photos of this bed (optional)')).toBeVisible();
    await expect(page.getByText(/shows the room's photos/)).toBeVisible();
  });
});
