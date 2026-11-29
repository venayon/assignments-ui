export type Answer = "a" | "b" | "c" | "d";

export interface QuestionInput {
    category: string;
    question: string;
    choice: { a: string; b: string; c: string; d: string };
    answer: Answer;
}

export interface Question extends QuestionInput {
    question_id: string;
    active: boolean;
    created_dated: string;
}

export interface Assignment {
    assignmentId: string;
    assignmentName: string;
    level: "Beginner" | "Intermediate" | "Advanced";
    questionIds: string[];
}

export interface Allocation {
    allocationId: string;
    assignmentId: string;
    assignmentName: string;
    email: string;
    expires: string;
    sendmail: boolean;
    createddate: string;
}

export interface QuizInfo {
    assignmentId: string;
    assignmentName: string;
    level: Assignment["level"];
    totalQuestions: number;
    passPercent: number;
    allocationId?: string;
    email?: string;
    expires?: string;
}

export interface CandidateQuestion {
    question_id: string;
    category: string;
    question: string;
    choice: QuestionInput["choice"];
    answer?: Answer;
    answer_selected?: Answer;
    result?: boolean;
}

export interface QuizAttempt extends QuizInfo {
    _id?: string;
    attemptId: string;
    candidateid: string;
    attempt: number;
    attemptCount?: number;
    status: "in_progress" | "closed" | "submitted";
    startedAt: string;
    lastSavedAt: string;
    closedAt?: string;
    migrationNote?: string;
    submittedAt?: string;
    correctAnswers?: number;
    scorePercent?: number;
    passed?: boolean;
    questions: CandidateQuestion[];
}
