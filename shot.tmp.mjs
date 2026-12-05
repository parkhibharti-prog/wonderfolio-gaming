import { chromium, devices } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ ...devices['Pixel 7'] });
await p.goto('http://localhost:4179/'); await p.waitForTimeout(1200);
await p.screenshot({ path: '/tmp/home.png', fullPage: true });
await p.goto('http://localhost:4179/#/daily'); await p.waitForTimeout(1000);
await p.screenshot({ path: '/tmp/daily.png' }); await b.close();
