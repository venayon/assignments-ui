import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";
import type {Allocation, QuizAttempt} from "../frontend/src/types";

test.describe("allocation and admin candidate review", () => {
    test.setTimeout(60_000);
    let assignmentId: string;
    let email: string;
    let questionIds: string[];
    let allocations: Promise<Allocation>[];
    let attempts: Promise<QuizAttempt>[];

    test.beforeEach(async ({page, request}) => {
        const suffix = randomUUID();
        assignmentId = `GUI-ALLOC-${suffix}`;
        email = `candidate-${suffix}@example.test`;
        questionIds = [];
        allocations = [];
        attempts = [];
        page.on("response", (response) => {
            if (response.request().method() === "POST" && new URL(response.url()).pathname === "/api/allocations" && response.status() === 201) allocations.push(response.json());
        });
        for (let index = 0; index < 2; index++) {
            const question_id = `GUI-ALLOC-Q-${suffix}-${index}`;
            expect((await request.post("/api/questions", {
                data: {
                    question_id, category: "General", question: `Review question ${index + 1}`,
                    choice: {a: "First", b: "Second", c: "Third", d: "Fourth"}, answer: "a"
                }
            })).status()).toBe(201);
            questionIds.push(question_id);
        }
        expect((await request.post("/api/assignments", {
            data: {
                assignmentId, assignmentName: "Allocated quiz", level: "Beginner", questionIds
            }
        })).status()).toBe(201);
    });

    test.afterEach(async ({request}) => {
        for (const pending of attempts) expect((await request.delete(`/api/attempts/${(await pending).attemptId}`)).status()).toBe(204);
        for (const pending of allocations) expect((await request.delete(`/api/allocations/${(await pending).allocationId}`)).status()).toBe(204);
        await request.delete(`/api/assignments/${assignmentId}`);
        for (const id of questionIds) expect((await request.delete(`/api/questions/${id}`)).status()).toBe(204);
    });

    test("allocates with exclusive Yes/No, manually shares a link, restores saved answers and reviews a closed quiz", async ({
                                                                                                                                 page,
                                                                                                                                 context,
                                                                                                                                 request
                                                                                                                             }, testInfo) => {
        await page.goto("/allocations");
        await page.getByRole("combobox", {name: "Assignment", exact: true}).selectOption(assignmentId);
        await page.getByLabel("Email", {exact: true}).fill(email.toUpperCase());
        await page.getByLabel("Expires (dd-mm-yyyy)", {exact: true}).fill("2099-12-31");
        await expect(page.getByText("Selected expiry: 31-12-2099", {exact: true})).toBeVisible();
        await page.getByRole("checkbox", {name: "Yes", exact: true}).check();
        await page.getByRole("checkbox", {name: "No", exact: true}).check();
        await expect(page.getByRole("checkbox", {name: "Yes", exact: true})).not.toBeChecked();
        await page.getByRole("button", {name: "Save allocation", exact: true}).click();
        await expect(page.getByRole("status")).toContainText("No email was sent");
        const link = page.getByRole("textbox", {name: `Candidate link for ${email}`, exact: true});
        await expect(link).toHaveAttribute("readonly", "");
        const candidate = await context.newPage();
        candidate.on("response", (response) => {
            if (response.request().method() === "POST" && new URL(response.url()).pathname === "/api/attempts" && response.status() === 201) attempts.push(response.json());
        });
        await candidate.goto(await link.inputValue());
        await expect(candidate.getByRole("navigation")).toHaveCount(0);
        await expect(candidate.getByText(email, {exact: true})).toBeVisible();
        await candidate.getByRole("button", {name: "Start quiz", exact: true}).click();
        await candidate.getByRole("radio", {name: "A. First", exact: true}).check();
        await expect(candidate.getByRole("status")).toHaveText("Answer saved.");
        const resultId = new URL(candidate.url()).searchParams.get("attempt");
        await candidate.reload();
        await expect(candidate.getByRole("radio", {name: "A. First", exact: true})).toBeChecked();
        await candidate.getByRole("button", {name: "Save and close", exact: true}).click();
        await expect(candidate.getByRole("heading", {name: "Progress saved", exact: true})).toBeVisible();
        await candidate.close();
        const rows: QuizAttempt[] = await (await request.get(`/api/results?attemptId=${resultId}`)).json();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({email, candidateid: email, status: "closed", attempt: 1});
        await page.goto("/candidate-results");
        await page.getByLabel("Filter by assignment name", {exact: true}).selectOption(assignmentId);
        await expect(page.locator("tbody tr")).toHaveCount(1);
        await page.getByRole("link", {name: email, exact: true}).click();
        await expect(page.getByRole("heading", {name: "Incomplete", exact: true})).toBeVisible();
        await expect(page.getByRole("region", {
            name: "Review question 1",
            exact: true
        })).toContainText("First — Your answer — Correct answer");
        await expect(page.getByRole("region", {name: "Review question 2", exact: true})).toContainText("Not answered");
        for (const viewport of [{name: "desktop", width: 1280, height: 900}, {
            name: "mobile",
            width: 390,
            height: 844
        }]) {
            await page.setViewportSize({width: viewport.width, height: viewport.height});
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
            const name = `admin-closed-review-${viewport.name}`;
            const path = testInfo.outputPath(`${name}.png`);
            await page.screenshot({path, fullPage: true});
            await testInfo.attach(name, {path, contentType: "image/png"});
        }
    });

    test("filters repeated candidate attempts and opens a submitted composite-key row", async ({page, request}) => {
        for (const correct of [true, false]) {
            const response = await request.post("/api/attempts", {data: {assignmentId, candidateid: email}});
            const saved: QuizAttempt = await response.json();
            attempts.push(Promise.resolve(saved));
            expect((await request.post("/api/results", {
                data: {
                    attemptId: saved.attemptId,
                    answers: questionIds.map((question_id) => ({question_id, answer_selected: correct ? "a" : "b"}))
                }
            })).status()).toBe(201);
        }
        await page.goto("/candidate-results");
        await page.getByLabel("Filter by assignment name", {exact: true}).selectOption(assignmentId);
        await expect(page.locator("tbody tr")).toHaveCount(2);
        const first = page.locator("tbody tr").filter({has: page.getByRole("cell", {name: "1", exact: true})});
        await expect(first.getByRole("cell", {name: "2", exact: true})).toBeVisible();
        const href = await first.getByRole("link", {name: email, exact: true}).getAttribute("href");
        expect(href).toContain("candidateid=");
        expect(href).toContain("submittedAt=");
        await first.click();
        await expect(page.getByRole("heading", {name: "Passed", exact: true})).toBeVisible();
        await expect(page.getByText("Score: 100%", {exact: true})).toBeVisible();
        await expect(page.getByRole("radio")).toHaveCount(0);
        await expect(page.getByRole("button", {name: "Submit quiz", exact: true})).toHaveCount(0);
        await page.reload();
        await expect(page.getByText("Score: 100%", {exact: true})).toBeVisible();
    });

    test("displays the full normalized attempt count on every results page with the live API", async ({
                                                                                                          page,
                                                                                                          request
                                                                                                      }) => {
        for (let index = 0; index < 11; index++) {
            const response = await request.post("/api/attempts", {
                data: {
                    assignmentId, candidateid: index % 2 === 0 ? email : ` ${email.toUpperCase()} `
                }
            });
            expect(response.status()).toBe(201);
            const saved: QuizAttempt = await response.json();
            attempts.push(Promise.resolve(saved));
            expect(saved.attempt).toBe(index + 1);
        }
        await page.goto("/candidate-results");
        await page.getByLabel("Filter by assignment name").selectOption(assignmentId);
        const pagination = page.getByRole("navigation", {name: "Candidate results pagination"});
        await expect(pagination).toContainText("Page 1 of 2");
        await expect(page.locator("tbody tr")).toHaveCount(10);
        for (const row of await page.locator("tbody tr").all()) {
            await expect(row.getByRole("cell").nth(6)).toHaveText("11");
        }
        await pagination.getByRole("button", {name: "Next", exact: true}).click();
        await expect(pagination).toContainText("Page 2 of 2");
        await expect(page.locator("tbody tr")).toHaveCount(1);
        await expect(page.locator("tbody tr").getByRole("cell").nth(6)).toHaveText("11");
        const href = await page.locator("tbody tr").getByRole("link").getAttribute("href");
        const attemptId = href!.split("?")[0].split("/").pop();
        const response = await request.get(`/api/results?attemptId=${attemptId}`);
        const rows: QuizAttempt[] = await response.json();
        expect(rows[0].attemptCount).toBe(11);
        await page.locator("tbody tr").getByRole("link").click();
        await expect(page.getByRole("region", {name: "Quiz result"})).toContainText(`Attempt: ${rows[0].attempt}`);
    });

    test("closing a tab preserves its acknowledged answer without a final submission", async ({page, request}) => {
        page.on("response", (response) => {
            if (response.request().method() === "POST" && new URL(response.url()).pathname === "/api/attempts" && response.status() === 201) attempts.push(response.json());
        });
        await page.goto(`/assignments/${assignmentId}/run`);
        await page.getByLabel("Candidate ID", {exact: true}).fill(email);
        await page.getByRole("button", {name: "Start quiz", exact: true}).click();
        await page.getByRole("radio", {name: "B. Second", exact: true}).check();
        await expect(page.getByRole("status")).toHaveText("Answer saved.");
        const id = new URL(page.url()).searchParams.get("attempt");
        await page.close();
        const rows: QuizAttempt[] = await (await request.get(`/api/results?attemptId=${id}`)).json();
        expect(rows).toHaveLength(1);
        expect(rows[0].questions).toHaveLength(2);
        expect(rows[0].questions[0].answer_selected).toBe("b");
        expect(rows[0].submittedAt).toBeUndefined();
        expect(["in_progress", "closed"]).toContain(rows[0].status);
    });
});
