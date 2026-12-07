import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
  'utf8',
);

function uniqueEmail(prefix: string): string {
  return `${prefix}+${randomBytes(5).toString('hex')}@example.test`;
}

function uniquePassword(): string {
  return `TvE2E!${randomBytes(10).toString('base64url')}9`;
}

test.describe('P7.2 / T-E2E-01 Browser Happy Path, Immediate Revoke & 360px Mobile', () => {
  test('Alice uploads & shares view -> Bob previews without Download -> Alice revokes -> Bob reloads 404 -> Alice audit shows full trail', async ({
    browser,
  }) => {
    // Runs multi-user browser flows against remote Neon DB.
    test.slow();

    const aliceEmail = uniqueEmail('e2e-alice');
    const bobEmail = uniqueEmail('e2e-bob');
    const password = uniquePassword();

    const aliceContext = await browser.newContext();
    const bobContext = await browser.newContext();
    const alicePage = await aliceContext.newPage();
    const bobPage = await bobContext.newPage();

    const aliceErrors: string[] = [];
    const bobErrors: string[] = [];
    let allowBob404Log = false;

    alicePage.on('pageerror', (err) => aliceErrors.push(err.message));
    alicePage.on('console', (msg) => {
      if (msg.type() === 'error') aliceErrors.push(msg.text());
    });
    bobPage.on('pageerror', (err) => bobErrors.push(err.message));
    bobPage.on('console', (msg) => {
      if (
        msg.type() === 'error' &&
        !(allowBob404Log && msg.text().includes('404'))
      ) {
        bobErrors.push(msg.text());
      }
    });

    try {
      // 1. Bob creates an account first so Alice can share with him cleanly.
      await bobPage.goto('/signup');
      await bobPage.getByLabel('Email').fill(bobEmail);
      await bobPage.getByLabel('Password', { exact: true }).fill(password);
      await bobPage.getByRole('button', { name: 'Create account' }).click();
      await expect(bobPage).toHaveURL(/\/documents$/, { timeout: 25_000 });

      // 2. Alice signs up via UI and sees the empty state.
      await alicePage.goto('/signup');
      await alicePage.getByLabel('Email').fill(aliceEmail);
      await alicePage.getByLabel('Password', { exact: true }).fill(password);
      await alicePage.getByRole('button', { name: 'Create account' }).click();
      await expect(alicePage).toHaveURL(/\/documents$/, { timeout: 25_000 });
      await expect(
        alicePage.getByText('No documents yet. Upload your first file.'),
      ).toBeVisible();

      // 3. Alice uploads a PDF via UI dialog and opens it.
      await alicePage
        .getByRole('button', { name: 'Upload your first file' })
        .click();
      await alicePage.getByLabel('Choose document file').setInputFiles({
        name: 'board-report.pdf',
        mimeType: 'application/pdf',
        buffer: SAMPLE_PDF,
      });
      await alicePage
        .getByRole('button', { name: 'Upload', exact: true })
        .click();

      const docLink = alicePage
        .getByRole('link', { name: 'board-report.pdf' })
        .first();
      await expect(docLink).toBeVisible({ timeout: 25_000 });
      await docLink.click();

      await expect(alicePage).toHaveURL(/\/documents\/[0-9a-f-]{36}$/, {
        timeout: 25_000,
      });
      const docId = alicePage.url().split('/').pop() ?? '';
      expect(docId).toMatch(/^[0-9a-f-]{36}$/);
      await expect(
        alicePage.locator('iframe[title="board-report.pdf"]'),
      ).toBeVisible({ timeout: 25_000 });

      // 4. Alice shares view-only permission with Bob in the Sharing panel.
      await alicePage.getByLabel('User email').fill(bobEmail);
      await alicePage
        .getByRole('button', { name: 'Share', exact: true })
        .click();
      await expect(alicePage.getByText(bobEmail, { exact: true })).toBeVisible({
        timeout: 25_000,
      });

      // 5. Bob opens Shared -> sees the doc -> previews PDF -> no Download button or Audit tab.
      await bobPage.getByRole('link', { name: 'Shared' }).first().click();
      await expect(bobPage).toHaveURL(/\/shared$/, { timeout: 25_000 });
      const bobSharedLink = bobPage
        .getByRole('link', { name: 'board-report.pdf' })
        .first();
      await expect(bobSharedLink).toBeVisible({ timeout: 25_000 });

      const viewResponsePromise = bobPage.waitForResponse(
        (res) =>
          res.url().includes(`/api/documents/${docId}/view`) &&
          res.status() === 200,
        { timeout: 25_000 },
      );
      await bobSharedLink.click();
      await expect(bobPage).toHaveURL(new RegExp(`/documents/${docId}$`), {
        timeout: 25_000,
      });
      await viewResponsePromise;
      await expect(
        bobPage.locator('iframe[title="board-report.pdf"]'),
      ).toBeVisible({ timeout: 25_000 });
      await expect(bobPage.getByRole('link', { name: 'Download' })).toHaveCount(
        0,
      );
      await expect(bobPage.getByRole('tab', { name: 'Audit' })).toHaveCount(0);

      // 6. Alice revokes Bob's share via the confirmation AlertDialog.
      await alicePage.getByRole('button', { name: 'Revoke' }).first().click();
      const confirmDialog = alicePage.getByRole('alertdialog');
      await expect(confirmDialog).toBeVisible();
      await confirmDialog.getByRole('button', { name: 'Revoke' }).click();
      await expect(
        alicePage.getByText('Private — not shared with anyone.'),
      ).toBeVisible({ timeout: 25_000 });

      // 7. Bob reloads the document page -> immediate 404 UI (records access.denied).
      allowBob404Log = true;
      const reloadRes = await bobPage.reload();
      expect(reloadRes?.status()).toBe(404);
      await expect(bobPage.getByText('Page or document not found')).toBeVisible(
        { timeout: 25_000 },
      );

      // 8. Alice opens /audit -> sees upload, share, view, revoke, and denied.
      await alicePage.getByRole('link', { name: 'Audit' }).first().click();
      await expect(alicePage).toHaveURL(/\/audit$/, { timeout: 25_000 });
      for (const action of [
        'document.upload',
        'share.grant',
        'document.view',
        'share.revoke',
        'access.denied',
      ]) {
        await expect(alicePage.getByText(action).first()).toBeVisible({
          timeout: 25_000,
        });
      }
      await expect(
        alicePage.getByText(
          'Append-only. Entries cannot be edited or deleted.',
        ),
      ).toBeVisible();

      // 9. Verify 360px mobile layout has no horizontal overflow on /audit and /documents.
      await alicePage.setViewportSize({ width: 360, height: 800 });
      const auditOverflow = await alicePage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(auditOverflow).toBe(false);

      await alicePage.goto('/documents');
      const docsOverflow = await alicePage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(docsOverflow).toBe(false);

      expect(aliceErrors).toEqual([]);
      expect(bobErrors).toEqual([]);
    } finally {
      await aliceContext.close();
      await bobContext.close();
    }
  });
});
