import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = 'http://127.0.0.1:5173';
const mode = process.argv[2] || 'offline';

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage();
  await page.goto(`${BASE_URL}/analyze`, { waitUntil: 'networkidle' });

  if (mode === 'offline') {
    await page.waitForSelector('text=API OFFLINE', { timeout: 10000 });
    await page.locator('#review-input').fill('Great mechanical keyboard!');
    await page.getByTestId('analyze-submit-btn').click();
    await page.waitForSelector('text=ML Backend Connection Issue', { timeout: 10000 });
    const msg = await page.locator('[role="alert"]').innerText();
    assert.match(msg, /Cannot reach the VANTA SENSE FastAPI backend/i);
    console.log('OFFLINE_VERIFIED:', msg.replace(/\s+/g, ' ').trim());
  } else {
    await page.waitForSelector('text=ML ONLINE', { timeout: 10000 });
    await page.locator('#review-input').fill('Great mechanical keyboard!');
    await page.getByTestId('analyze-submit-btn').click();
    await page.waitForSelector('[data-testid="prediction-sentiment-label"]', { timeout: 10000 });
    const label = await page.getByTestId('prediction-sentiment-label').innerText();
    assert.equal(label, 'POSITIVE');
    console.log('RECOVERY_VERIFIED:', label);
  }
} finally {
  await browser.close();
}
