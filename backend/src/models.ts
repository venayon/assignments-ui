import {model, Schema} from "mongoose";

export const answerOptions = ["a", "b", "c", "d"] as const;
export const assignmentLevels = ["Beginner", "Intermediate", "Advanced"] as const;
export type Answer = (typeof answerOptions)[number];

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
    answer: Answer;
}

export interface Assignment {
    assignmentId: string;
    assignmentName: string;
    level: (typeof assignmentLevels)[number];
    questionIds: string[];
}

export interface Allocation {
    allocationId: string;
    assignmentId: string;
    email: string;
    expires: Date;
    sendmail: boolean;
    createddate: Date;
}

export interface QuizQuestion {
    question_id: string;
    category: string;
    question: string;
    choice: QuestionChoice;
    answer?: Answer;
    answer_selected?: Answer;
    result?: boolean;
}

export interface QuizAttempt {
    attemptId: string;
    allocationId?: string;
    candidateid: string;
    email: string;
    assignmentId: string;
    assignmentName: string;
    level: Assignment["level"];
    attempt: number;
    status: "in_progress" | "closed" | "submitted";
    passPercent: number;
    startedAt: Date;
    lastSavedAt: Date;
    closedAt?: Date;
    submittedAt?: Date;
    correctAnswers?: number;
    scorePercent?: number;
    passed?: boolean;
    migrationNote?: string;
    questions: QuizQuestion[];
}

const choiceFields = {
    a: {type: String, required: true}, b: {type: String, required: true},
    c: {type: String, required: true}, d: {type: String, required: true}
};
export const QuestionModel = model<Question>("Question", new Schema<Question>({
    question_id: {type: String, required: true, unique: true, trim: true},
    category: {type: String, required: true, trim: true},
    active: {type: Boolean, required: true, default: true},
    created_dated: {type: Date, required: true, default: Date.now},
    question: {type: String, required: true, trim: true},
    choice: choiceFields,
    answer: {type: String, required: true, enum: answerOptions}
}, {collection: "questions", versionKey: false}));

export const AssignmentModel = model<Assignment>("Assignment", new Schema<Assignment>({
    assignmentId: {type: String, required: true, unique: true, trim: true},
    assignmentName: {type: String, required: true, trim: true},
    level: {type: String, required: true, enum: assignmentLevels},
    questionIds: {type: [String], required: true}
}, {collection: "assignment", versionKey: false}));

export const AllocationModel = model<Allocation>("Allocation", new Schema<Allocation>({
    allocationId: {type: String, required: true, unique: true},
    assignmentId: {type: String, required: true},
    email: {type: String, required: true, lowercase: true, trim: true},
    expires: {type: Date, required: true},
    sendmail: {type: Boolean, required: true},
    createddate: {type: Date, required: true}
}, {collection: "allocations", versionKey: false}));

const snapshotSchema = new Schema<QuizQuestion>({
    question_id: {type: String, required: true},
    category: {type: String, required: true},
    question: {type: String, required: true},
    choice: choiceFields,
    answer: {type: String, enum: answerOptions},
    answer_selected: {type: String, enum: answerOptions},
    result: Boolean
}, {_id: false});

const resultSchema = new Schema<QuizAttempt>({
    attemptId: {type: String, required: true},
    allocationId: String,
    candidateid: {type: String, required: true},
    email: {type: String, default: "", lowercase: true, trim: true},
    assignmentId: {type: String, required: true},
    assignmentName: {type: String, required: true},
    level: {type: String, required: true, enum: assignmentLevels},
    attempt: {type: Number, required: true},
    status: {type: String, required: true, enum: ["in_progress", "closed", "submitted"]},
    passPercent: {type: Number, required: true},
    startedAt: {type: Date, required: true},
    lastSavedAt: {type: Date, required: true},
    closedAt: Date,
    submittedAt: Date,
    correctAnswers: Number,
    scorePercent: Number,
    passed: Boolean,
    migrationNote: String,
    questions: {type: [snapshotSchema], required: true}
}, {collection: "candidate_results", versionKey: false, autoIndex: false});
// Indexes are created after the backed-up legacy rows have been migrated.
resultSchema.index({attemptId: 1}, {unique: true, name: "unique_candidate_attempt"});
resultSchema.index({email: 1, assignmentId: 1});
resultSchema.index({candidateid: 1, submittedAt: 1});
export const CandidateResultModel = model<QuizAttempt>("CandidateResult", resultSchema);

// A small atomic counter gives simultaneous starts distinct attempt numbers.
export const AttemptCounterModel = model("AttemptCounter", new Schema({
    _id: {type: String, required: true},
    count: {type: Number, required: true}
}, {collection: "candidate_attempt_counters", versionKey: false}));

export function candidateKey(candidateid: string, email: string, assignmentId: string): string {
    return JSON.stringify([(email || candidateid).trim().toLowerCase(), assignmentId]);
}

export async function nextAttempt(candidateid: string, email: string, assignmentId: string): Promise<number> {
    const counter = await AttemptCounterModel.findOneAndUpdate(
        {_id: candidateKey(candidateid, email, assignmentId)},
        {$inc: {count: 1}}, {upsert: true, new: true}
    );
    return counter.count;
}
