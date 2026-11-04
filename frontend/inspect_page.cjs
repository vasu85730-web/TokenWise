const puppeteer = require('puppeteer-core');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,800']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  // 1. Register & land on dashboard
  await page.goto('https://frontend-taupe-sigma-50.vercel.app/register', { waitUntil: 'networkidle2' });
  const testEmail = `user-${Date.now()}@tokenwise.dev`;
  await page.type('input[type="email"]', testEmail);
  const passwordInputs = await page.$$('input[type="password"]');
  await passwordInputs[0].type('Password123!');
  await passwordInputs[1].type('Password123!');
  await page.click('button[type="submit"]');

  await new Promise(r => setTimeout(r, 2000));

  // 2. Click on the Wallet badge "💰 ₹0.00"
  console.log('Clicking TopUp modal trigger...');
  const walletBtn = (await page.$$('button')).find(async (b) => {
    const text = await (await b.getProperty('innerText')).jsonValue();
    return text.includes('₹0.00');
  });
  
  // Find button containing ₹0.00
  const buttons = await page.$$('button');
  for (const b of buttons) {
    const txt = await page.evaluate(el => el.innerText, b);
    if (txt.includes('₹0.00')) {
      await b.click();
      break;
    }
  }

  await new Promise(r => setTimeout(r, 1000));

  const modalData = await page.evaluate(() => {
    return {
      modalText: document.body.innerText.trim(),
      allButtons: Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim().replace(/\s+/g, ' '))
    };
  });

  console.log('=== MODAL SUMMARY ===');
  console.log(JSON.stringify(modalData, null, 2));

  await browser.close();
})();
