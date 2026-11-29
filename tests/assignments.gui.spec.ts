import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";

test.describe("manage assignments", () => {
    let assignmentId: string;
    let firstQuestionId: string;
    let secondQuestionId: string;
    let inactiveQuestionId: string;

    test.beforeEach(async ({request}) => {
        const suffix = randomUUID();
        assignmentId = `GUI-ASN-${suffix}`;
        firstQuestionId = `GUI-FIRST-${suffix}`;
        secondQuestionId = `GUI-SECOND-${suffix}`;
        inactiveQuestionId = `GUI-INACTIVE-${suffix}`;
        for (const [questionId, active] of [
            [firstQuestionId, true], [secondQuestionId, true], [inactiveQuestionId, false]
        ] as const) {
            const response = await request.post("/api/questions", {
                data: {
                    question_id: questionId, category: "React", active,
                    question: `Which answer is correct for ${questionId}?`,
                    choice: {a: "First", b: "Second", c: "Third", d: "Fourth"}, answer: "b"
                }
            });
            expect(response.status()).toBe(201);
        }
    });

    test.afterEach(async ({request}) => {
        const assignment = await request.delete(`/api/assignments/${assignmentId}`);
        expect([204, 404]).toContain(assignment.status());
        for (const id of [firstQuestionId, secondQuestionId, inactiveQuestionId]) {
            const response = await request.delete(`/api/questions/${id}`);
            expect([204, 404]).toContain(response.status());
        }
    });

    test("validates required details, level and question selection before submitting", async ({page}) => {
        let submissions = 0;
        page.on("request", (request) => {
            if (request.method() === "POST" && new URL(request.url()).pathname === "/api/assignments") submissions++;
        });
        await page.goto("/assignments");
        await expect(page.getByRole("combobox", {name: "Level", exact: true}).locator("option")).toHaveText([
            "Select a level", "Beginner", "Intermediate", "Advanced"
        ]);
        for (const value of ["", "   "]) {
            await page.getByLabel("Assignment ID", {exact: true}).fill(value);
            await page.getByLabel("Assignment name", {exact: true}).fill(value);
            await page.getByRole("button", {name: "Create assignment", exact: true}).click();
            await expect(page.getByRole("alert").getByRole("listitem")).toHaveCount(4);
            await expect(page.getByRole("alert")).toBeFocused();
            await expect(page.getByRole("alert")).toContainText("Select at least one active question.");
        }
        expect(submissions).toBe(0);
    });

    test("creates an assignment from active questions and persists its level and question count", async ({
                                                                                                             page,
                                                                                                             request
                                                                                                         }, testInfo) => {
        await page.goto("/");
        await page.getByRole("navigation").getByRole("link", {name: "Assignments", exact: true}).click();
        await expect(page).toHaveURL(/\/assignments$/);
        await expect(page.getByRole("navigation").getByRole("link", {
            name: "Assignments",
            exact: true
        })).toHaveAttribute("aria-current", "page");
        await expect(page.getByRole("checkbox", {name: new RegExp(inactiveQuestionId)})).toHaveCount(0);
        await page.getByLabel("Assignment ID", {exact: true}).fill(` ${assignmentId} `);
        await page.getByLabel("Assignment name", {exact: true}).fill(" React fundamentals ");
        await page.getByLabel("Level", {exact: true}).selectOption("Intermediate");
        const first = page.getByRole("checkbox", {name: new RegExp(firstQuestionId)});
        const second = page.getByRole("checkbox", {name: new RegExp(secondQuestionId)});
        await first.check();
        await second.check();
        await second.uncheck();
        await expect(page.getByText("Selected questions: 1", {exact: true})).toBeVisible();
        await second.check();
        await expect(page.getByText("Selected questions: 2", {exact: true})).toBeVisible();

        for (const viewport of [
            {name: "desktop", width: 1280, height: 900},
            {name: "mobile", width: 390, height: 844}
        ]) {
            await page.setViewportSize({width: viewport.width, height: viewport.height});
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
            const name = `assignments-selected-${viewport.name}`;
            const path = testInfo.outputPath(`${name}.png`);
            await page.screenshot({path, fullPage: true});
            await testInfo.attach(name, {path, contentType: "image/png"});
        }

        await page.getByRole("button", {name: "Create assignment", exact: true}).click();
        await expect(page.getByRole("status")).toContainText(`Assignment React fundamentals (${assignmentId}) was created.`);
        const response = await request.get(`/api/assignments/${assignmentId}`);
        expect(response.status()).toBe(200);
        expect(await response.json()).toMatchObject({
            assignmentId, assignmentName: "React fundamentals", level: "Intermediate",
            questionIds: [firstQuestionId, secondQuestionId]
        });
        await expect(page.getByLabel("Assignment ID", {exact: true})).toHaveValue("");
        await expect(page.getByLabel("Assignment name", {exact: true})).toHaveValue("");
        await expect(page.getByLabel("Level", {exact: true})).toHaveValue("");
        await expect(first).not.toBeChecked();
        await expect(second).not.toBeChecked();
        const row = page.getByRole("row").filter({has: page.getByRole("rowheader", {name: assignmentId, exact: true})});
        await expect(row.getByRole("cell", {name: "Intermediate", exact: true})).toBeVisible();
        await expect(row.getByRole("cell", {name: "2", exact: true})).toBeVisible();
        const start = row.getByRole("link", {name: "Start Quiz: React fundamentals", exact: true});
        await expect(start).toHaveAttribute("href", `/assignments/${assignmentId}/run`);
        await start.click();
        await expect(page.getByRole("heading", {name: "React fundamentals", exact: true})).toBeVisible();
        await expect(page.getByLabel("Candidate ID", {exact: true})).toBeVisible();
        await expect(page.getByRole("navigation")).toHaveCount(0);
        await page.goto("/assignments");
        await page.reload();
        await expect(row.getByRole("cell", {name: "React fundamentals", exact: true})).toBeVisible();
    });

    test("preserves the form when an assignment ID already exists", async ({page, request}) => {
        const response = await request.post("/api/assignments", {
            data: {
                assignmentId, assignmentName: "Existing assignment", level: "Beginner", questionIds: [firstQuestionId]
            }
        });
        expect(response.status()).toBe(201);
        await page.goto("/assignments");
        await page.getByLabel("Assignment ID", {exact: true}).fill(assignmentId);
        await page.getByLabel("Assignment name", {exact: true}).fill("Keep these details");
        await page.getByLabel("Level", {exact: true}).selectOption("Advanced");
        const question = page.getByRole("checkbox", {name: new RegExp(secondQuestionId)});
        await question.check();
        await page.getByRole("button", {name: "Create assignment", exact: true}).click();
        await expect(page.getByRole("alert")).toContainText("A record with that ID already exists");
        await expect(page.getByLabel("Assignment name", {exact: true})).toHaveValue("Keep these details");
        await expect(page.getByLabel("Level", {exact: true})).toHaveValue("Advanced");
        await expect(question).toBeChecked();
        await expect(page.getByRole("button", {name: "Create assignment", exact: true})).toBeEnabled();
        expect(await (await request.get(`/api/assignments/${assignmentId}`)).json()).toMatchObject({
            assignmentName: "Existing assignment", level: "Beginner", questionIds: [firstQuestionId]
        });
    });

    test("rejects a selected question that becomes inactive before saving", async ({page, request}) => {
        await page.goto("/assignments");
        await page.getByLabel("Assignment ID", {exact: true}).fill(assignmentId);
        await page.getByLabel("Assignment name", {exact: true}).fill("Stale selection");
        await page.getByLabel("Level", {exact: true}).selectOption("Beginner");
        await page.getByRole("checkbox", {name: new RegExp(firstQuestionId)}).check();
        expect((await request.patch(`/api/questions/${firstQuestionId}`, {data: {active: false}})).status()).toBe(200);
        await page.getByRole("button", {name: "Create assignment", exact: true}).click();
        await expect(page.getByRole("alert")).toContainText("Every assignment question must exist and be active");
        expect((await request.get(`/api/assignments/${assignmentId}`)).status()).toBe(404);
    });

    test("explains when there are no active questions", async ({page}) => {
        await page.route("**/api/questions", (route) => route.fulfill({json: []}));
        await page.goto("/assignments");
        await expect(page.getByText("No active questions are available.", {exact: false})).toBeVisible();
        await expect(page.getByRole("checkbox")).toHaveCount(0);
        await expect(page.getByRole("button", {name: "Create assignment", exact: true})).toBeDisabled();
        await expect(page.getByRole("link", {name: "Activate or create a question in the question bank"})).toHaveAttribute("href", "/questions");
    });

    test("reports load failures without showing an incomplete form", async ({page}) => {
        await page.route("**/api/assignments", (route) => route.fulfill({
            status: 503,
            json: {error: "Assignments unavailable"}
        }));
        await page.goto("/assignments");
        await expect(page.getByRole("alert")).toContainText("Assignments unavailable");
        await expect(page.getByRole("form", {name: "Create assignment", exact: true})).toHaveCount(0);
        await expect(page.getByText("Loading assignments…", {exact: true})).toHaveCount(0);
    });
});
