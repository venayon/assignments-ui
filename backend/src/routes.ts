import {randomUUID} from "node:crypto";
import {Router} from "express";
import {isValidObjectId} from "mongoose";
import {AssignmentModel, CandidateResultModel, QuestionModel,} from "./models.js";
import {
    assignmentCreateSchema,
    assignmentUpdateSchema,
    questionCreateSchema,
    questionQuerySchema,
    questionUpdateSchema,
    resultQuerySchema,
    resultSubmissionSchema,
} from "./validation.js";

export const apiRouter = Router();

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
    }).select({question_id: 1, answer: 1});
    if (questions.length !== expectedQuestionIds.size) {
        response.status(409).json({
            error: "An assignment question no longer exists",
        });
        return;
    }

    const correctAnswers = new Map(
        questions.map((question) => [question.question_id, question.answer]),
    );
    const gradedAnswers = submission.answers.map((answer) => ({
        ...answer,
        result: correctAnswers.get(answer.question_id) === answer.answer_selected,
    }));
    const savedResults = await CandidateResultModel.insertMany(
        gradedAnswers.map((answer) => ({
            candidateid: submission.candidateid,
            assignmentId: submission.assignmentId,
            question_id: answer.question_id,
            answer_selected: answer.answer_selected,
            result: answer.result,
        })),
    );

    const correctCount = gradedAnswers.filter((answer) => answer.result).length;
    response.status(201).json({
        candidateid: submission.candidateid,
        assignmentId: submission.assignmentId,
        totalQuestions: gradedAnswers.length,
        correctAnswers: correctCount,
        scorePercent: Math.round((correctCount / gradedAnswers.length) * 100),
        results: savedResults,
    });
});
