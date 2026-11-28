import {randomUUID} from "node:crypto";
import {expect, test} from "@playwright/test";
import type {QuizAttempt} from "../frontend/src/types";

test.describe("quiz snapshot grading", () => {
    let assignmentId: string;
    let candidateid: string;
    let questionIds: string[];
    let attemptIds: string[];

    test.beforeEach(async ({request}) => {
        const suffix = randomUUID();
        assignmentId = `QUIZ-${suffix}`;
        candidateid = `CAND-${suffix}`;
        questionIds = [];
        attemptIds = [];
        for (let index = 0; index < 5; index++) {
            const id = `QUIZ-${suffix}-${index}`;
            const response = await request.post("/api/questions", {
                data: {
                    question_id: id, category: "General", question: `Original question ${index + 1}`,
                    choice: {a: "First choice", b: "Second choice", c: "Third choice", d: "Fourth choice"}, answer: "a"
                }
            });
            expect(response.status()).toBe(201);
            questionIds.push(id);
        }
        expect((await request.post("/api/assignments", {
            data: {
                assignmentId, assignmentName: "Snapshot quiz", level: "Beginner", questionIds
            }
        })).status()).toBe(201);
    });

    test.afterEach(async ({request}) => {
        for (const id of attemptIds) expect((await request.delete(`/api/attempts/${id}`)).status()).toBe(204);
        await request.delete(`/api/assignments/${assignmentId}`);
        for (const id of questionIds) expect([204, 404]).toContain((await request.delete(`/api/questions/${id}`)).status());
    });

    test("passes at exactly 80 percent and fails below it, keeping attempts separate", async ({request}) => {
        for (const correct of [4, 3]) {
            const started = await request.post("/api/attempts", {data: {assignmentId, candidateid}});
            expect(started.status()).toBe(201);
            const attempt: QuizAttempt = await started.json();
            attemptIds.push(attempt.attemptId);
            expect(attempt.questions.every((question) => !("answer" in question))).toBeTruthy();
            const submission = await request.post("/api/results", {
                data: {
                    attemptId: attempt.attemptId,
                    answers: questionIds.map((id, index) => ({
                        question_id: id,
                        answer_selected: index < correct ? "a" : "b"
                    }))
                }
            });
            expect(submission.status()).toBe(201);
            expect(await submission.json()).toMatchObject({
                candidateid, assignmentId, correctAnswers: correct, totalQuestions: 5,
                scorePercent: correct * 20, passPercent: 80, passed: correct === 4
            });
            const results = await request.get(`/api/results?attemptId=${attempt.attemptId}`);
            const saved: {
                attemptId: string;
                question: string;
                choice: object;
                correct_answer: string;
                passed: boolean
            }[] = await results.json();
            expect(saved).toHaveLength(5);
            expect(saved[0]).toMatchObject({
                attemptId: attempt.attemptId, question: "Original question 1",
                choice: {a: "First choice", b: "Second choice", c: "Third choice", d: "Fourth choice"},
                correct_answer: "a", passed: correct === 4
            });
        }
        expect(attemptIds[0]).not.toBe(attemptIds[1]);
    });

    test("grades the presented snapshot and preserves it after source records are edited or deleted", async ({request}) => {
        const started = await request.post("/api/attempts", {data: {assignmentId, candidateid}});
        const attempt: QuizAttempt = await started.json();
        attemptIds.push(attempt.attemptId);
        expect((await request.patch(`/api/questions/${questionIds[0]}`, {
            data: {
                question: "Edited question", answer: "b",
                choice: {a: "Edited A", b: "Edited B", c: "Edited C", d: "Edited D"}
            }
        })).status()).toBe(200);
        const answerBody = {
            attemptId: attempt.attemptId,
            answers: questionIds.map((id) => ({question_id: id, answer_selected: "a"}))
        };
        const submitted = await request.post("/api/results", {data: answerBody});
        expect(submitted.status()).toBe(201);
        expect(await submitted.json()).toMatchObject({scorePercent: 100, passed: true});
        await request.delete(`/api/assignments/${assignmentId}`);
        await request.delete(`/api/questions/${questionIds[0]}`);
        const review = await request.get(`/api/attempts/${attempt.attemptId}`);
        expect(review.status()).toBe(200);
        const saved: QuizAttempt = await review.json();
        expect(saved.questions[0]).toMatchObject({
            question: "Original question 1", choice: {a: "First choice", b: "Second choice"},
            answer: "a", answer_selected: "a", result: true
        });
        const repeated = await request.post("/api/results", {
            data: {
                ...answerBody, answers: questionIds.map((id) => ({question_id: id, answer_selected: "b"}))
            }
        });
        expect(repeated.status()).toBe(200);
        expect(await repeated.json()).toEqual(saved);
        const rows: { _id: string }[] = await (await request.get(`/api/results?attemptId=${attempt.attemptId}`)).json();
        expect((await request.delete(`/api/results/${rows[0]._id}`)).status()).toBe(204);
        expect((await request.post("/api/results", {data: answerBody})).status()).toBe(200);
        expect(await (await request.get(`/api/results?attemptId=${attempt.attemptId}`)).json()).toHaveLength(5);
        expect((await request.patch(`/api/attempts/${attempt.attemptId}`, {data: {passed: false}})).status()).toBe(404);
    });

    test("rejects missing, duplicate, foreign and client-graded answers", async ({request}) => {
        const started = await request.post("/api/attempts", {data: {assignmentId, candidateid}});
        const attempt: QuizAttempt = await started.json();
        attemptIds.push(attempt.attemptId);
        const answers = questionIds.map((id) => ({question_id: id, answer_selected: "a"}));
        for (const payload of [
            {attemptId: attempt.attemptId, answers: answers.slice(1)},
            {attemptId: attempt.attemptId, answers: [...answers.slice(1), answers[1]]},
            {
                attemptId: attempt.attemptId,
                answers: [...answers.slice(1), {question_id: "foreign", answer_selected: "a"}]
            },
            {attemptId: attempt.attemptId, answers, passed: true}
        ]) expect((await request.post("/api/results", {data: payload})).status()).toBe(400);
        const review: QuizAttempt = await (await request.get(`/api/attempts/${attempt.attemptId}`)).json();
        expect(review.submittedAt).toBeUndefined();
        expect(review.questions.every((question) => question.answer === undefined)).toBeTruthy();
        expect(await (await request.get(`/api/results?attemptId=${attempt.attemptId}`)).json()).toEqual([]);
    });

    test("concurrent submissions finalize once and do not duplicate stored answers", async ({request}) => {
        const started = await request.post("/api/attempts", {data: {assignmentId, candidateid}});
        const attempt: QuizAttempt = await started.json();
        attemptIds.push(attempt.attemptId);
        const data = {
            attemptId: attempt.attemptId,
            answers: questionIds.map((id) => ({question_id: id, answer_selected: "a"}))
        };
        const responses = await Promise.all([
            request.post("/api/results", {data}), request.post("/api/results", {data})
        ]);
        expect(responses.map((response) => response.status()).sort()).toEqual([200, 201]);
        for (const response of responses) expect(await response.json()).toMatchObject({
            scorePercent: 100,
            passed: true
        });
        expect(await (await request.get(`/api/results?attemptId=${attempt.attemptId}`)).json()).toHaveLength(5);
    });
});
