import type {Answer, Assignment, CandidateResult, Question, QuestionInput, QuizAttempt, QuizInfo} from "./types";

async function checkResponse(response: Response): Promise<void> {
    if (response.ok) return;

    let message = `Request failed (${response.status})`;
    const body: unknown = await response.json().catch(() => null);
    if (
        typeof body === "object" && body !== null &&
        "error" in body && typeof body.error === "string"
    ) {
        message = body.error;
    }
    throw new Error(message);
}

export async function getQuestions(signal?: AbortSignal): Promise<Question[]> {
    const response = await fetch("/api/questions", {signal});
    await checkResponse(response);
    return response.json();
}

export async function createQuestion(question: QuestionInput): Promise<Question> {
    const response = await fetch("/api/questions", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(question)
    });
    await checkResponse(response);
    return response.json();
}

export async function getAssignments(signal?: AbortSignal): Promise<Assignment[]> {
    const response = await fetch("/api/assignments", {signal});
    await checkResponse(response);
    return response.json();
}

export async function createAssignment(assignment: Assignment): Promise<Assignment> {
    const response = await fetch("/api/assignments", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(assignment)
    });
    await checkResponse(response);
    return response.json();
}

export async function getResults(signal?: AbortSignal): Promise<CandidateResult[]> {
    const response = await fetch("/api/results", {signal});
    await checkResponse(response);
    return response.json();
}

export async function setQuestionActive(
    questionId: string,
    active: boolean
): Promise<Question> {
    const response = await fetch(`/api/questions/${encodeURIComponent(questionId)}`, {
        method: "PATCH",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({active})
    });
    await checkResponse(response);
    return response.json();
}

export async function deleteQuestion(questionId: string): Promise<void> {
    const response = await fetch(`/api/questions/${encodeURIComponent(questionId)}`, {
        method: "DELETE"
    });
    await checkResponse(response);
}

export async function getQuiz(assignmentId: string, signal?: AbortSignal): Promise<QuizInfo> {
    const response = await fetch(`/api/assignments/${encodeURIComponent(assignmentId)}/quiz`, {signal});
    await checkResponse(response);
    return response.json();
}

export async function startQuiz(assignmentId: string, candidateid: string): Promise<QuizAttempt> {
    const response = await fetch("/api/attempts", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({assignmentId, candidateid})
    });
    await checkResponse(response);
    return response.json();
}

export async function getAttempt(attemptId: string, signal?: AbortSignal): Promise<QuizAttempt> {
    const response = await fetch(`/api/attempts/${encodeURIComponent(attemptId)}`, {signal});
    await checkResponse(response);
    return response.json();
}

export async function submitQuiz(attemptId: string, answers: {
    question_id: string;
    answer_selected: Answer
}[]): Promise<QuizAttempt> {
    const response = await fetch("/api/results", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({attemptId, answers})
    });
    await checkResponse(response);
    return response.json();
}
