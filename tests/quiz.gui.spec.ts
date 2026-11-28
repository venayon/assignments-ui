import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";
import type {QuizAttempt} from "../frontend/src/types";

test.describe("candidate quiz", () => {
    test.setTimeout(60_000);
    let assignmentId: string;
    let candidateid: string;
    let questionIds: string[];
    let started: Promise<QuizAttempt>[];

    test.beforeEach(async ({page, request}) => {
        const suffix = randomUUID();
        assignmentId = `GUI-QUIZ-${suffix}`;
        candidateid = `CAND-${suffix}`;
        questionIds = [];
        started = [];
        page.on("response", (response) => {
            if (response.request().method() === "POST" && new URL(response.url()).pathname === "/api/attempts" && response.status() === 201) {
                started.push(response.json());
            }
        });
        for (let index = 0; index < 5; index++) {
            const id = `GUI-QUIZ-${suffix}-${index}`;
            expect((await request.post("/api/questions", {
                data: {
                    question_id: id, category: "General", question: `Question ${index + 1}: choose the first option.`,
                    choice: {a: "First choice", b: "Second choice", c: "Third choice", d: "Fourth choice"}, answer: "a"
                }
            })).status()).toBe(201);
            questionIds.push(id);
        }
        expect((await request.post("/api/assignments", {
            data: {
                assignmentId, assignmentName: "Candidate assessment", level: "Beginner", questionIds
            }
        })).status()).toBe(201);
        await page.goto(`/assignments/${assignmentId}/run`);
    });

    test.afterEach(async ({request}) => {
        for (const pending of started) {
            const attempt = await pending;
            expect((await request.delete(`/api/attempts/${attempt.attemptId}`)).status()).toBe(204);
        }
        await request.delete(`/api/assignments/${assignmentId}`);
        for (const id of questionIds) expect((await request.delete(`/api/questions/${id}`)).status()).toBe(204);
    });

    test("shared link shows only the quiz, passes at 80 percent and restores read-only results", async ({
                                                                                                            page,
                                                                                                            request
                                                                                                        }, testInfo) => {
        await expect(page.getByRole("navigation")).toHaveCount(0);
        await expect(page.getByRole("link", {name: "Question bank", exact: true})).toHaveCount(0);
        await page.getByRole("button", {name: "Start quiz", exact: true}).click();
        await expect(page.getByRole("alert")).toHaveText("Candidate ID is required.");
        await page.getByLabel("Candidate ID", {exact: true}).fill(` ${candidateid} `);
        await page.getByRole("button", {name: "Start quiz", exact: true}).click();
        await expect(page.getByRole("heading", {name: "Question 1 of 5", exact: true})).toBeVisible();
        const attemptId = new URL(page.url()).searchParams.get("attempt");
        expect(attemptId).toBeTruthy();
        const before: QuizAttempt = await (await request.get(`/api/attempts/${attemptId}`)).json();
        expect(before.questions.every((question) => question.answer === undefined)).toBeTruthy();
        await page.getByRole("button", {name: "Next question", exact: true}).click();
        await expect(page.getByRole("alert")).toHaveText("Select an answer before continuing.");
        await page.getByRole("radio", {name: "A. First choice", exact: true}).check();
        await page.getByRole("button", {name: "Next question", exact: true}).click();
        await page.getByRole("button", {name: "Previous", exact: true}).click();
        await expect(page.getByRole("radio", {name: "A. First choice", exact: true})).toBeChecked();
        await page.getByRole("button", {name: "Next question", exact: true}).click();
        for (let index = 1; index < 5; index++) {
            await expect(page.getByRole("heading", {name: `Question ${index + 1} of 5`, exact: true})).toBeVisible();
            await page.getByRole("radio", {
                name: index < 4 ? "A. First choice" : "B. Second choice",
                exact: true
            }).check();
            if (index < 4) await page.getByRole("button", {name: "Next question", exact: true}).click();
        }
        await page.getByRole("button", {name: "Submit quiz", exact: true}).click();
        await expect(page.getByRole("heading", {name: "Passed", exact: true})).toBeVisible();
        await expect(page.getByText("Score: 80%", {exact: true})).toBeVisible();
        await expect(page.getByRole("radio")).toHaveCount(0);
        await expect(page.getByRole("button")).toHaveCount(0);
        const wrong = page.getByRole("region", {name: "Review question 5", exact: true});
        await expect(wrong.getByText("Wrong", {exact: true})).toBeVisible();
        await expect(wrong.getByRole("listitem")).toHaveCount(4);
        await expect(wrong).toContainText("Second choice — Your answer");
        await expect(wrong).toContainText("First choice — Correct answer");
        const rows: {
            attemptId: string;
            candidateid: string;
            result: boolean;
            choice: object
        }[] = await (await request.get(`/api/results?attemptId=${attemptId}`)).json();
        expect(rows).toHaveLength(5);
        expect(rows.every((row) => row.candidateid === candidateid)).toBeTruthy();
        expect(rows.filter((row) => row.result)).toHaveLength(4);
        expect((await request.patch(`/api/questions/${questionIds[0]}`, {
            data: {
                question: "Edited after the quiz",
                answer: "b"
            }
        })).status()).toBe(200);
        await page.reload();
        await expect(page.getByText("Score: 80%", {exact: true})).toBeVisible();
        await expect(page.getByRole("region", {
            name: "Review question 1",
            exact: true
        })).toContainText("Question 1: choose the first option.");
        await expect(page.getByText("Edited after the quiz", {exact: false})).toHaveCount(0);
        for (const viewport of [{name: "desktop", width: 1280, height: 900}, {
            name: "mobile",
            width: 390,
            height: 844
        }]) {
            await page.setViewportSize({width: viewport.width, height: viewport.height});
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
            const name = `quiz-results-${viewport.name}`;
            const path = testInfo.outputPath(`${name}.png`);
            await page.screenshot({path, fullPage: true});
            await testInfo.attach(name, {path, contentType: "image/png"});
        }
    });

    test("fails below 80 percent and can retry a failed submission without changing answers", async ({
                                                                                                         page,
                                                                                                         request
                                                                                                     }) => {
        await page.getByLabel("Candidate ID", {exact: true}).fill(candidateid);
        await page.getByRole("button", {name: "Start quiz", exact: true}).click();
        for (let index = 0; index < 5; index++) {
            await expect(page.getByRole("heading", {name: `Question ${index + 1} of 5`, exact: true})).toBeVisible();
            await page.getByRole("radio", {
                name: index < 3 ? "A. First choice" : "B. Second choice",
                exact: true
            }).check();
            if (index < 4) await page.getByRole("button", {name: "Next question", exact: true}).click();
        }
        await page.route("**/api/results", (route) => route.fulfill({
            status: 503,
            json: {error: "Please try submitting again"}
        }));
        await page.getByRole("button", {name: "Submit quiz", exact: true}).click();
        await expect(page.getByRole("alert")).toHaveText("Please try submitting again");
        await expect(page.getByRole("radio", {name: "B. Second choice", exact: true})).toBeChecked();
        await page.unroute("**/api/results");
        await page.getByRole("button", {name: "Submit quiz", exact: true}).click();
        await expect(page.getByRole("heading", {name: "Failed", exact: true})).toBeVisible();
        await expect(page.getByText("Score: 60%", {exact: true})).toBeVisible();
        const attemptId = new URL(page.url()).searchParams.get("attempt");
        expect(await (await request.get(`/api/results?attemptId=${attemptId}`)).json()).toHaveLength(5);
    });

    test("invalid candidate links show an error without management navigation", async ({page}) => {
        await page.goto("/assignments/missing-assignment/run");
        await expect(page.getByRole("alert")).toHaveText("Assignment not found");
        await expect(page.getByRole("navigation")).toHaveCount(0);
        await expect(page.getByRole("button", {name: "Start quiz", exact: true})).toHaveCount(0);
    });
});
