import {randomUUID} from "node:crypto";
import {Router} from "express";
import {isValidObjectId} from "mongoose";
import type {QuizAttempt, QuizQuestion} from "./models.js";
import {AssignmentModel, CandidateResultModel, QuestionModel, QuizAttemptModel} from "./models.js";
import {
    assignmentCreateSchema,
    assignmentUpdateSchema,
    attemptCreateSchema,
    questionCreateSchema,
    questionQuerySchema,
    questionUpdateSchema,
    resultQuerySchema,
    resultSubmissionSchema,
} from "./validation.js";

export const apiRouter = Router();

const passPercent = 80;

function publicAttempt(attempt: QuizAttempt) {
    return {
        attemptId: attempt.attemptId, candidateid: attempt.candidateid,
        assignmentId: attempt.assignmentId, assignmentName: attempt.assignmentName,
        level: attempt.level, passPercent: attempt.passPercent,
        startedAt: attempt.startedAt, submittedAt: attempt.submittedAt,
        totalQuestions: attempt.questions.length, correctAnswers: attempt.correctAnswers,
        scorePercent: attempt.scorePercent, passed: attempt.passed,
        questions: attempt.questions.map(({answer, ...question}) =>
            attempt.submittedAt ? {...question, answer} : question)
    };
}

function gradeQuestions(questions: QuizQuestion[], answers: {
    question_id: string;
    answer_selected: QuizQuestion["answer"]
}[]) {
    const selected = new Map(answers.map((answer) => [answer.question_id, answer.answer_selected]));
    return questions.map((question) => ({
        ...question, answer_selected: selected.get(question.question_id)!,
        result: selected.get(question.question_id) === question.answer
    }));
}

async function storeAttemptResults(attempt: QuizAttempt): Promise<void> {
    await CandidateResultModel.bulkWrite(attempt.questions.map((question) => ({
        updateOne: {
            filter: {attemptId: attempt.attemptId, question_id: question.question_id},
            update: {
                $setOnInsert: {
                    candidateid: attempt.candidateid, assignmentId: attempt.assignmentId, attemptId: attempt.attemptId,
                    assignmentName: attempt.assignmentName, level: attempt.level, submittedAt: attempt.submittedAt,
                    question_id: question.question_id, category: question.category, question: question.question,
                    choice: question.choice, correct_answer: question.answer,
                    answer_selected: question.answer_selected, result: question.result,
                    scorePercent: attempt.scorePercent, passPercent: attempt.passPercent, passed: attempt.passed
                }
            }, upsert: true
        }
    })));
}

apiRouter.get("/assignments/:assignmentId/quiz", async (request, response) => {
    const assignment = await AssignmentModel.findOne({assignmentId: request.params.assignmentId});
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    response.json({
        assignmentId: assignment.assignmentId, assignmentName: assignment.assignmentName,
        level: assignment.level, totalQuestions: assignment.questionIds.length, passPercent
    });
});

apiRouter.post("/attempts", async (request, response) => {
    const input = attemptCreateSchema.parse(request.body);
    const assignment = await AssignmentModel.findOne({assignmentId: input.assignmentId});
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }
    const questions = await QuestionModel.find({question_id: {$in: assignment.questionIds}}).lean();
    if (questions.length !== assignment.questionIds.length || questions.length === 0) {
        response.status(409).json({error: "An assignment question no longer exists"});
        return;
    }
    const byId = new Map(questions.map((question) => [question.question_id, question]));
    const snapshot = assignment.questionIds.map((id) => {
        const question = byId.get(id)!;
        return {
            question_id: id, category: question.category, question: question.question,
            choice: question.choice, answer: question.answer
        };
    });
    const attempt = await QuizAttemptModel.create({
        attemptId: randomUUID(), ...input, assignmentName: assignment.assignmentName,
        level: assignment.level, passPercent, startedAt: new Date(), questions: snapshot
    });
    response.status(201).json(publicAttempt(attempt.toObject()));
});

apiRouter.get("/attempts/:attemptId", async (request, response) => {
    const attempt = await QuizAttemptModel.findOne({attemptId: request.params.attemptId}).lean();
    if (!attempt) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    response.json(publicAttempt(attempt));
});

apiRouter.delete("/attempts/:attemptId", async (request, response) => {
    const attempt = await QuizAttemptModel.findOneAndDelete({attemptId: request.params.attemptId});
    if (!attempt) {
        response.status(404).json({error: "Quiz attempt not found"});
        return;
    }
    await CandidateResultModel.deleteMany({attemptId: attempt.attemptId});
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

    const results = await CandidateResultModel.find(filter).sort({
        assignmentId: 1,
        question_id: 1,
    });
    response.json(results);
});

apiRouter.delete("/results/:resultId", async (request, response) => {
    if (!isValidObjectId(request.params.resultId)) {
        response.status(400).json({error: "Invalid result ID"});
        return;
    }

    const result = await CandidateResultModel.findByIdAndDelete(
        request.params.resultId,
    );
    if (!result) {
        response.status(404).json({error: "Result not found"});
        return;
    }
    response.status(204).end();
});

apiRouter.post("/results", async (request, response) => {
    const submission = resultSubmissionSchema.parse(request.body);
    if ("attemptId" in submission) {
        const attempt = await QuizAttemptModel.findOne({attemptId: submission.attemptId}).lean();
        if (!attempt) {
            response.status(404).json({error: "Quiz attempt not found"});
            return;
        }
        if (attempt.submittedAt) {
            await storeAttemptResults(attempt);
            response.json(publicAttempt(attempt));
            return;
        }
        const expected = new Set(attempt.questions.map((question) => question.question_id));
        if (submission.answers.length !== expected.size || submission.answers.some((answer) => !expected.has(answer.question_id))) {
            response.status(400).json({error: "Submit exactly one answer for every question in the assignment"});
            return;
        }
        const questions = gradeQuestions(attempt.questions, submission.answers);
        const correctAnswers = questions.filter((question) => question.result).length;
        const submittedAt = new Date();
        const scorePercent = Math.round(correctAnswers / questions.length * 10000) / 100;
        const passed = correctAnswers * 100 >= attempt.passPercent * questions.length;
        const saved = await QuizAttemptModel.findOneAndUpdate({
            attemptId: attempt.attemptId, submittedAt: {$exists: false}
        }, {$set: {questions, correctAnswers, submittedAt, scorePercent, passed}}, {new: true}).lean();
        if (!saved) {
            const completed = await QuizAttemptModel.findOne({attemptId: attempt.attemptId}).lean();
            if (!completed) {
                response.status(404).json({error: "Quiz attempt not found"});
                return;
            }
            await storeAttemptResults(completed);
            response.json(publicAttempt(completed));
            return;
        }
        await storeAttemptResults(saved);
        response.status(201).json(publicAttempt(saved));
        return;
    }
    const assignment = await AssignmentModel.findOne({
        assignmentId: submission.assignmentId,
    });
    if (!assignment) {
        response.status(404).json({error: "Assignment not found"});
        return;
    }

    const expectedQuestionIds = new Set(assignment.questionIds);
    const submittedQuestionIds = submission.answers.map(
        (answer) => answer.question_id,
    );
    if (
        submittedQuestionIds.length !== expectedQuestionIds.size ||
        submittedQuestionIds.some(
            (questionId) => !expectedQuestionIds.has(questionId),
        )
    ) {
        response.status(400).json({
            error: "Submit exactly one answer for every question in the assignment",
        });
        return;
    }

    const questions = await QuestionModel.find({
        question_id: {$in: submittedQuestionIds},
    }).lean();
    if (questions.length !== expectedQuestionIds.size) {
        response.status(409).json({
            error: "An assignment question no longer exists",
        });
        return;
    }

    const gradedAnswers = gradeQuestions(questions, submission.answers);
    const correctCount = gradedAnswers.filter((answer) => answer.result).length;
    const scorePercent = Math.round(correctCount / gradedAnswers.length * 10000) / 100;
    const passed = correctCount * 100 >= passPercent * gradedAnswers.length;
    const attemptId = randomUUID();
    const submittedAt = new Date();
    const savedResults = await CandidateResultModel.insertMany(
        gradedAnswers.map((answer) => ({
            candidateid: submission.candidateid,
            assignmentId: submission.assignmentId,
            question_id: answer.question_id,
            answer_selected: answer.answer_selected,
            result: answer.result,
            attemptId, submittedAt, assignmentName: assignment.assignmentName, level: assignment.level,
            question: answer.question, category: answer.category, choice: answer.choice,
            correct_answer: answer.answer, scorePercent, passPercent, passed,
        })),
    );

    response.status(201).json({
        candidateid: submission.candidateid,
        assignmentId: submission.assignmentId,
        totalQuestions: gradedAnswers.length,
        correctAnswers: correctCount,
        attemptId, submittedAt, scorePercent, passPercent, passed,
        results: savedResults,
    });
});
