import {model, Schema} from "mongoose";

export const answerOptions = ["a", "b", "c", "d"] as const;
export const assignmentLevels = [
    "Beginner",
    "Intermediate",
    "Advanced",
] as const;

export interface QuestionChoice {
    a: string;
    b: string;
    c: string;
    d: string;
}

export interface Question {
    question_id: string;
    category: string;
    active: boolean;
    created_dated: Date;
    question: string;
    choice: QuestionChoice;
    answer: (typeof answerOptions)[number];
}

export interface Assignment {
    assignmentId: string;
    assignmentName: string;
    level: (typeof assignmentLevels)[number];
    questionIds: string[];
}

export interface CandidateResult {
    candidateid: string;
    assignmentId: string;
    question_id: string;
    answer_selected: (typeof answerOptions)[number];
    result: boolean;
}

const questionSchema = new Schema<Question>(
    {
        question_id: {type: String, required: true, unique: true, trim: true},
        category: {type: String, required: true, trim: true},
        active: {type: Boolean, required: true, default: true},
        created_dated: {type: Date, required: true, default: Date.now},
        question: {type: String, required: true, trim: true},
        choice: {
            a: {type: String, required: true, trim: true},
            b: {type: String, required: true, trim: true},
            c: {type: String, required: true, trim: true},
            d: {type: String, required: true, trim: true},
        },
        answer: {type: String, required: true, enum: answerOptions},
    },
    {collection: "questions", versionKey: false},
);

const assignmentSchema = new Schema<Assignment>(
    {
        assignmentId: {type: String, required: true, unique: true, trim: true},
        assignmentName: {type: String, required: true, trim: true},
        level: {type: String, required: true, enum: assignmentLevels},
        questionIds: {type: [String], required: true},
    },
    {collection: "assignment", versionKey: false},
);

const candidateResultSchema = new Schema<CandidateResult>(
    {
        candidateid: {type: String, required: true, trim: true},
        assignmentId: {type: String, required: true, trim: true},
        question_id: {type: String, required: true, trim: true},
        answer_selected: {type: String, required: true, enum: answerOptions},
        result: {type: Boolean, required: true},
    },
    {collection: "candidate_results", versionKey: false},
);

export const QuestionModel = model<Question>("Question", questionSchema);
export const AssignmentModel = model<Assignment>(
    "Assignment",
    assignmentSchema,
);
export const CandidateResultModel = model<CandidateResult>(
    "CandidateResult",
    candidateResultSchema,
);
