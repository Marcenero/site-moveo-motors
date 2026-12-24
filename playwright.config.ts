import { defineConfig, devices } from "@playwright/test";

// Recusa execução direta acidental. O runner controla portas e serviços.
if (!["public", "integrated"].includes(process.env.MOVEO_E2E_MODE ?? "")) {
    throw new Error("Use npm run test:e2e ou npm run test:e2e:public.");
}

export default defineConfig({
    testDir: "./e2e",
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 180_000,
    expect: { timeout: 20_000 },
    reporter: [["list"], ["html", { open: "never" }]],
    use: {
        ...devices["Desktop Chrome"],
        baseURL: "http://127.0.0.1:4300",
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        launchOptions: process.env.MOVEO_E2E_CHROMIUM
            ? { executablePath: process.env.MOVEO_E2E_CHROMIUM }
            : {},
    },
    projects: [
        { name: "public", testMatch: "public/**/*.spec.ts" },
        ...(process.env.MOVEO_E2E_MODE === "integrated"
            ? [{ name: "admin", testMatch: "admin/**/*.spec.ts", dependencies: ["public"] }]
            : []),
    ],
});