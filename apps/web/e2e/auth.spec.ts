import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, username: string, password: string) {
  await page.getByLabel('Email hoặc tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });

test('a visitor is sent to login, then back to the requested page', async ({ page }) => {
  await page.goto('/accounts');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await signIn(page, 'admin', 'admin');
  await expect(page).toHaveURL(/\/accounts/);
  await expect(heading(page, 'Tài khoản & phân quyền')).toBeVisible();
});

test('wrong credentials show an error', async ({ page }) => {
  await page.goto('/login');
  // An unknown name, so repeated runs never lock a real account.
  await signIn(page, 'no-such-user', 'wrong-password');
  await expect(page.getByText('Thông tin đăng nhập không đúng')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('the session survives a reload and ends on sign-out', async ({ page }) => {
  await page.goto('/login');
  await signIn(page, 'admin', 'admin');
  await expect(heading(page, 'Tổng quan')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Tổng quan')).toBeVisible();

  await page.locator('header').getByRole('button', { name: 'Quản trị viên' }).click();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/accounts');
  await expect(page).toHaveURL(/\/login\?redirect=/);
});
