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
    attemptId?: string;
    assignmentName?: string;
    level?: Assignment["level"];
    category?: string;
    question?: string;
    choice?: QuestionChoice;
    correct_answer?: Question["answer"];
    submittedAt?: Date;
    scorePercent?: number;
    passPercent?: number;
    passed?: boolean;
}

export interface QuizQuestion {
    question_id: string;
    category: string;
    question: string;
    choice: QuestionChoice;
    answer: Question["answer"];
    answer_selected?: Question["answer"];
    result?: boolean;
}

export interface QuizAttempt {
    attemptId: string;
    candidateid: string;
    assignmentId: string;
    assignmentName: string;
    level: Assignment["level"];
    passPercent: number;
    startedAt: Date;
    submittedAt?: Date;
    correctAnswers?: number;
    scorePercent?: number;
    passed?: boolean;
    questions: QuizQuestion[];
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
        attemptId: String,
        assignmentName: String,
        level: String,
        category: String,
        question: String,
        choice: {a: String, b: String, c: String, d: String},
        correct_answer: {type: String, enum: answerOptions},
        submittedAt: Date,
        scorePercent: Number,
        passPercent: Number,
        passed: Boolean,
    },
    {collection: "candidate_results", versionKey: false},
);
candidateResultSchema.index({attemptId: 1, question_id: 1}, {
    unique: true, partialFilterExpression: {attemptId: {$type: "string"}}
});

export const QuestionModel = model<Question>("Question", questionSchema);
export const AssignmentModel = model<Assignment>(
    "Assignment",
    assignmentSchema,
);
export const CandidateResultModel = model<CandidateResult>(
    "CandidateResult",
    candidateResultSchema,
);

const quizQuestionSchema = new Schema<QuizQuestion>({
    question_id: {type: String, required: true},
    category: {type: String, required: true},
    question: {type: String, required: true},
    choice: {
        a: {type: String, required: true}, b: {type: String, required: true},
        c: {type: String, required: true}, d: {type: String, required: true}
    },
    answer: {type: String, required: true, enum: answerOptions},
    answer_selected: {type: String, enum: answerOptions},
    result: Boolean
}, {_id: false});

export const QuizAttemptModel = model<QuizAttempt>("QuizAttempt", new Schema<QuizAttempt>({
    attemptId: {type: String, required: true, unique: true},
    candidateid: {type: String, required: true},
    assignmentId: {type: String, required: true},
    assignmentName: {type: String, required: true},
    level: {type: String, required: true, enum: assignmentLevels},
    passPercent: {type: Number, required: true},
    startedAt: {type: Date, required: true},
    submittedAt: Date,
    correctAnswers: Number,
    scorePercent: Number,
    passed: Boolean,
    questions: {type: [quizQuestionSchema], required: true}
}, {collection: "quiz_attempts", versionKey: false}));
