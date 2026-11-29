import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";
import type {Allocation, QuizAttempt} from "../frontend/src/types";

test.describe("allocations and whole candidate attempts", () => {
    let assignmentId: string;
    let email: string;
    let questionIds: string[];
    let allocations: string[];
    let attempts: string[];

    test.beforeEach(async ({request}) => {
        const suffix = randomUUID();
        assignmentId = `ALLOC-${suffix}`;
        email = `candidate-${suffix}@example.test`;
        questionIds = [];
        allocations = [];
        attempts = [];
        for (let index = 0; index < 2; index++) {
            const question_id = `ALLOC-Q-${suffix}-${index}`;
            expect((await request.post("/api/questions", {
                data: {
                    question_id, category: "General", question: `Allocation question ${index + 1}`,
                    choice: {a: "First", b: "Second", c: "Third", d: "Fourth"}, answer: "a"
                }
            })).status()).toBe(201);
            questionIds.push(question_id);
        }
        expect((await request.post("/api/assignments", {
            data: {
                assignmentId, assignmentName: "Allocation assessment", level: "Intermediate", questionIds
            }
        })).status()).toBe(201);
    });

    test.afterEach(async ({request}) => {
        for (const id of attempts) expect((await request.delete(`/api/attempts/${id}`)).status()).toBe(204);
        for (const id of allocations) expect((await request.delete(`/api/allocations/${id}`)).status()).toBe(204);
        await request.delete(`/api/assignments/${assignmentId}`);
        for (const id of questionIds) expect((await request.delete(`/api/questions/${id}`)).status()).toBe(204);
    });

    test("persists allocation fields, normalizes email, and validates calendar expiry", async ({request}) => {
        const response = await request.post("/api/allocations", {
            data: {
                assignmentId, email: ` ${email.toUpperCase()} `, expires: "2099-12-31", sendmail: true
            }
        });
        expect(response.status()).toBe(201);
        const saved: Allocation = await response.json();
        allocations.push(saved.allocationId);
        expect(saved).toMatchObject({assignmentId, email, expires: "2099-12-31T00:00:00.000Z", sendmail: true});
        expect(saved.createddate).toEqual(expect.any(String));
        const quiz = await request.get(`/api/allocations/${saved.allocationId}/quiz`);
        expect(await quiz.json()).toMatchObject({assignmentId, email, allocationId: saved.allocationId});
        expect((await request.get(`/api/assignments/${assignmentId}/quiz`)).status()).toBe(403);
        expect((await request.post("/api/attempts", {data: {assignmentId, candidateid: email}})).status()).toBe(403);
        for (const changes of [{expires: "2000-01-01"}, {expires: "2099-02-31"}, {email: "invalid"}, {expires: "31-12-2099"}]) {
            expect((await request.post("/api/allocations", {
                data: {
                    assignmentId, email, expires: "2099-12-31", sendmail: false, ...changes
                }
            })).status()).toBe(400);
        }
        expect((await request.post("/api/attempts", {
            data: {
                assignmentId: "wrong-assignment", allocationId: saved.allocationId
            }
        })).status()).toBe(404);
    });

    test("concurrent starts have unique IDs and atomic attempt numbers for the same email and assignment", async ({request}) => {
        for (const address of [email, email.toUpperCase()]) {
            const response = await request.post("/api/allocations", {
                data: {
                    assignmentId, email: address, expires: "2099-12-31", sendmail: false
                }
            });
            expect(response.status()).toBe(201);
            const saved: Allocation = await response.json();
            allocations.push(saved.allocationId);
        }
        const responses = await Promise.all([0, 1, 0].map((index) => request.post("/api/attempts", {
            data: {
                assignmentId, allocationId: allocations[index], candidateid: "Cannot override the allocated email"
            }
        })));
        const records: QuizAttempt[] = await Promise.all(responses.map((response) => response.json()));
        attempts.push(...records.map((record) => record.attemptId));
        for (const response of responses) expect(response.status()).toBe(201);
        expect(new Set(attempts).size).toBe(3);
        expect(records.map((record) => record.attempt).sort()).toEqual([1, 2, 3]);
        expect(records.every((record) => record.candidateid === email && record.email === email)).toBeTruthy();
        const rows: QuizAttempt[] = await (await request.get(`/api/results?assignmentId=${assignmentId}`)).json();
        expect(rows).toHaveLength(3);
        expect(rows.every((row) => row.attemptCount === 3 && row.questions.length === 2)).toBeTruthy();
    });

    test("attempt counts include the whole normalized candidate group when filtering, closing or deleting attempts", async ({request}) => {
        const records: QuizAttempt[] = [];
        for (const candidateid of [email, ` ${email.toUpperCase()} `, email]) {
            const response = await request.post("/api/attempts", {data: {assignmentId, candidateid}});
            expect(response.status()).toBe(201);
            const saved: QuizAttempt = await response.json();
            attempts.push(saved.attemptId);
            records.push(saved);
        }
        expect(records.map((record) => record.attempt)).toEqual([1, 2, 3]);
        expect((await request.post(`/api/attempts/${records[1].attemptId}/close`)).status()).toBe(200);
        expect((await request.post("/api/results", {
            data: {
                attemptId: records[0].attemptId,
                answers: questionIds.map((question_id) => ({question_id, answer_selected: "a"}))
            }
        })).status()).toBe(201);

        // A different candidate on the same assignment must have an independent counter.
        const otherResponse = await request.post("/api/attempts", {
            data: {
                assignmentId,
                candidateid: `other-${email}`
            }
        });
        expect(otherResponse.status()).toBe(201);
        const other: QuizAttempt = await otherResponse.json();
        attempts.push(other.attemptId);
        expect(other.attempt).toBe(1);

        for (const query of [
            new URLSearchParams({attemptId: records[0].attemptId}),
            new URLSearchParams({candidateid: email.toUpperCase(), assignmentId}),
            new URLSearchParams({email: ` ${email.toUpperCase()} `, assignmentId})
        ]) {
            const response = await request.get(`/api/results?${query}`);
            expect(response.status()).toBe(200);
            const rows: QuizAttempt[] = await response.json();
            expect(rows.length).toBeGreaterThan(0);
            expect(rows.every((row) => row.attemptCount === 3)).toBeTruthy();
        }
        const allRows: QuizAttempt[] = await (await request.get(`/api/results?assignmentId=${assignmentId}`)).json();
        expect(allRows.filter((row) => row.email === email).map((row) => row.status).sort())
            .toEqual(["closed", "in_progress", "submitted"]);
        expect(allRows.find((row) => row.attemptId === other.attemptId)?.attemptCount).toBe(1);

        expect((await request.delete(`/api/attempts/${records[1].attemptId}`)).status()).toBe(204);
        attempts.splice(attempts.indexOf(records[1].attemptId), 1);
        const remaining: QuizAttempt[] = await (await request.get(`/api/results?email=${encodeURIComponent(email)}&assignmentId=${assignmentId}`)).json();
        expect(remaining).toHaveLength(2);
        expect(remaining.every((row) => row.attemptCount === 2)).toBeTruthy();
        expect(remaining.map((row) => row.attempt).sort()).toEqual([1, 3]);
        const nextResponse = await request.post("/api/attempts", {data: {assignmentId, candidateid: email}});
        const next: QuizAttempt = await nextResponse.json();
        attempts.push(next.attemptId);
        expect(nextResponse.status()).toBe(201);
        expect(next.attempt).toBe(4);
        const latest: QuizAttempt[] = await (await request.get(`/api/results?attemptId=${next.attemptId}`)).json();
        expect(latest[0]).toMatchObject({attempt: 4, attemptCount: 3});
    });

    test("the same email has separate attempt numbers and counts for different assignments", async ({request}) => {
        const otherAssignmentId = `${assignmentId}-other`;
        expect((await request.post("/api/assignments", {
            data: {
                assignmentId: otherAssignmentId, assignmentName: "Separate counter", level: "Beginner", questionIds
            }
        })).status()).toBe(201);
        try {
            for (const id of [assignmentId, otherAssignmentId]) {
                const response = await request.post("/api/attempts", {data: {assignmentId: id, candidateid: email}});
                expect(response.status()).toBe(201);
                const saved: QuizAttempt = await response.json();
                attempts.push(saved.attemptId);
                expect(saved.attempt).toBe(1);
                const rows: QuizAttempt[] = await (await request.get(`/api/results?attemptId=${saved.attemptId}`)).json();
                expect(rows).toHaveLength(1);
                expect(rows[0]).toMatchObject({assignmentId: id, attempt: 1, attemptCount: 1});
            }
        } finally {
            expect((await request.delete(`/api/assignments/${otherAssignmentId}`)).status()).toBe(204);
        }
    });

    test("autosave, close and submission update one whole row and composite review resolves the exact result", async ({request}) => {
        const response = await request.post("/api/attempts", {data: {assignmentId, candidateid: email}});
        const started: QuizAttempt = await response.json();
        attempts.push(started.attemptId);
        expect((await request.patch(`/api/attempts/${started.attemptId}/answer`, {
            data: {
                question_id: questionIds[0], answer_selected: "a"
            }
        })).status()).toBe(200);
        expect((await request.post(`/api/attempts/${started.attemptId}/close`)).status()).toBe(200);
        const rows: QuizAttempt[] = await (await request.get(`/api/results?attemptId=${started.attemptId}`)).json();
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({status: "closed", attempt: 1});
        expect(rows[0].questions).toHaveLength(2);
        expect(rows[0].questions[0]).toMatchObject({
            answer: "a",
            answer_selected: "a",
            choice: {a: "First", b: "Second", c: "Third", d: "Fourth"}
        });
        const candidate: QuizAttempt = await (await request.get(`/api/attempts/${started.attemptId}`)).json();
        expect(candidate.questions[0].answer).toBeUndefined();
        expect(candidate.questions[0].answer_selected).toBe("a");
        const data = {
            attemptId: started.attemptId,
            answers: questionIds.map((question_id) => ({question_id, answer_selected: "a"}))
        };
        const completedResponse = await request.post("/api/results", {data});
        expect(completedResponse.status()).toBe(201);
        const completed: QuizAttempt = await completedResponse.json();
        const query = new URLSearchParams({candidateid: email, submittedAt: completed.submittedAt!});
        expect((await request.get(`/api/results/${started.attemptId}?${query}`)).status()).toBe(200);
        query.set("candidateid", "wrong@example.test");
        expect((await request.get(`/api/results/${started.attemptId}?${query}`)).status()).toBe(404);
        expect((await request.patch(`/api/attempts/${started.attemptId}/answer`, {
            data: {
                question_id: questionIds[0], answer_selected: "b"
            }
        })).status()).toBe(409);
        expect((await request.post("/api/results", {data})).status()).toBe(200);
        const finalRows: QuizAttempt[] = await (await request.get(`/api/results?attemptId=${started.attemptId}`)).json();
        expect(finalRows).toHaveLength(1);
        expect(finalRows[0]).toMatchObject({status: "submitted", scorePercent: 100, passed: true});
    });
});
