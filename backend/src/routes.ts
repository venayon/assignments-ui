import {randomUUID} from "node:crypto";
import {Router} from "express";
import {isValidObjectId} from "mongoose";
import {
    AllocationModel,
    AssignmentModel,
    CandidateResultModel,
    QuestionModel,
    candidateKey,
    nextAttempt
} from "./models.js";
import type {Answer, QuizAttempt, QuizQuestion} from "./models.js";
import {
    allocationCreateSchema, assignmentCreateSchema, assignmentUpdateSchema, attemptCreateSchema,
    londonDate, questionCreateSchema, questionQuerySchema, questionUpdateSchema,
    resultQuerySchema, resultSubmissionSchema, saveAnswerSchema
} from "./validation.js";

export const apiRouter = Router();
const passPercent = 80;

function publicAttempt(attempt: QuizAttempt) {
    return {
        ...attempt, totalQuestions: attempt.questions.length,
        questions: attempt.questions.map(({answer, result, ...question}) =>
            attempt.status === "submitted" ? {...question, answer, result} : question)
    };
}

function gradeQuestions(questions: QuizQuestion[], answers: { question_id: string; answer_selected: Answer }[]) {
    const selected = new Map(answers.map((answer) => [answer.question_id, answer.answer_selected]));
    return questions.map((question) => ({
        ...question, answer_selected: selected.get(question.question_id),
        result: question.answer !== undefined && selected.get(question.question_id) === question.answer
    }));
}

async function expiredAllocation(allocationId?: string): Promise<boolean> {
    if (!allocationId) return false;
    const allocation = await AllocationModel.findOne({allocationId}).lean();
    return !allocation || allocation.expires.toISOString().slice(0, 10) < londonDate();
}

async function createAttempt(input: { assignmentId: string; candidateid?: string; allocationId?: string }):
    Promise<QuizAttempt | { error: string; status: number }> {
    let candidateid = input.candidateid?.trim() || "";
    let email = candidateid.includes("@") ? candidateid.toLowerCase() : "";
    if (input.allocationId) {
        const allocation = await AllocationModel.findOne({allocationId: input.allocationId}).lean();
        if (!allocation || allocation.assignmentId !== input.assignmentId) return {
            error: "Allocation not found",
            status: 404
        };
        if (allocation.expires.toISOString().slice(0, 10) < londonDate()) return {
            error: "This allocation has expired",
            status: 403
        };
        candidateid = allocation.email;
        email = allocation.email;
    } else if (await AllocationModel.exists({assignmentId: input.assignmentId})) {
        return {error: "Use the candidate-specific allocation link for this assignment", status: 403};
    }
    const assignment = await AssignmentModel.findOne({assignmentId: input.assignmentId}).lean();
    if (!assignment) return {error: "Assignment not found", status: 404};
    const questions = await QuestionModel.find({question_id: {$in: assignment.questionIds}}).lean();
    if (questions.length !== assignment.questionIds.length || questions.length === 0) {
        return {error: "An assignment question no longer exists", status: 409};
    }
    const byId = new Map(questions.map((question) => [question.question_id, question]));
    const snapshot = assignment.questionIds.map((id) => {
        const question = byId.get(id)!;
        return {
            question_id: id,
            category: question.category,
            question: question.question,
            choice: question.choice,
            answer: question.answer
        };
    });
    const now = new Date();
    const record = await CandidateResultModel.create({
        attemptId: randomUUID(), allocationId: input.allocationId,
        candidateid, email, assignmentId: assignment.assignmentId, assignmentName: assignment.assignmentName,
        level: assignment.level, attempt: await nextAttempt(candidateid, email, assignment.assignmentId),
        status: "in_progress", passPercent, startedAt: now, lastSavedAt: now, questions: snapshot
    });
    return record.toObject();
}

apiRouter.get("/allocations", async (_request, response) => {
    const allocations = await AllocationModel.find().sort({createddate: -1}).lean();
    const assignments = await AssignmentModel.find().lean();
    const names = new Map(assignments.map((assignment) => [assignment.assignmentId, assignment.assignmentName]));
    response.json(allocations.map((allocation) => ({
        ...allocation,
        assignmentName: names.get(allocation.assignmentId) || allocation.assignmentId
    })));
});
apiRouter.post("/allocations", async (request, response) => {
    const input = allocationCreateSchema.parse(request.body);
    const assignment = await AssignmentModel.findOne({assignmentId: input.assignmentId});
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    const allocation = await AllocationModel.create({
        ...input,
        allocationId: randomUUID(),
        expires: new Date(`${input.expires}T00:00:00.000Z`),
        createddate: new Date()
    });
    response.status(201).json({...allocation.toObject(), assignmentName: assignment.assignmentName});
});
apiRouter.get("/allocations/:allocationId/quiz", async (request, response) => {
    const allocation = await AllocationModel.findOne({allocationId: request.params.allocationId}).lean();
    if (!allocation) {
        response.status(404).json({error: "Allocation not found"});
        return;
    }
    if (allocation.expires.toISOString().slice(0, 10) < londonDate()) {
        response.status(403).json({error: "This allocation has expired"});
        return;
    }
    const assignment = await AssignmentModel.findOne({assignmentId: allocation.assignmentId}).lean();
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    response.json({
        allocationId: allocation.allocationId, email: allocation.email, expires: allocation.expires,
        assignmentId: assignment.assignmentId, assignmentName: assignment.assignmentName,
        level: assignment.level, totalQuestions: assignment.questionIds.length, passPercent
    });
});
apiRouter.delete("/allocations/:allocationId", async (request, response) => {
    const deleted = await AllocationModel.findOneAndDelete({allocationId: request.params.allocationId});
    response.status(deleted ? 204 : 404);
    if (deleted) response.end(); else response.json({error: "Allocation not found"});
});
apiRouter.get("/assignments/:assignmentId/quiz", async (request, response) => {
    const assignment = await AssignmentModel.findOne({assignmentId: request.params.assignmentId});
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    if (await AllocationModel.exists({assignmentId: assignment.assignmentId})) {
        response.status(403).json({error: "Use the candidate-specific allocation link for this assignment"});
        return;
    }
    response.json({
        assignmentId: assignment.assignmentId, assignmentName: assignment.assignmentName,
        level: assignment.level, totalQuestions: assignment.questionIds.length, passPercent
    });
});
apiRouter.post("/attempts", async (request, response) => {
    const attempt = await createAttempt(attemptCreateSchema.parse(request.body));
    if ("error" in attempt) {
        response.status(attempt.status).json({error: attempt.error});
        return;
    }
    response.status(201).json(publicAttempt(attempt));
});
apiRouter.get("/attempts/:attemptId", async (request, response) => {
    const attempt = await CandidateResultModel.findOne({attemptId: request.params.attemptId}).lean();
    if (!attempt) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    if (attempt.status !== "submitted" && await expiredAllocation(attempt.allocationId)) {
        response.status(403).json({error: "This allocation has expired"});
        return;
    }
    response.json(publicAttempt(attempt));
});
apiRouter.patch("/attempts/:attemptId/answer", async (request, response) => {
    const input = saveAnswerSchema.parse(request.body);
    const attempt = await CandidateResultModel.findOne({attemptId: request.params.attemptId}).lean();
    if (!attempt) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    if (attempt.status === "submitted") {
        response.status(409).json({error: "Submitted results are read-only"});
        return;
    }
    if (await expiredAllocation(attempt.allocationId)) {
        response.status(403).json({error: "This allocation has expired"});
        return;
    }
    if (!attempt.questions.some((question) => question.question_id === input.question_id)) {
        response.status(400).json({error: "Question is not part of this attempt"});
        return;
    }
    const saved = await CandidateResultModel.findOneAndUpdate(
        {attemptId: attempt.attemptId, status: {$ne: "submitted"}},
        {
            $set: {
                "questions.$[question].answer_selected": input.answer_selected,
                status: "in_progress",
                lastSavedAt: new Date()
            }, $unset: {closedAt: 1}
        },
        {arrayFilters: [{"question.question_id": input.question_id}], new: true}
    ).lean();
    if (!saved) {
        response.status(409).json({error: "Submitted results are read-only"});
        return;
    }
    response.json(publicAttempt(saved));
});
apiRouter.post("/attempts/:attemptId/close", async (request, response) => {
    const now = new Date();
    const closed = await CandidateResultModel.findOneAndUpdate(
        {attemptId: request.params.attemptId, status: "in_progress"},
        {$set: {status: "closed", closedAt: now, lastSavedAt: now}}, {new: true}
    ).lean();
    const saved = closed || await CandidateResultModel.findOne({attemptId: request.params.attemptId}).lean();
    if (!saved) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    response.json(publicAttempt(saved));
});
apiRouter.delete("/attempts/:attemptId", async (request, response) => {
    const attempt = await CandidateResultModel.findOneAndDelete({attemptId: request.params.attemptId});
    if (!attempt) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    response.status(204).end();
});

apiRouter.get("/questions", async (request, response) => {
    const query = questionQuerySchema.parse(request.query);
    const filter: { category?: string; active?: boolean } = {
        ...(query.category !== undefined ? {category: query.category} : {}),
        ...(query.active !== undefined ? {active: query.active === "true"} : {}),
    };

    const questions = await QuestionModel.find(filter).sort({question_id: 1});
    response.json(questions);
});

apiRouter.post("/questions", async (request, response) => {
    const questionData = questionCreateSchema.parse(request.body);
    const question = await QuestionModel.create({
        ...questionData,
        question_id: questionData.question_id ?? `Q-${randomUUID()}`,
    });
    response.status(201).json(question);
});

apiRouter.get("/questions/:questionId", async (request, response) => {
    const question = await QuestionModel.findOne({
        question_id: request.params.questionId,
    });
    if (!question) {
        response.status(404).json({error: "Question not found"});
        return;
    }
    response.json(question);
});

apiRouter.patch("/questions/:questionId", async (request, response) => {
    const updates = questionUpdateSchema.parse(request.body);
    const question = await QuestionModel.findOneAndUpdate(
        {question_id: request.params.questionId},
        {$set: updates},
        {new: true, runValidators: true},
    );
    if (!question) {
        response.status(404).json({error: "Question not found"});
        return;
    }
    response.json(question);
});

apiRouter.delete("/questions/:questionId", async (request, response) => {
    const isAssigned = await AssignmentModel.exists({
        questionIds: request.params.questionId,
    });
    if (isAssigned) {
        response.status(409).json({
            error: "Question is used by an assignment and cannot be deleted",
        });
        return;
    }

    const question = await QuestionModel.findOneAndDelete({
        question_id: request.params.questionId,
    });
    if (!question) {
        response.status(404).json({error: "Question not found"});
        return;
    }
    response.status(204).end();
});

apiRouter.get("/assignments", async (_request, response) => {
    const assignments = await AssignmentModel.find().sort({assignmentId: 1});
    response.json(assignments);
});

apiRouter.post("/assignments", async (request, response) => {
    const assignmentData = assignmentCreateSchema.parse(request.body);
    const questions = await QuestionModel.find({
        question_id: {$in: assignmentData.questionIds},
        active: true,
    }).select({question_id: 1});
    if (questions.length !== assignmentData.questionIds.length) {
        response.status(400).json({
            error: "Every assignment question must exist and be active",
        });
        return;
    }

    const assignment = await AssignmentModel.create(assignmentData);
    response.status(201).json(assignment);
});

apiRouter.get("/assignments/:assignmentId", async (request, response) => {
    const assignment = await AssignmentModel.findOne({
        assignmentId: request.params.assignmentId,
    });
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    response.json(assignment);
});

apiRouter.patch("/assignments/:assignmentId", async (request, response) => {
    const updates = assignmentUpdateSchema.parse(request.body);
    if (updates.questionIds) {
        const questions = await QuestionModel.find({
            question_id: {$in: updates.questionIds},
            active: true,
        }).select({question_id: 1});
        if (questions.length !== updates.questionIds.length) {
            response.status(400).json({
                error: "Every assignment question must exist and be active",
            });
            return;
        }
    }

    const assignment = await AssignmentModel.findOneAndUpdate(
        {assignmentId: request.params.assignmentId},
        {$set: updates},
        {new: true, runValidators: true},
    );
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    response.json(assignment);
});

apiRouter.delete("/assignments/:assignmentId", async (request, response) => {
    const assignment = await AssignmentModel.findOneAndDelete({
        assignmentId: request.params.assignmentId,
    });
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    response.status(204).end();
});


apiRouter.get("/results", async (request, response) => {
    const filter = resultQuerySchema.parse(request.query);
    const results = await CandidateResultModel.find(filter).sort({startedAt: -1, attemptId: 1}).lean();
    // Count the entire candidate/assignment group even when the list is filtered to one attempt.
    const countRows = await CandidateResultModel.find({
        assignmentId: {$in: [...new Set(results.map((result) => result.assignmentId))]}
    }).select("candidateid email assignmentId").lean();
    const counts = new Map<string, number>();
    for (const result of countRows) {
        const key = candidateKey(result.candidateid, result.email, result.assignmentId);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    response.json(results.map((result) => ({
        ...result, totalQuestions: result.questions.length,
        attemptCount: counts.get(candidateKey(result.candidateid, result.email, result.assignmentId))
    })));
});
apiRouter.get("/results/:attemptId", async (request, response) => {
    const result = await CandidateResultModel.findOne({attemptId: request.params.attemptId}).lean();
    if (!result || (typeof request.query.candidateid === "string" && result.candidateid !== request.query.candidateid) ||
        (typeof request.query.submittedAt === "string" && result.submittedAt?.toISOString() !== request.query.submittedAt)) {
        response.status(404).json({error: "Candidate result not found"});
        return;
    }
    response.json({...result, totalQuestions: result.questions.length});
});
apiRouter.delete("/results/:resultId", async (request, response) => {
    if (!isValidObjectId(request.params.resultId)) {
        response.status(400).json({error: "Invalid result ID"});
        return;
    }
    const result = await CandidateResultModel.findByIdAndDelete(request.params.resultId);
    if (!result) {
        response.status(404).json({error: "Result not found"});
        return;
    }
    response.status(204).end();
});
apiRouter.post("/results", async (request, response) => {
    const submission = resultSubmissionSchema.parse(request.body);
    let attempt: QuizAttempt | null;
    const legacy = !("attemptId" in submission);
    if ("attemptId" in submission) {
        attempt = await CandidateResultModel.findOne({attemptId: submission.attemptId}).lean();
        if (!attempt) {
            response.status(404).json({error: "Quiz attempt not found"});
            return;
        }
    } else {
        // Validate legacy requests before creating a result row.
        const assignment = await AssignmentModel.findOne({assignmentId: submission.assignmentId}).lean();
        if (!assignment) {
            response.status(404).json({error: "Assignment not found"});
            return;
        }
        if (submission.answers.length !== assignment.questionIds.length ||
            submission.answers.some((answer) => !assignment.questionIds.includes(answer.question_id))) {
            response.status(400).json({error: "Submit exactly one answer for every question in the assignment"});
            return;
        }
        const started = await createAttempt(submission);
        if ("error" in started) {
            response.status(started.status).json({error: started.error});
            return;
        }
        attempt = started;
    }
    if (attempt.status === "submitted") {
        response.json(publicAttempt(attempt));
        return;
    }
    if (await expiredAllocation(attempt.allocationId)) {
        response.status(403).json({error: "This allocation has expired"});
        return;
    }
    const expected = new Set(attempt.questions.map((question) => question.question_id));
    if (submission.answers.length !== expected.size || submission.answers.some((answer) => !expected.has(answer.question_id))) {
        response.status(400).json({error: "Submit exactly one answer for every question in the assignment"});
        return;
    }
    const questions = gradeQuestions(attempt.questions, submission.answers);
    const correctAnswers = questions.filter((question) => question.result).length;
    const now = new Date();
    const saved = await CandidateResultModel.findOneAndUpdate(
        {attemptId: attempt.attemptId, status: {$ne: "submitted"}},
        {
            $set: {
                questions, correctAnswers, submittedAt: now, lastSavedAt: now, status: "submitted",
                scorePercent: Math.round(correctAnswers / questions.length * 10000) / 100,
                passed: correctAnswers * 100 >= attempt.passPercent * questions.length
            }
        },
        {new: true}
    ).lean();
    const final = saved || await CandidateResultModel.findOne({attemptId: attempt.attemptId}).lean();
    if (!final) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    response.status(saved ? 201 : 200).json({
        ...publicAttempt(final), ...(legacy ? {results: final.questions} : {})
    });
});
