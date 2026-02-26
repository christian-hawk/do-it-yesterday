import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import puppeteer from "puppeteer";
import fs from "fs/promises";
import path from "path";

const server = new Server(
  { name: "screenshot-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// Register available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "screenshot_url",
      description:
        "Take a screenshot of a URL and save it to a file. Uses Puppeteer headless browser.",
      inputSchema: {
        type: "object",
        properties: {
          url: {
            type: "string",
            description: "The URL to screenshot (e.g., http://localhost:4200/)",
          },
          outputPath: {
            type: "string",
            description:
              "The file path to save the screenshot (e.g., manuals/imgs/screenshot.png)",
          },
          fullPage: {
            type: "boolean",
            description: "Whether to capture the full scrollable page (default: false)",
          },
          width: {
            type: "number",
            description: "Viewport width in pixels (default: 1280)",
          },
          height: {
            type: "number",
            description: "Viewport height in pixels (default: 800)",
          },
        },
        required: ["url", "outputPath"],
      },
    },
    {
      name: "save_base64_image",
      description: "Save a base64-encoded image to a file",
      inputSchema: {
        type: "object",
        properties: {
          imagePath: {
            type: "string",
            description: "The file path to save the image",
          },
          imageData: {
            type: "string",
            description:
              "Base64-encoded image data (with or without data URI prefix)",
          },
        },
        required: ["imagePath", "imageData"],
      },
    },
    {
      name: "create_manual",
      description:
        "Create a manual by logging into the app and taking screenshots. POC: two-step login flow.",
      inputSchema: {
        type: "object",
        properties: {
          baseUrl: {
            type: "string",
            description: "The base URL of the app (e.g., http://localhost:4200)",
          },
          outputDir: {
            type: "string",
            description: "Directory to save screenshots (e.g., manuals/imgs)",
          },
          email: {
            type: "string",
            description: "Login email",
          },
          password: {
            type: "string",
            description: "Login password",
          },
        },
        required: ["baseUrl", "outputDir", "email", "password"],
      },
    },
  ],
}));

// Implement tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "screenshot_url") {
    const { url, outputPath, fullPage = false, width = 1280, height = 800 } = args;

    try {
      // Ensure output directory exists
      const dir = path.dirname(outputPath);
      await fs.mkdir(dir, { recursive: true });

      // Launch browser and take screenshot
      const browser = await puppeteer.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      });

      const page = await browser.newPage();
      await page.setViewport({ width, height });
      await page.goto(url, { waitUntil: "networkidle0", timeout: 30000 });
      await page.screenshot({ path: outputPath, fullPage });
      await browser.close();

      return {
        content: [
          {
            type: "text",
            text: `Screenshot saved to ${outputPath}`,
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Error taking screenshot: ${error.message}`,
          },
        ],
      };
    }
  }

  if (name === "save_base64_image") {
    const { imagePath, imageData } = args;

    try {
      // Ensure output directory exists
      const dir = path.dirname(imagePath);
      await fs.mkdir(dir, { recursive: true });

      // Remove data URI prefix if present
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");

      await fs.writeFile(imagePath, buffer);

      return {
        content: [
          {
            type: "text",
            text: `Image saved to ${imagePath} (${buffer.length} bytes)`,
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Error saving image: ${error.message}`,
          },
        ],
      };
    }
  }

  if (name === "create_manual") {
    const { baseUrl, outputDir, email, password } = args;
    const screenshots = [];

    try {
      // Ensure output directory exists
      await fs.mkdir(outputDir, { recursive: true });

      // Launch browser
      const browser = await puppeteer.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      });

      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });

      // Step 1: Navigate to login page and take screenshot
      await page.goto(baseUrl, { waitUntil: "networkidle0", timeout: 30000 });
      const loginScreenshot = path.join(outputDir, "01-login-page.png");
      await page.screenshot({ path: loginScreenshot });
      screenshots.push(loginScreenshot);

      // Step 2: Fill in login form and submit
      // Wait for email input and type email
      await page.waitForSelector('input[type="email"], input[name="email"], input[formcontrolname="email"]', { timeout: 10000 });
      await page.type('input[type="email"], input[name="email"], input[formcontrolname="email"]', email);

      // Type password
      await page.type('input[type="password"], input[name="password"], input[formcontrolname="password"]', password);

      // Take screenshot with filled form
      const filledFormScreenshot = path.join(outputDir, "02-login-filled.png");
      await page.screenshot({ path: filledFormScreenshot });
      screenshots.push(filledFormScreenshot);

      // Click login button
      await page.click('button[type="submit"], button:has-text("Login"), button:has-text("Sign in")');

      // Wait for navigation to complete
      await page.waitForNavigation({ waitUntil: "networkidle0", timeout: 30000 });

      // Step 3: Take screenshot of dashboard after login
      const dashboardScreenshot = path.join(outputDir, "03-dashboard.png");
      await page.screenshot({ path: dashboardScreenshot });
      screenshots.push(dashboardScreenshot);

      await browser.close();

      return {
        content: [
          {
            type: "text",
            text: `Manual created successfully!\n\nScreenshots saved:\n${screenshots.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Error creating manual: ${error.message}\n\nScreenshots captured before error:\n${screenshots.join("\n")}`,
          },
        ],
      };
    }
  }

  return {
    isError: true,
    content: [
      {
        type: "text",
        text: `Unknown tool: ${name}`,
      },
    ],
  };
});

// Start the server
const transport = new StdioServerTransport();
await server.connect(transport);
