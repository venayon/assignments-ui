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

export interface CandidateResult {
    candidateid: string;
    assignmentId: string;
    question_id: string;
    answer_selected: Answer;
    result: boolean;
}

export interface QuizInfo {
    assignmentId: string;
    assignmentName: string;
    level: Assignment["level"];
    totalQuestions: number;
    passPercent: number;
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
    attemptId: string;
    candidateid: string;
    startedAt: string;
    submittedAt?: string;
    correctAnswers?: number;
    scorePercent?: number;
    passed?: boolean;
    questions: CandidateQuestion[];
}
