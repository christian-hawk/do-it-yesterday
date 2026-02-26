import puppeteer from "puppeteer";
import fs from "fs/promises";
import path from "path";

const baseUrl = "http://localhost:4200";
const outputDir = "manuals/imgs";
const email = "admin@teammateai.com";
const password = "Admin@123456";

async function createManual() {
  const screenshots = [];

  try {
    // Ensure output directory exists
    await fs.mkdir(outputDir, { recursive: true });

    // Launch browser (non-headless for debugging)
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Step 1: Navigate to login page and take screenshot
    console.log("Step 1: Navigating to login page...");
    await page.goto(baseUrl, { waitUntil: "networkidle0", timeout: 30000 });
    const loginScreenshot = path.join(outputDir, "01-login-page.png");
    await page.screenshot({ path: loginScreenshot });
    screenshots.push(loginScreenshot);
    console.log(`  Saved: ${loginScreenshot}`);

    // Step 2: Fill in login form and submit
    console.log("Step 2: Filling in login form...");

    // Wait for email input and type email
    await page.waitForSelector('input[type="email"], input[name="email"], input[formcontrolname="email"]', { timeout: 10000 });
    await page.type('input[type="email"], input[name="email"], input[formcontrolname="email"]', email);

    // Type password
    await page.type('input[type="password"], input[name="password"], input[formcontrolname="password"]', password);

    // Take screenshot with filled form
    const filledFormScreenshot = path.join(outputDir, "02-login-filled.png");
    await page.screenshot({ path: filledFormScreenshot });
    screenshots.push(filledFormScreenshot);
    console.log(`  Saved: ${filledFormScreenshot}`);

    // Click login button
    console.log("Step 3: Clicking login button...");
    await page.click('button[type="submit"]');

    // Wait for navigation to complete
    await page.waitForNavigation({ waitUntil: "networkidle0", timeout: 30000 });

    // Step 3: Take screenshot of dashboard after login
    console.log("Step 4: Taking dashboard screenshot...");
    const dashboardScreenshot = path.join(outputDir, "03-dashboard.png");
    await page.screenshot({ path: dashboardScreenshot });
    screenshots.push(dashboardScreenshot);
    console.log(`  Saved: ${dashboardScreenshot}`);

    await browser.close();

    console.log("\nManual created successfully!");
    console.log("Screenshots saved:");
    screenshots.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    console.log("Screenshots captured before error:");
    screenshots.forEach(s => console.log(`  - ${s}`));
    process.exit(1);
  }
}

createManual();
