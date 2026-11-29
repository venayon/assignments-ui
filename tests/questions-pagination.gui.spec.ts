import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";

const questions = Array.from({length: 26}, (_, index) => ({
    question_id: `PAGE-${String(index + 1).padStart(2, "0")}`,
    category: index < 21 ? "Java" : "Python",
    active: true,
    created_dated: "2026-01-01T00:00:00.000Z",
    question: `Pagination question ${index + 1}?`,
    choice: {a: "First", b: "Second", c: "Third", d: "Fourth"},
    answer: "a"
}));

test("paginates without missing or repeating questions and resets for category and page size", async ({page}) => {
    await page.route("**/api/questions", (route) => route.fulfill({json: questions}));
    await page.goto("/questions");
    const pagination = page.getByRole("navigation", {name: "Question pagination"});
    const previous = pagination.getByRole("button", {name: "Previous", exact: true});
    const next = pagination.getByRole("button", {name: "Next", exact: true});
    await expect(previous).toBeDisabled();
    const seen: string[] = [];
    for (let number = 1; number <= 3; number++) {
        await expect(pagination).toContainText(`Page ${number} of 3`);
        seen.push(...await page.getByRole("rowheader").allTextContents());
        if (number < 3) await next.click();
    }
    expect(seen).toEqual(questions.map((question) => question.question_id));
    await expect(page.locator("caption")).toHaveText("Showing 21–26 of 26 questions in all categories");
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(pagination).toContainText("Page 2 of 3");

    await page.getByLabel("Filter by category").selectOption("Java");
    await expect(pagination).toContainText("Page 1 of 3");
    await next.click();
    await page.getByLabel("Questions per page").selectOption("25");
    await expect(pagination).toContainText("Page 1 of 1");
    await expect(page.getByRole("rowheader")).toHaveCount(21);
    await expect(previous).toBeDisabled();
    await expect(next).toBeDisabled();
    await page.getByLabel("Filter by category").selectOption("");
    await expect(page.getByRole("rowheader")).toHaveCount(25);
    await next.click();
    await expect(page.getByRole("rowheader")).toHaveText(["PAGE-26"]);
    await page.getByLabel("Questions per page").selectOption("50");
    await expect(pagination).toContainText("Page 1 of 1");
    await expect(page.getByRole("rowheader")).toHaveCount(26);
    await page.getByLabel("Filter by category").selectOption("Python");
    await expect(page.getByRole("rowheader")).toHaveCount(5);
    await expect(page.locator("caption")).toHaveText("Showing 1–5 of 5 questions in Python");
});

test("keeps later-page actions persistent and moves back after deleting the final page", async ({page, request}) => {
    const category = `Pagination ${randomUUID()}`;
    const createdIds: string[] = [];
    try {
        for (const question of questions.slice(0, 11)) {
            const question_id = `${category}-${question.question_id}`;
            const response = await request.post("/api/questions", {
                data: {
                    question_id, category, question: question.question, choice: question.choice, answer: question.answer
                }
            });
            expect(response.status()).toBe(201);
            createdIds.push(question_id);
        }
        await page.goto("/questions");
        await page.getByLabel("Filter by category").selectOption(category);
        const pagination = page.getByRole("navigation", {name: "Question pagination"});
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        await expect(page.getByRole("rowheader")).toHaveText([createdIds[10]]);
        await page.getByRole("button", {name: `Deactivate ${createdIds[10]}`, exact: true}).click();
        await expect(page.getByRole("button", {name: `Activate ${createdIds[10]}`, exact: true})).toBeEnabled();
        expect(await (await request.get(`/api/questions/${encodeURIComponent(createdIds[10])}`)).json()).toMatchObject({active: false});
        await expect(pagination).toContainText("Page 2 of 2");

        await page.reload();
        await page.getByLabel("Filter by category").selectOption(category);
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        await expect(page.getByRole("cell", {name: "Inactive", exact: true})).toBeVisible();
        await page.getByRole("button", {name: `Delete ${createdIds[10]}`, exact: true}).click();
        await expect(pagination).toContainText("Page 1 of 1");
        await expect(page.getByRole("rowheader")).toHaveText(createdIds.slice(0, 10));
        expect((await request.get(`/api/questions/${encodeURIComponent(createdIds[10])}`)).status()).toBe(404);

        for (const id of createdIds.slice(0, 10)) {
            await page.getByRole("button", {name: `Delete ${id}`, exact: true}).click();
            await expect(page.getByRole("rowheader", {name: id, exact: true})).toHaveCount(0);
        }
        await expect(page.getByText("No questions found.", {exact: true})).toBeVisible();
        await expect(pagination).toHaveCount(0);
        await expect(page.getByLabel("Filter by category")).toHaveValue(category);
    } finally {
        for (const id of createdIds) {
            const response = await request.delete(`/api/questions/${encodeURIComponent(id)}`);
            expect([204, 404]).toContain(response.status());
        }
    }
});

test("shows the empty question bank without pagination", async ({page}) => {
    await page.route("**/api/questions", (route) => route.fulfill({json: []}));
    await page.goto("/questions");
    await expect(page.getByText("No questions found.", {exact: true})).toBeVisible();
    await expect(page.getByRole("navigation", {name: "Question pagination"})).toHaveCount(0);
});

test("captures pagination on desktop and mobile without page overflow", async ({page}, testInfo) => {
    await page.route("**/api/questions", (route) => route.fulfill({json: questions}));
    for (const viewport of [
        {name: "desktop", width: 1280, height: 900},
        {name: "mobile", width: 390, height: 844}
    ]) {
        await page.setViewportSize(viewport);
        await page.goto("/questions");
        const pagination = page.getByRole("navigation", {name: "Question pagination"});
        await expect(pagination).toContainText("Page 1 of 3");
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        await expect(pagination).toContainText("Page 2 of 3");
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        const path = testInfo.outputPath(`questions-pagination-${viewport.name}.png`);
        await page.screenshot({path, fullPage: true});
        await testInfo.attach(viewport.name, {path, contentType: "image/png"});
    }
});
