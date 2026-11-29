import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";

function makeQuestion(questionId: string, category: string, active = true) {
    return {
        question_id: questionId,
        category,
        active,
        question: `Which choice is correct for ${questionId}?`,
        choice: {a: "First", b: "Second", c: "Third", d: "Fourth"},
        answer: "a"
    };
}

test("dashboard displays summary counts and navigates to the question bank", async ({page}) => {
    await page.route("**/api/questions", (route) => route.fulfill({
        json: [
            makeQuestion("GUI-1", "React"),
            makeQuestion("GUI-2", "TypeScript"),
            makeQuestion("GUI-3", "General", false)
        ]
    }));
    await page.route("**/api/assignments", (route) => route.fulfill({
        json: [
            {assignmentId: "GUI-ASN", assignmentName: "Sample", level: "Beginner", questionIds: ["GUI-1", "GUI-2"]}
        ]
    }));
    await page.route("**/api/results", (route) => route.fulfill({
        json: [
            {
                candidateid: "GUI-CAND",
                assignmentId: "GUI-ASN",
                question_id: "GUI-1",
                answer_selected: "a",
                result: true, status: "submitted"
            },
            {
                candidateid: "GUI-CAND",
                assignmentId: "GUI-ASN",
                question_id: "GUI-2",
                answer_selected: "b",
                result: false, status: "submitted"
            }
        ]
    }));

    await page.goto("/");
    await expect(page.getByRole("heading", {name: "Dashboard", exact: true})).toBeVisible();
    for (const [label, count] of [
        ["Total questions", "3"], ["Active questions", "2"],
        ["Total assignments", "1"], ["Total submissions", "2"]
    ]) {
        const statistic = page.locator("dl > div").filter({has: page.getByText(label, {exact: true})});
        await expect(statistic.getByRole("definition")).toHaveText(count);
    }

    await page.getByRole("link", {name: "View question bank"}).click();
    await expect(page).toHaveURL(/\/questions$/);
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", {name: "Question bank"})).toHaveAttribute("aria-current", "page");
});

test.describe("question bank with the live API", () => {
    let questionId: string;
    let otherQuestionId: string;
    let category: string;
    let assignmentId: string;

    test.beforeEach(async ({request}) => {
        const suffix = randomUUID();
        questionId = `GUI-${suffix}`;
        otherQuestionId = `GUI-OTHER-${suffix}`;
        category = `GUI category ${suffix}`;
        assignmentId = `GUI-ASN-${suffix}`;
        for (const question of [
            makeQuestion(questionId, category),
            makeQuestion(otherQuestionId, `Other ${category}`)
        ]) {
            const response = await request.post("/api/questions", {data: question});
            expect(response.status()).toBe(201);
        }
    });

    test.afterEach(async ({request}) => {
        const assignmentResponse = await request.delete(`/api/assignments/${assignmentId}`);
        expect([204, 404]).toContain(assignmentResponse.status());
        for (const id of [questionId, otherQuestionId]) {
            const response = await request.delete(`/api/questions/${id}`);
            expect([204, 404]).toContain(response.status());
        }
    });

    test("renders the table and filters by category", async ({page}) => {
        await page.goto("/questions");
        await expect(page.getByRole("columnheader", {name: "Question", exact: true})).toBeVisible();
        await page.getByLabel("Filter by category").selectOption(`Other ${category}`);
        await expect(page.getByRole("rowheader", {name: otherQuestionId, exact: true})).toBeVisible();
        await page.getByLabel("Filter by category").selectOption(category);
        await expect(page.getByRole("rowheader", {name: questionId, exact: true})).toBeVisible();
        await expect(page.getByRole("rowheader", {name: otherQuestionId, exact: true})).toHaveCount(0);
        await expect(page.getByRole("row")).toHaveCount(2);
        await page.getByLabel("Filter by category").selectOption("");
        await expect(page.getByLabel("Filter by category")).toHaveValue("");
        await expect(page.getByRole("navigation", {name: "Question pagination"})).toContainText("Page 1 of");
    });

    test("toggles active status and persists it after reload", async ({page, request}) => {
        await page.goto("/questions");
        await page.getByLabel("Filter by category").selectOption(category);
        const row = page.getByRole("row").filter({has: page.getByRole("rowheader", {name: questionId, exact: true})});
        await row.getByRole("button", {name: `Deactivate ${questionId}`, exact: true}).click();
        await expect(row.getByRole("cell", {name: "Inactive", exact: true})).toBeVisible();
        expect(await (await request.get(`/api/questions/${questionId}`)).json()).toMatchObject({active: false});

        await page.reload();
        await page.getByLabel("Filter by category").selectOption(category);
        await expect(row.getByRole("cell", {name: "Inactive", exact: true})).toBeVisible();
        await row.getByRole("button", {name: `Activate ${questionId}`, exact: true}).click();
        await expect(row.getByRole("cell", {name: "Active", exact: true})).toBeVisible();
        expect(await (await request.get(`/api/questions/${questionId}`)).json()).toMatchObject({active: true});
    });

    test("deletes an unused question from the UI and database", async ({page, request}) => {
        await page.goto("/questions");
        await page.getByLabel("Filter by category").selectOption(category);
        await page.getByRole("button", {name: `Delete ${questionId}`, exact: true}).click();
        await expect(page.getByRole("rowheader", {name: questionId, exact: true})).toHaveCount(0);
        await expect(page.getByRole("status")).toHaveText(`${questionId} was deleted.`);
        await expect(page.getByText("No questions found.", {exact: true})).toBeVisible();
        await expect(page.getByLabel("Filter by category")).toHaveValue(category);
        await page.getByLabel("Filter by category").selectOption("");
        await page.getByLabel("Filter by category").selectOption(`Other ${category}`);
        await expect(page.getByRole("rowheader", {name: otherQuestionId, exact: true})).toBeVisible();
        expect((await request.get(`/api/questions/${questionId}`)).status()).toBe(404);
    });

    test("shows the API error when an assigned question cannot be deleted", async ({page, request}) => {
        const response = await request.post("/api/assignments", {
            data: {
                assignmentId, assignmentName: "GUI protected question", level: "Beginner", questionIds: [questionId]
            }
        });
        expect(response.status()).toBe(201);
        await page.goto("/questions");
        await page.getByLabel("Filter by category").selectOption(category);
        await page.getByRole("button", {name: `Delete ${questionId}`, exact: true}).click();
        await expect(page.getByRole("alert")).toHaveText("Question is used by an assignment and cannot be deleted");
        await expect(page.getByRole("rowheader", {name: questionId, exact: true})).toBeVisible();
        await expect(page.getByRole("button", {name: `Delete ${questionId}`, exact: true})).toBeEnabled();
    });

    test("keeps the original status when an update fails", async ({page}) => {
        await page.route(`**/api/questions/${questionId}`, (route) => route.fulfill({
            status: 500, json: {error: "Could not save question"}
        }));
        await page.goto("/questions");
        await page.getByLabel("Filter by category").selectOption(category);
        const row = page.getByRole("row").filter({has: page.getByRole("rowheader", {name: questionId, exact: true})});
        await row.getByRole("button", {name: `Deactivate ${questionId}`, exact: true}).click();
        await expect(page.getByRole("alert")).toHaveText("Could not save question");
        await expect(row.getByRole("cell", {name: "Active", exact: true})).toBeVisible();
        await expect(row.getByRole("button", {name: `Deactivate ${questionId}`, exact: true})).toBeEnabled();
    });
});

test("question bank shows a useful load error", async ({page}) => {
    await page.route("**/api/questions", (route) => route.fulfill({status: 503, json: {error: "Service unavailable"}}));
    await page.goto("/questions");
    await expect(page.getByRole("alert")).toHaveText("Service unavailable");
    await expect(page.getByText("Loading questions…")).toHaveCount(0);
});

test("dashboard reports failures instead of displaying misleading zero counts", async ({page}) => {
    await page.route("**/api/results", (route) => route.fulfill({status: 503, json: {error: "Results unavailable"}}));
    await page.goto("/");
    await expect(page.getByRole("alert")).toHaveText("Results unavailable");
    await expect(page.locator("dl")).toHaveCount(0);
});

test("captures desktop and mobile layouts for visual inspection", async ({page}, testInfo) => {
    for (const viewport of [
        {name: "desktop", width: 1280, height: 900},
        {name: "mobile", width: 390, height: 844}
    ]) {
        await page.setViewportSize({width: viewport.width, height: viewport.height});
        for (const screen of [
            {name: "dashboard", path: "/", heading: "Dashboard", content: "dl"},
            {name: "question-bank", path: "/questions", heading: "Question bank", content: "table"},
            {name: "create-question", path: "/questions/new", heading: "Create question", content: "form"},
            {name: "assignments", path: "/assignments", heading: "Manage assignments", content: "form"},
            {name: "allocations", path: "/allocations", heading: "Allocate assignment", content: "form"},
            {
                name: "candidate-results",
                path: "/candidate-results",
                heading: "Candidate assignments",
                content: "#result-assignment"
            }
        ]) {
            await page.goto(screen.path);
            await expect(page.getByRole("heading", {name: screen.heading, exact: true})).toBeVisible();
            await expect(page.locator(screen.content)).toBeVisible();
            if (screen.name === "create-question") {
                await expect(page.getByRole("navigation").getByRole("link", {
                    name: "Create question",
                    exact: true
                })).toHaveAttribute("aria-current", "page");
                await expect(page.getByRole("navigation").getByRole("link", {
                    name: "Question bank",
                    exact: true
                })).not.toHaveAttribute("aria-current", "page");
            }
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);

            const name = `${screen.name}-${viewport.name}`;
            const path = testInfo.outputPath(`${name}.png`);
            await page.screenshot({path, fullPage: true});
            await testInfo.attach(name, {path, contentType: "image/png"});
        }
    }
});
