import {z} from "zod";
import {answerOptions, assignmentLevels} from "./models.js";

const choiceSchema = z
    .object({
        a: z.string().trim().min(1),
        b: z.string().trim().min(1),
        c: z.string().trim().min(1),
        d: z.string().trim().min(1),
    })
    .strict();

export const questionCreateSchema = z
    .object({
        question_id: z.string().trim().min(1).optional(),
        category: z.string().trim().min(1),
        active: z.boolean().optional(),
        question: z.string().trim().min(1),
        choice: choiceSchema,
        answer: z.enum(answerOptions),
    })
    .strict();

export const questionUpdateSchema = questionCreateSchema
    .partial()
    .refine((value) => Object.keys(value).length > 0, {
        message: "At least one question field must be provided",
    });

const uniqueQuestionIds = (questionIds: string[]): boolean =>
    new Set(questionIds).size === questionIds.length;

export const assignmentCreateSchema = z
    .object({
        assignmentId: z.string().trim().min(1),
        assignmentName: z.string().trim().min(1),
        level: z.enum(assignmentLevels),
        questionIds: z
            .array(z.string().trim().min(1))
            .min(1)
            .refine(uniqueQuestionIds, "Question IDs must be unique"),
    })
    .strict();

export const assignmentUpdateSchema = assignmentCreateSchema
    .partial()
    .refine((value) => Object.keys(value).length > 0, {
        message: "At least one assignment field must be provided",
    });

export const legacyResultSubmissionSchema = z
    .object({
        candidateid: z.string().trim().min(1),
        assignmentId: z.string().trim().min(1),
        answers: z
            .array(
                z
                    .object({
                        question_id: z.string().trim().min(1),
                        answer_selected: z.enum(answerOptions),
                    })
                    .strict(),
            )
            .min(1)
            .refine(
                (answers) =>
                    new Set(answers.map((answer) => answer.question_id)).size ===
                    answers.length,
                "Each question may only be answered once",
            ),
    })
    .strict();

export const attemptCreateSchema = z.object({
    candidateid: z.string().trim().min(1),
    assignmentId: z.string().trim().min(1)
}).strict();

export const resultSubmissionSchema = z.union([
    z.object({
        attemptId: z.string().trim().min(1),
        answers: legacyResultSubmissionSchema.shape.answers
    }).strict(),
    legacyResultSubmissionSchema
]);

export const questionQuerySchema = z
    .object({
        category: z.string().optional(),
        active: z.enum(["true", "false"]).optional(),
    })
    .strict();

export const resultQuerySchema = z
    .object({
        candidateid: z.string().optional(),
        assignmentId: z.string().optional(),
        attemptId: z.string().optional(),
    })
    .strict();
