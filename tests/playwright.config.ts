import {defineConfig} from "@playwright/test";

export default defineConfig({
    testDir: "./",
    timeout: 30_000,
    workers: 2,
    reporter: [["list"], ["html", {open: "never"}]],
    use: {
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        video: "retain-on-failure"
    },
    projects: [
        {
            name: "api",
            testIgnore: "**/*.gui.spec.ts",
            use: {baseURL: "http://127.0.0.1:3001"}
        },
        {
            name: "gui",
            testMatch: "**/*.gui.spec.ts",
            use: {baseURL: "http://127.0.0.1:5173", browserName: "chromium"}
        }
    ]
});
