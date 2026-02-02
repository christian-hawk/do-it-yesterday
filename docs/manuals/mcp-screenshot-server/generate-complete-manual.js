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

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Comprehensive section definitions with ALL sub-pages
const sections = [
  // ============ AUTHENTICATION ============
  {
    category: "01-auth",
    name: "login-page",
    title: "Login Page",
    description: "The main entry point to Q&C Services. Enter your email and password to access the platform.",
    actions: "Enter credentials, click Sign In, use 'Forgot Password' link if needed.",
    path: "/auth/login",
    requiresAuth: false,
  },

  // ============ DASHBOARD ============
  {
    category: "02-dashboard",
    name: "main-dashboard",
    title: "Main Dashboard",
    description: "Central hub showing shipment metrics, status distribution, and monthly trends.",
    actions: "View metrics, export CSV, refresh data, filter shipments by status/date/errors, click shipments to view details.",
    path: "/",
  },

  // ============ DISPOSITIONS ============
  {
    category: "03-dispositions",
    name: "list",
    title: "Dispositions List",
    description: "All disposition records with their status, progress, and customer information.",
    actions: "Search by customer/lot/reference, click 'Create New Disposition', click any row to view details.",
    path: "/release",
  },
  {
    category: "03-dispositions",
    name: "create-new",
    title: "Create New Disposition",
    description: "Form to create a new disposition record for tracking shipments.",
    actions: "Select customer, enter shipment reference, add lot information, attach documents, submit.",
    path: "/release/create",
  },
  {
    category: "03-dispositions",
    name: "detail-view",
    title: "Disposition Detail View",
    description: "Complete details of a disposition including documents, validation status, and audit trail.",
    actions: "View all attached documents, check validation results, see processing timeline, download reports.",
    path: "/release",
    clickFirst: true, // Click first item to see detail
  },
  {
    category: "03-dispositions",
    name: "document-comparison",
    title: "Disposition Document Comparison",
    description: "AI-powered comparison of disposition documents using Gemini.",
    actions: "Select documents to compare, run AI analysis, view differences, generate comparison report.",
    path: "/release/compare",
  },

  // ============ CLIENTS ============
  {
    category: "04-clients",
    name: "home",
    title: "Client Management Home",
    description: "Central hub for all client-related features with quick statistics.",
    actions: "Navigate to CIR, profiles, import/export, access control, settings, or analytics.",
    path: "/clients",
  },
  {
    category: "04-clients",
    name: "information-records-list",
    title: "Client Information Records (CIR)",
    description: "List of all Client Information Records with their associated products and organizations.",
    actions: "Search CIRs, create new record, import data, click to view details.",
    path: "/clients/records",
  },
  {
    category: "04-clients",
    name: "cir-detail",
    title: "CIR Detail View",
    description: "Complete client information record with all associated data.",
    actions: "View client details, see associated products, check organizations, edit record.",
    path: "/clients/records",
    clickFirst: true,
  },
  {
    category: "04-clients",
    name: "cir-create",
    title: "Create New CIR",
    description: "Form to create a new Client Information Record.",
    actions: "Fill client details, add products, link organizations, configure process settings.",
    path: "/clients/records/new",
  },
  {
    category: "04-clients",
    name: "cir-import",
    title: "Import CIR Data",
    description: "Bulk import Client Information Records from CSV or Excel files.",
    actions: "Upload file, map columns, preview data, confirm import.",
    path: "/clients/records/import",
  },
  {
    category: "04-clients",
    name: "access-control",
    title: "Client Access Control",
    description: "Manage user permissions and access levels for client data.",
    actions: "Assign users to clients, set permission levels, configure role-based access.",
    path: "/clients/access-control",
  },

  // ============ MPD (Master Product Database) ============
  {
    category: "05-mpd",
    name: "products-list",
    title: "Products List",
    description: "Master database of all products with their DIN/NPN, type, and organization.",
    actions: "Search products, create new product, import MPD data, import carriers, click to view details.",
    path: "/mpd/products",
  },
  {
    category: "05-mpd",
    name: "product-detail",
    title: "Product Detail View",
    description: "Complete product information including specifications and testing requirements.",
    actions: "View product specs, see testing requirements, check associated shipments, edit product.",
    path: "/mpd/products",
    clickFirst: true,
  },
  {
    category: "05-mpd",
    name: "product-create",
    title: "Create New Product",
    description: "Form to add a new product to the Master Product Database.",
    actions: "Enter product name, select type, add DIN/NPN, assign organization, configure testing.",
    path: "/mpd/products/new",
  },
  {
    category: "05-mpd",
    name: "mpd-import",
    title: "Import MPD Data",
    description: "Bulk import products into the Master Product Database.",
    actions: "Upload file, map columns, validate data, preview changes, confirm import.",
    path: "/mpd/import",
  },
  {
    category: "05-mpd",
    name: "organizations-list",
    title: "Organizations List",
    description: "Directory of all organizations including MAHs, labs, and carriers.",
    actions: "Search organizations, create new organization, click to view details.",
    path: "/mpd/organizations",
  },
  {
    category: "05-mpd",
    name: "organization-detail",
    title: "Organization Detail View",
    description: "Complete organization information with contacts and certifications.",
    actions: "View organization details, see associated products, check certifications, edit organization.",
    path: "/mpd/organizations",
    clickFirst: true,
  },
  {
    category: "05-mpd",
    name: "organization-create",
    title: "Create New Organization",
    description: "Form to add a new organization to the system.",
    actions: "Enter organization name, add contact info, upload certifications, assign type.",
    path: "/mpd/organizations/new",
  },

  // ============ REPORTS ============
  {
    category: "06-reports",
    name: "home",
    title: "Reports & Analytics Home",
    description: "Central dashboard for all reporting and analytics features.",
    actions: "Navigate to shipment, product, organization, audit, operational, or client reports.",
    path: "/reports",
  },
  // Shipment Reports
  {
    category: "06-reports",
    name: "shipment-status-dashboard",
    title: "Shipment Status Dashboard",
    description: "Overview of all shipments with their current status and progress.",
    actions: "Filter by status, date, customer; export data; click shipments for details.",
    path: "/reports/shipments/status-dashboard",
  },
  {
    category: "06-reports",
    name: "document-completeness",
    title: "Document Completeness Report",
    description: "Track document upload status and acceptance across shipments.",
    actions: "Filter by document type, see missing documents, export report.",
    path: "/reports/shipments/document-completeness",
  },
  {
    category: "06-reports",
    name: "disposition-records",
    title: "Disposition Records Report",
    description: "Complete disposition analysis per shipment.",
    actions: "View disposition details, filter by status, export data.",
    path: "/reports/shipments/disposition",
  },
  {
    category: "06-reports",
    name: "shipment-timeline",
    title: "Shipment Timeline Report",
    description: "Chronological audit trail per shipment.",
    actions: "View timeline events, filter by date range, export timeline.",
    path: "/reports/shipments/timeline",
  },
  // Product Reports
  {
    category: "06-reports",
    name: "product-master-database",
    title: "Product Master Database Report",
    description: "Comprehensive product catalog report.",
    actions: "Filter products, export catalog, view product analytics.",
    path: "/reports/products/master-database",
  },
  {
    category: "06-reports",
    name: "testing-requirements",
    title: "Testing Requirements Report",
    description: "Testing configurations and requirements per product.",
    actions: "View required tests, filter by product type, export requirements.",
    path: "/reports/products/testing-requirements",
  },
  {
    category: "06-reports",
    name: "product-deviations",
    title: "Product Deviations Report",
    description: "Track and analyze product deviations.",
    actions: "View deviations, filter by severity, track resolution status.",
    path: "/reports/products/deviations",
  },
  {
    category: "06-reports",
    name: "product-usage-analytics",
    title: "Product Usage Analytics",
    description: "Product utilization metrics across shipments.",
    actions: "View usage trends, filter by date range, export analytics.",
    path: "/reports/products/usage-analytics",
  },
  // Organization Reports
  {
    category: "06-reports",
    name: "organization-directory",
    title: "Organization Directory Report",
    description: "Complete organization directory with contact information.",
    actions: "Search organizations, filter by type, export directory.",
    path: "/reports/organizations/directory",
  },
  {
    category: "06-reports",
    name: "organization-activity",
    title: "Organization Activity Report",
    description: "Track interactions and activity per organization.",
    actions: "View activity history, filter by date, analyze trends.",
    path: "/reports/organizations/activity",
  },
  {
    category: "06-reports",
    name: "lab-performance",
    title: "Lab Performance Report",
    description: "Testing laboratory performance metrics and statistics.",
    actions: "Compare lab performance, view turnaround times, analyze accuracy.",
    path: "/reports/organizations/lab-performance",
  },
  // Audit Reports
  {
    category: "06-reports",
    name: "system-audit-log",
    title: "System Audit Log",
    description: "Complete audit trail of all system activities.",
    actions: "Filter by user, action type, date range; export audit log.",
    path: "/reports/audit/system-logs",
  },
  {
    category: "06-reports",
    name: "user-activity",
    title: "User Activity Report",
    description: "Track individual user actions and activity patterns.",
    actions: "Select user, view activity timeline, analyze patterns.",
    path: "/reports/audit/user-activity",
  },
  {
    category: "06-reports",
    name: "security-events",
    title: "Security Events Report",
    description: "Security-related events including login attempts and access changes.",
    actions: "Filter by event type, review security incidents, export report.",
    path: "/reports/audit/security-events",
  },
  {
    category: "06-reports",
    name: "data-change-history",
    title: "Data Change History",
    description: "Historical record of all data modifications in the system.",
    actions: "Filter by entity type, view change details, compare versions.",
    path: "/reports/audit/change-history",
  },
  // Operational Reports
  {
    category: "06-reports",
    name: "operations-dashboard",
    title: "Operations Dashboard",
    description: "High-level operational metrics and system health.",
    actions: "View system metrics, monitor performance, check health indicators.",
    path: "/reports/operations/dashboard",
  },
  {
    category: "06-reports",
    name: "document-processing",
    title: "Document Processing Report",
    description: "Document processing statistics and performance.",
    actions: "View processing times, analyze success rates, identify bottlenecks.",
    path: "/reports/operations/document-processing",
  },
  // Client Reports
  {
    category: "06-reports",
    name: "cir-generation",
    title: "CIR Generation Report",
    description: "Client Information Record generation and status.",
    actions: "Generate CIR reports, filter by client, export documents.",
    path: "/reports/client/cir",
  },
  // Confirmatory Testing
  {
    category: "06-reports",
    name: "confirmatory-testing-list",
    title: "Confirmatory Testing Schedule",
    description: "List of all confirmatory testing schedules and their status.",
    actions: "View schedules, create new schedule, filter by status, track overdue tests.",
    path: "/reports/confirmatory-testing",
  },
  {
    category: "06-reports",
    name: "confirmatory-testing-create",
    title: "Create Testing Schedule",
    description: "Form to create a new confirmatory testing schedule.",
    actions: "Select product, set testing dates, assign lab, configure requirements.",
    path: "/reports/confirmatory-testing/new",
  },
  {
    category: "06-reports",
    name: "confirmatory-testing-detail",
    title: "Testing Schedule Detail",
    description: "Detailed view of a confirmatory testing schedule.",
    actions: "View schedule details, check test results, see audit log, update status.",
    path: "/reports/confirmatory-testing",
    clickFirst: true,
  },

  // ============ COMPLIANCE ============
  {
    category: "07-compliance",
    name: "home",
    title: "Compliance Dashboard",
    description: "Central hub for compliance monitoring and document auditing.",
    actions: "Navigate to document comparison, view compliance status, access audit tools.",
    path: "/compliance",
  },
  {
    category: "07-compliance",
    name: "document-comparison-list",
    title: "Document Comparison List",
    description: "List of documents available for comparison and audit.",
    actions: "Select documents to compare, view comparison history, start new comparison.",
    path: "/compliance/document-comparison",
  },
  {
    category: "07-compliance",
    name: "document-comparison-detail",
    title: "Document Comparison Analysis",
    description: "AI-powered side-by-side document comparison using Gemini.",
    actions: "View differences highlighted, see AI analysis, generate comparison report, approve/reject.",
    path: "/compliance/document-comparison/compare",
  },

  // ============ NOTIFICATIONS ============
  {
    category: "08-notifications",
    name: "list",
    title: "Notifications Center",
    description: "All notifications with filtering by type, status, and priority.",
    actions: "Filter by category (Security, Projects, Tasks, Documents, Test Results), mark as read, click to view details.",
    path: "/notifications",
  },
  {
    category: "08-notifications",
    name: "detail",
    title: "Notification Detail",
    description: "Detailed view of a specific notification with context and actions.",
    actions: "View full notification, navigate to related item, mark as resolved.",
    path: "/notifications",
    clickFirst: true,
  },
  {
    category: "08-notifications",
    name: "preferences",
    title: "Notification Preferences",
    description: "Configure which notifications you receive and how.",
    actions: "Enable/disable notification types, set email preferences, configure priorities.",
    path: "/notifications/preferences",
  },
  {
    category: "08-notifications",
    name: "security-dashboard",
    title: "Security Dashboard",
    description: "Security-related notifications and monitoring.",
    actions: "View security alerts, monitor login attempts, track suspicious activity.",
    path: "/notifications/security",
  },

  // ============ SETTINGS ============
  {
    category: "09-settings",
    name: "profile",
    title: "Profile Settings",
    description: "View and manage your personal profile information.",
    actions: "View email, role, status; access security settings; manage devices.",
    path: "/settings",
  },
  {
    category: "09-settings",
    name: "devices",
    title: "Trusted Devices",
    description: "Manage devices that have accessed your account.",
    actions: "View device list, see last access time, revoke device access.",
    path: "/settings/devices",
  },
  {
    category: "09-settings",
    name: "change-password",
    title: "Change Password",
    description: "Update your account password.",
    actions: "Enter current password, set new password, confirm change.",
    path: "/settings/change-password",
  },
  {
    category: "09-settings",
    name: "mfa-methods",
    title: "MFA Methods",
    description: "Configure multi-factor authentication for your account.",
    actions: "Enable/disable MFA, add authenticator app, configure backup codes.",
    path: "/settings/mfa-methods",
  },
  {
    category: "09-settings",
    name: "signatures",
    title: "Digital Signatures",
    description: "Manage your digital signatures for document approvals.",
    actions: "Upload signature image, configure signature preferences, view signature history.",
    path: "/settings/signatures",
  },

  // ============ ADMIN ============
  {
    category: "10-admin",
    name: "users-list",
    title: "User Management",
    description: "Manage all user accounts, roles, and permissions.",
    actions: "Search users, add new user, edit user details, block/unblock accounts, assign roles.",
    path: "/admin/users",
  },
  {
    category: "10-admin",
    name: "add-user-dialog",
    title: "Add New User Dialog",
    description: "Form to create a new user account.",
    actions: "Enter email, assign role, set initial password, configure permissions.",
    path: "/admin/users",
    openDialog: "Add User",
  },
];

async function generateCompleteManual() {
  const results = [];
  let screenshotNum = 0;

  console.log("🚀 Q&C COMPLETE MANUAL GENERATION");
  console.log("=".repeat(60));
  console.log(`Total sections to capture: ${sections.length}`);
  console.log("=".repeat(60));

  try {
    await fs.mkdir(config.outputDir, { recursive: true });

    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--window-size=1400,900"],
    });

    const page = await browser.newPage();
    await page.setViewport(config.viewport);

    // Capture login page first (before auth)
    console.log("\n📸 [0] Capturing Login Page...");
    await page.goto(`${config.baseUrl}/auth/login`, { waitUntil: "networkidle0", timeout: 30000 });
    await delay(1000);
    const loginPath = path.join(config.outputDir, "01-auth-login-page.png");
    await page.screenshot({ path: loginPath });
    results.push({
      num: 0,
      file: loginPath,
      category: "01-auth",
      name: "login-page",
      title: "Login Page",
      description: "The main entry point to Q&C Services. Enter your email and password to access the platform.",
      actions: "Enter credentials, click Sign In, use 'Forgot Password' link if needed.",
    });
    console.log(`   ✅ Saved: ${loginPath}`);

    // Login
    console.log("\n🔐 Logging in...");
    await page.waitForSelector('input[type="email"], input[formcontrolname="email"]', { timeout: 10000 });
    await page.type('input[type="email"], input[formcontrolname="email"]', config.email);
    await page.type('input[type="password"], input[formcontrolname="password"]', config.password);
    await page.click('button[type="submit"]');
    await page.waitForNavigation({ waitUntil: "networkidle0", timeout: 30000 });
    console.log("   ✅ Login successful\n");

    // Capture each section
    for (const section of sections) {
      if (section.requiresAuth === false) continue; // Skip login page, already captured

      screenshotNum++;
      const paddedNum = String(screenshotNum).padStart(2, "0");
      const filename = `${section.category}-${section.name}.png`;
      const filepath = path.join(config.outputDir, filename);

      console.log(`📸 [${screenshotNum}/${sections.length}] ${section.title}...`);

      try {
        // Navigate to the page
        await page.goto(`${config.baseUrl}${section.path}`, {
          waitUntil: "networkidle0",
          timeout: 30000,
        });
        await delay(1500);

        // Handle special cases
        if (section.clickFirst) {
          // Click first item in a table/list to see details
          try {
            const firstRow = await page.$('table tbody tr:first-child, [class*="list"] > *:first-child, a[href*="/"]');
            if (firstRow) {
              await firstRow.click();
              await delay(2000);
              await page.waitForNavigation({ waitUntil: "networkidle0", timeout: 10000 }).catch(() => {});
            }
          } catch (e) {
            console.log(`   ⚠️  Could not click first item: ${e.message}`);
          }
        }

        if (section.openDialog) {
          // Click button to open a dialog
          try {
            const button = await page.$(`button:has-text("${section.openDialog}"), button[aria-label*="${section.openDialog}"]`);
            if (button) {
              await button.click();
              await delay(1500);
            } else {
              // Try finding by text content
              const buttons = await page.$$('button');
              for (const btn of buttons) {
                const text = await btn.evaluate(el => el.textContent);
                if (text && text.includes(section.openDialog)) {
                  await btn.click();
                  await delay(1500);
                  break;
                }
              }
            }
          } catch (e) {
            console.log(`   ⚠️  Could not open dialog: ${e.message}`);
          }
        }

        // Take screenshot
        await page.screenshot({ path: filepath });

        results.push({
          num: screenshotNum,
          file: filepath,
          category: section.category,
          name: section.name,
          title: section.title,
          description: section.description,
          actions: section.actions,
          path: section.path,
        });

        console.log(`   ✅ ${filepath}`);
      } catch (error) {
        console.log(`   ❌ Failed: ${error.message}`);
      }
    }

    await browser.close();

    // Save manifest
    const manifest = {
      generatedAt: new Date().toISOString(),
      baseUrl: config.baseUrl,
      totalScreenshots: results.length,
      sections: results,
    };

    await fs.writeFile(
      path.join(config.outputDir, "manifest.json"),
      JSON.stringify(manifest, null, 2)
    );

    // Print summary
    console.log("\n" + "=".repeat(60));
    console.log("📊 GENERATION COMPLETE");
    console.log("=".repeat(60));
    console.log(`Total screenshots: ${results.length}`);
    console.log(`Output directory: ${config.outputDir}`);
    console.log(`Manifest: ${path.join(config.outputDir, "manifest.json")}`);

    // Group by category
    const byCategory = {};
    for (const r of results) {
      if (!byCategory[r.category]) byCategory[r.category] = [];
      byCategory[r.category].push(r);
    }

    console.log("\nScreenshots by category:");
    for (const [cat, items] of Object.entries(byCategory)) {
      console.log(`\n  ${cat}:`);
      for (const item of items) {
        console.log(`    - ${item.title}`);
      }
    }

    return results;
  } catch (error) {
    console.error(`\n❌ Fatal error: ${error.message}`);
    process.exit(1);
  }
}

generateCompleteManual();
