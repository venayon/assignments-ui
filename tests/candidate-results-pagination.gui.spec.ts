import {expect, test} from "@playwright/test";
import type {QuizAttempt} from "../frontend/src/types";

const results: QuizAttempt[] = Array.from({length: 26}, (_, index) => ({
    attemptId: `RESULT-PAGE-${index + 1}`,
    assignmentId: index < 21 ? "PAGE-JAVA" : "PAGE-PYTHON",
    assignmentName: index < 21 ? "Java assessment" : "Python assessment",
    level: "Beginner",
    totalQuestions: 1,
    passPercent: 80,
    candidateid: "pagination@example.test",
    email: "pagination@example.test",
    attempt: index < 21 ? index + 1 : index - 20,
    attemptCount: index < 21 ? 21 : 5,
    status: index % 3 === 0 ? "submitted" : index % 3 === 1 ? "closed" : "in_progress",
    startedAt: "2026-01-01T10:00:00.000Z",
    lastSavedAt: "2026-01-01T10:05:00.000Z",
    submittedAt: index % 3 === 0 ? "2026-01-01T10:05:00.000Z" : undefined,
    passed: index % 3 === 0 ? true : undefined,
    scorePercent: index % 3 === 0 ? 100 : undefined,
    correctAnswers: index % 3 === 0 ? 1 : undefined,
    questions: [{
        question_id: `QUESTION-${index + 1}`, category: "General", question: `Saved question ${index + 1}?`,
        choice: {a: "First", b: "Second", c: "Third", d: "Fourth"}, answer: "a", answer_selected: "a"
    }]
}));

test.beforeEach(async ({page}) => {
    await page.route("**/api/results", (route) => route.fulfill({json: results}));
    await page.route("**/api/results/*", (route) => {
        const id = new URL(route.request().url()).pathname.split("/").pop();
        const result = results.find((row) => row.attemptId === id);
        return route.fulfill({status: result ? 200 : 404, json: result || {error: "Result not found"}});
    });
});

test("paginates complete attempts and resets the page for assignment and page size", async ({page}) => {
    await page.goto("/candidate-results");
    const pagination = page.getByRole("navigation", {name: "Candidate results pagination"});
    const previous = pagination.getByRole("button", {name: "Previous", exact: true});
    const next = pagination.getByRole("button", {name: "Next", exact: true});
    await expect(previous).toBeDisabled();
    const seen: string[] = [];
    for (let number = 1; number <= 3; number++) {
        await expect(pagination).toContainText(`Page ${number} of 3`);
        for (const link of await page.getByRole("table").getByRole("link").all()) {
            seen.push((await link.getAttribute("href"))!.split("?")[0]);
        }
        if (number < 3) await next.click();
    }
    expect(seen).toEqual(results.map((result) => `/candidate-results/${result.attemptId}`));
    await expect(page.locator("caption")).toContainText("Showing 21–26 of 26 attempts.");
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(pagination).toContainText("Page 2 of 3");
    await page.getByLabel("Filter by assignment name").selectOption("PAGE-JAVA");
    await expect(pagination).toContainText("Page 1 of 3");
    await next.click();
    await page.getByLabel("Attempts per page").selectOption("25");
    await expect(pagination).toContainText("Page 1 of 1");
    await expect(page.locator("tbody tr")).toHaveCount(21);
    await expect(previous).toBeDisabled();
    await expect(next).toBeDisabled();
    await page.getByLabel("Filter by assignment name").selectOption("");
    await expect(page.locator("tbody tr")).toHaveCount(25);
    await next.click();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await page.getByLabel("Attempts per page").selectOption("50");
    await expect(pagination).toContainText("Page 1 of 1");
    await expect(page.locator("tbody tr")).toHaveCount(26);
    await page.getByLabel("Filter by assignment name").selectOption("PAGE-PYTHON");
    await expect(page.locator("tbody tr")).toHaveCount(5);
    await expect(page.locator("caption")).toContainText("Showing 1–5 of 5 attempts.");
});

test("keeps total attempt counts across pages and opens exact submitted, closed and unfinished attempts", async ({page}) => {
    for (const index of [21, 22, 23]) {
        await page.goto("/candidate-results");
        const pagination = page.getByRole("navigation", {name: "Candidate results pagination"});
        await expect(page.locator("tbody tr").first().getByRole("cell").nth(5)).toHaveText("1");
        await expect(page.locator("tbody tr").first().getByRole("cell").nth(6)).toHaveText("21");
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        const result = results[index];
        const link = page.locator(`a[href^="/candidate-results/${result.attemptId}?"]`);
        const row = page.getByRole("row").filter({has: link});
        await expect(row.getByRole("cell").nth(5)).toHaveText(String(result.attempt));
        await expect(row.getByRole("cell").nth(6)).toHaveText("5");
        const href = await link.getAttribute("href");
        expect(href).toContain("candidateid=pagination%40example.test");
        if (result.submittedAt) expect(href).toContain("submittedAt=");
        if (index === 21) await row.click();
        else if (index === 22) await row.press("Enter");
        else await link.click();
        await expect(page).toHaveURL(new RegExp(`/candidate-results/${result.attemptId}\\?`));
        await expect(page.getByRole("region", {name: "Quiz result"})).toContainText(`Attempt: ${result.attempt}`);
        await expect(page.getByRole("heading", {
            name: result.status === "submitted" ? "Passed" : "Incomplete",
            exact: true
        })).toBeVisible();
        await expect(page.getByRole("region", {name: "Review question 1"})).toContainText(result.questions[0].question);
        await expect(page.getByRole("radio")).toHaveCount(0);
    }
});

test("handles an empty result list and load errors without pagination", async ({page}) => {
    await page.route("**/api/results", (route) => route.fulfill({json: []}));
    await page.goto("/candidate-results");
    await expect(page.getByText("No candidate assignments found.", {exact: true})).toBeVisible();
    await expect(page.getByRole("navigation", {name: "Candidate results pagination"})).toHaveCount(0);
    await page.route("**/api/results", (route) => route.fulfill({status: 503, json: {error: "Results unavailable"}}));
    await page.reload();
    await expect(page.getByRole("alert")).toHaveText("Results unavailable");
    await expect(page.getByRole("navigation", {name: "Candidate results pagination"})).toHaveCount(0);
});

test("captures candidate pagination at desktop and mobile sizes without page overflow", async ({page}, testInfo) => {
    for (const viewport of [
        {name: "desktop", width: 1280, height: 900},
        {name: "mobile", width: 390, height: 844}
    ]) {
        await page.setViewportSize(viewport);
        await page.goto("/candidate-results");
        const pagination = page.getByRole("navigation", {name: "Candidate results pagination"});
        await expect(pagination).toContainText("Page 1 of 3");
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        await expect(pagination).toContainText("Page 2 of 3");
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        const path = testInfo.outputPath(`candidate-results-pagination-${viewport.name}.png`);
        await page.screenshot({path, fullPage: true});
        await testInfo.attach(viewport.name, {path, contentType: "image/png"});
    }
});
