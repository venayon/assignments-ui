import {defineConfig} from "@playwright/test";
import config from "./playwright.config";

export default defineConfig({
    ...config,
    workers: 1,
    projects: [
        {
            name: "chrome",
            testMatch: "**/*.gui.spec.ts",
            use: {
                baseURL: "http://127.0.0.1:5173",
                browserName: "chromium",
                channel: "chrome",
                headless: false,
                viewport: {width: 1280, height: 900},
                launchOptions: {slowMo: 1000}
            }
        }
    ]
});
