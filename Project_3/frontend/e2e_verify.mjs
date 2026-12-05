import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:8000/api';
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR || path.resolve('..', 'reports', 'e2e_screenshots');
const SAMPLE_CSV_PATH = path.resolve('..', 'dataset', 'sample_batch_reviews.csv');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const failedApiResponses = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      } else if (msg.type() === 'warning') {
        consoleWarnings.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedApiResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    // Clear any leftover history first so counts are clean and deterministic.
    await page.request.post(`${API_URL}/history/clear`);

    // 1. LANDING PAGE CHECK
    console.log('1. Testing Landing Page...');
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1');
    const h1Text = await page.locator('h1').innerText();
    assert.match(h1Text, /EVERY REVIEW/i);
    assert.match(h1Text, /TELLS A STORY\./i);

    await page.waitForSelector('text=ML ONLINE', { timeout: 10000 });
    await page.waitForSelector('text=90.79%', { timeout: 10000 });

    // Check Live Preview section rendered 4 real cards
    await page.waitForSelector('text=Real Predictions on Unseen Reviews');
    const previewPosCount = await page.locator('text=POS ').count();
    assert.ok(previewPosCount >= 4, `Expected >=4 live preview cards, got ${previewPosCount}`);

    // Check Landing Page Interactive Demo
    const demoBtn = page.getByRole('button', { name: /Classify Sentiment/i });
    await demoBtn.click();
    await page.waitForSelector('[data-testid="prediction-sentiment-label"]', { timeout: 10000 });
    const demoVerdict = await page.locator('[data-testid="prediction-sentiment-label"]').innerText();
    assert.equal(demoVerdict, 'POSITIVE');

    // Desktop overflow check
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    assert.equal(desktopOverflow, false, 'Landing page has horizontal overflow on desktop 1440px');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_landing_desktop.png'), fullPage: false });

    // 2. TEST CASE 1: SINGLE REVIEW ANALYZER
    console.log('2. Testing Sentiment Analyzer Page...');
    await page.getByRole('button', { name: /^Analyze$/i }).click();
    await page.waitForURL('**/analyze');

    // Empty validation check
    await page.getByTestId('analyze-submit-btn').click();
    await page.waitForSelector('text=Please enter a product review before clicking Analyze.');

    // Positive review
    const textarea = page.locator('#review-input');
    await textarea.fill('Outstanding mechanical keyboard with crisp tactile switches, solid aluminum frame, and fast shipping!');
    await page.getByTestId('analyze-submit-btn').click();
    await page.waitForSelector('[data-testid="prediction-sentiment-label"]', { timeout: 10000 });
    assert.equal(await page.getByTestId('prediction-sentiment-label').innerText(), 'POSITIVE');
    const posProbStr = await page.getByTestId('positive-probability-value').innerText();
    assert.ok(parseFloat(posProbStr) > 50, `Expected positive probability > 50%, got ${posProbStr}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_analyzer_positive.png'), fullPage: true });

    // Negative review with negation
    await page.getByRole('button', { name: /^Clear$/i }).click();
    await textarea.fill('Not good at all. Never held a charge past an hour and completely useless.');
    await page.getByTestId('analyze-submit-btn').click();
    await page.waitForSelector('[data-testid="prediction-sentiment-label"]', { timeout: 10000 });
    assert.equal(await page.getByTestId('prediction-sentiment-label').innerText(), 'NEGATIVE');
    const negProbStr = await page.getByTestId('negative-probability-value').innerText();
    assert.ok(parseFloat(negProbStr) > 50, `Expected negative probability > 50%, got ${negProbStr}`);

    // 3. TEST CASE 2: BATCH CSV ANALYZER
    console.log('3. Testing Batch CSV Analyzer Page...');
    await page.getByRole('button', { name: /Batch CSV/i }).click();
    await page.waitForURL('**/batch');

    // Upload valid sample CSV
    await page.getByTestId('csv-file-input').setInputFiles(SAMPLE_CSV_PATH);
    await page.waitForSelector('#csv-column-select');
    const selectedCol = await page.locator('#csv-column-select').inputValue();
    assert.equal(selectedCol, 'review_text');

    await page.getByTestId('run-batch-btn').click();
    await page.waitForSelector('[data-testid="batch-total-count"]', { timeout: 15000 });
    const batchTotal = parseInt(await page.getByTestId('batch-total-count').innerText(), 10);
    const batchPos = parseInt(await page.getByTestId('batch-positive-count').innerText(), 10);
    const batchNeg = parseInt(await page.getByTestId('batch-negative-count').innerText(), 10);
    assert.equal(batchTotal, 20);
    assert.equal(batchPos + batchNeg, 20);
    assert.ok(batchPos > 0 && batchNeg > 0, 'Expected both positive and negative classifications in sample CSV');

    // Download results CSV & verify file contents
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download-csv-btn').click();
    const download = await downloadPromise;
    const dlPath = path.join(SCREENSHOT_DIR, 'downloaded_batch_results.csv');
    await download.saveAs(dlPath);
    const dlLines = fs.readFileSync(dlPath, 'utf-8').trim().split(/\r?\n/);
    assert.equal(dlLines.length, 21, `Expected 21 CSV lines (header + 20 rows), got ${dlLines.length}`);
    assert.equal(dlLines[0], 'original_review,predicted_sentiment,positive_probability,negative_probability');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_batch_results.png'), fullPage: true });

    // 4. TEST CASE 3: ANALYTICS DASHBOARD
    console.log('4. Testing Analytics Dashboard...');
    await page.getByRole('button', { name: /^Analytics$/i }).click();
    await page.waitForURL('**/analytics');
    await page.waitForSelector('text=1. Application User Predictions', { timeout: 10000 });
    await page.waitForSelector('text=2. Training Dataset Statistics');
    await page.waitForSelector('text=3. Held-Out Model Evaluation Metrics');
    await page.waitForSelector('text=39,998');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_analytics.png'), fullPage: true });

    // 5. TEST CASE 4: MODEL INFORMATION PAGE
    console.log('5. Testing Model Information Page...');
    await page.getByRole('button', { name: /Model Information/i }).click();
    await page.waitForURL('**/model-info');
    await page.waitForSelector('[data-testid="metric-accuracy"]', { timeout: 10000 });
    assert.equal(await page.getByTestId('metric-accuracy').innerText(), '90.79%');
    assert.equal(await page.getByTestId('cm-tn').innerText(), '3,645');
    assert.equal(await page.getByTestId('cm-fp').innerText(), '355');
    assert.equal(await page.getByTestId('cm-fn').innerText(), '382');
    assert.equal(await page.getByTestId('cm-tp').innerText(), '3,618');

    // Verify Matplotlib PNG report images loaded cleanly
    const imgStatuses = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.map((img) => ({
        alt: img.alt,
        complete: img.complete,
        naturalWidth: img.naturalWidth,
      }));
    });
    assert.equal(imgStatuses.length, 3, 'Expected 3 evaluation PNG plots on Model Info');
    for (const img of imgStatuses) {
      assert.ok(img.complete && img.naturalWidth > 0, `Image ${img.alt} failed to load`);
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_model_info.png'), fullPage: true });

    // 6. TEST CASE 5: HISTORY FILTERING, SEARCHING & CLEARING
    console.log('6. Testing History Page...');
    await page.getByRole('button', { name: /^History$/i }).click();
    await page.waitForURL('**/history');
    await page.waitForSelector('[data-testid="history-item"]', { timeout: 10000 });

    await page.getByLabel('Search analyzed reviews').fill('useless');
    await page.waitForTimeout(400);
    const searchCount = await page.getByTestId('history-item').count();
    assert.ok(searchCount >= 1, 'Expected search for "useless" to return matching record');

    await page.getByLabel('Search analyzed reviews').fill('');
    await page.waitForTimeout(400);
    await page.getByTestId('clear-history-btn').click();
    await page.waitForSelector('text=No Prediction History Found', { timeout: 10000 });

    // 7. RESPONSIVE MOBILE (390x844) & TABLET (768x1024) + REDUCED MOTION CHECKS
    console.log('7. Testing Responsive Layouts & Reduced Motion...');
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    assert.equal(tabletOverflow, false, 'Horizontal overflow detected at 768px tablet width');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    assert.equal(mobileOverflow, false, 'Horizontal overflow detected at 390px mobile width');

    // Open mobile drawer menu
    await page.getByLabel('Open navigation menu').click();
    await page.waitForSelector('text=FastAPI ML Ready');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_mobile_menu.png'), fullPage: false });

    // Reduced motion context check
    const reducedContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    const reducedPage = await reducedContext.newPage();
    await reducedPage.goto(`${BASE_URL}/analyze`, { waitUntil: 'networkidle' });
    await reducedPage.waitForSelector('h1');
    await reducedContext.close();

    assert.equal(pageErrors.length, 0, `Uncaught page errors detected: ${pageErrors.join('; ')}`);
    assert.equal(consoleErrors.length, 0, `Console errors detected: ${consoleErrors.join('; ')}`);
    assert.equal(failedApiResponses.length, 0, `5xx API responses: ${failedApiResponses.join('; ')}`);

    console.log(
      JSON.stringify(
        {
          status: 'ALL_E2E_PASSED',
          batchSummary: { batchTotal, batchPos, batchNeg },
          downloadedCsvRows: dlLines.length - 1,
          plotsLoaded: imgStatuses.length,
          consoleErrors: consoleErrors.length,
          consoleWarnings,
          pageErrors: pageErrors.length,
          responsiveOverflow: { desktopOverflow, tabletOverflow, mobileOverflow },
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('E2E VERIFICATION FAILED:', err);
  process.exit(1);
});
