import puppeteer from "puppeteer";
import fs from "fs/promises";
import path from "path";

const config = {
  baseUrl: "http://localhost:4200",
  outputDir: "manuals/imgs",
  email: "admin@teammateai.com",
  password: "Admin@123456",
  viewport: { width: 1400, height: 900 },
};

// Define all sections to capture
const sections = [
  // Main Dashboard
  { name: "dashboard", path: "/", title: "Dashboard", waitFor: ".dashboard, [class*='dashboard']" },

  // Dispositions
  { name: "dispositions-list", path: "/release", title: "Dispositions List", waitFor: "table, [class*='release']" },
  { name: "dispositions-create", path: "/release/create", title: "Create Disposition", waitFor: "form, [class*='create']" },

  // Clients
  { name: "clients-home", path: "/clients", title: "Client Management", waitFor: "[class*='client']" },
  { name: "clients-records", path: "/clients/records", title: "Client Information Records", waitFor: "table" },
  { name: "clients-access-control", path: "/clients/access-control", title: "Access Control", waitFor: "[class*='access']" },

  // MPD (Master Product Database)
  { name: "mpd-products", path: "/mpd/products", title: "Products List", waitFor: "table" },
  { name: "mpd-organizations", path: "/mpd/organizations", title: "Organizations List", waitFor: "table" },

  // Reports
  { name: "reports-home", path: "/reports", title: "Reports Dashboard", waitFor: "[class*='report']" },
  { name: "reports-shipment-status", path: "/reports/shipments/status-dashboard", title: "Shipment Status Dashboard", waitFor: "[class*='report'], table" },
  { name: "reports-document-completeness", path: "/reports/shipments/document-completeness", title: "Document Completeness", waitFor: "[class*='report'], table" },
  { name: "reports-audit-logs", path: "/reports/audit/system-logs", title: "Audit Logs", waitFor: "table" },
  { name: "reports-confirmatory-testing", path: "/reports/confirmatory-testing", title: "Confirmatory Testing", waitFor: "table, [class*='testing']" },

  // Compliance
  { name: "compliance-home", path: "/compliance", title: "Compliance Dashboard", waitFor: "[class*='compliance']" },
  { name: "compliance-document-comparison", path: "/compliance/document-comparison", title: "Document Comparison", waitFor: "[class*='comparison'], table" },

  // Notifications
  { name: "notifications-list", path: "/notifications", title: "Notifications", waitFor: "[class*='notification']" },
  { name: "notifications-preferences", path: "/notifications/preferences", title: "Notification Preferences", waitFor: "[class*='preference']" },
  { name: "notifications-security", path: "/notifications/security", title: "Security Dashboard", waitFor: "[class*='security']" },

  // Settings
  { name: "settings-profile", path: "/settings", title: "Profile Settings", waitFor: "[class*='setting'], form" },
  { name: "settings-devices", path: "/settings/devices", title: "Trusted Devices", waitFor: "[class*='device']" },
  { name: "settings-mfa", path: "/settings/mfa-methods", title: "MFA Methods", waitFor: "[class*='mfa']" },
  { name: "settings-signatures", path: "/settings/signatures", title: "Digital Signatures", waitFor: "[class*='signature']" },

  // Admin
  { name: "admin-users", path: "/admin/users", title: "Users Management", waitFor: "table" },
];

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateManual() {
  const screenshots = [];
  const capturedSections = [];

  console.log("🚀 Starting Q&C User Manual Generation\n");
  console.log("=" .repeat(50));

  try {
    // Ensure output directory exists
    await fs.mkdir(config.outputDir, { recursive: true });

    // Launch browser
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    await page.setViewport(config.viewport);

    // Step 1: Capture Login Page
    console.log("\n📸 Capturing Login Page...");
    await page.goto(config.baseUrl, { waitUntil: "networkidle0", timeout: 30000 });
    const loginScreenshot = path.join(config.outputDir, "00-login-page.png");
    await page.screenshot({ path: loginScreenshot });
    screenshots.push({ file: loginScreenshot, title: "Login Page", section: "auth" });
    console.log(`   ✅ Saved: ${loginScreenshot}`);

    // Step 2: Login
    console.log("\n🔐 Logging in...");
    await page.waitForSelector('input[type="email"], input[formcontrolname="email"]', { timeout: 10000 });
    await page.type('input[type="email"], input[formcontrolname="email"]', config.email);
    await page.type('input[type="password"], input[formcontrolname="password"]', config.password);
    await page.click('button[type="submit"]');
    await page.waitForNavigation({ waitUntil: "networkidle0", timeout: 30000 });
    console.log("   ✅ Login successful");

    // Step 3: Capture each section
    let sectionNum = 1;
    for (const section of sections) {
      console.log(`\n📸 [${sectionNum}/${sections.length}] Capturing: ${section.title}...`);

      try {
        await page.goto(`${config.baseUrl}${section.path}`, {
          waitUntil: "networkidle0",
          timeout: 30000
        });

        // Wait for content to load
        await delay(1500);

        // Try to wait for specific element, but don't fail if not found
        try {
          await page.waitForSelector(section.waitFor, { timeout: 5000 });
        } catch (e) {
          console.log(`   ⚠️  Selector not found, capturing anyway...`);
        }

        // Additional delay for animations
        await delay(500);

        const filename = `${String(sectionNum).padStart(2, "0")}-${section.name}.png`;
        const screenshotPath = path.join(config.outputDir, filename);
        await page.screenshot({ path: screenshotPath });

        screenshots.push({
          file: screenshotPath,
          title: section.title,
          section: section.name,
          path: section.path
        });
        capturedSections.push(section);

        console.log(`   ✅ Saved: ${screenshotPath}`);
      } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
      }

      sectionNum++;
    }

    await browser.close();

    // Generate summary
    console.log("\n" + "=".repeat(50));
    console.log("📊 MANUAL GENERATION COMPLETE");
    console.log("=".repeat(50));
    console.log(`\nTotal screenshots captured: ${screenshots.length}`);
    console.log(`Output directory: ${config.outputDir}\n`);

    console.log("Screenshots:");
    screenshots.forEach((s, i) => {
      console.log(`  ${i + 1}. ${s.title} → ${s.file}`);
    });

    // Write manifest file for manual generation
    const manifest = {
      generatedAt: new Date().toISOString(),
      baseUrl: config.baseUrl,
      screenshots,
      sections: capturedSections
    };

    await fs.writeFile(
      path.join(config.outputDir, "manifest.json"),
      JSON.stringify(manifest, null, 2)
    );
    console.log(`\n📄 Manifest saved to: ${path.join(config.outputDir, "manifest.json")}`);

    return screenshots;
  } catch (error) {
    console.error(`\n❌ Fatal error: ${error.message}`);
    process.exit(1);
  }
}

generateManual();
