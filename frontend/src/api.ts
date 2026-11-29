import type {Allocation, Answer, Assignment, Question, QuestionInput, QuizAttempt, QuizInfo} from "./types";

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

export async function getResults(signal?: AbortSignal, assignmentId = ""): Promise<QuizAttempt[]> {
    const response = await fetch(`/api/results${assignmentId ? `?assignmentId=${encodeURIComponent(assignmentId)}` : ""}`, {signal});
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

export async function getQuiz(assignmentId: string, signal?: AbortSignal, allocationId?: string): Promise<QuizInfo> {
    const path = allocationId ? `/api/allocations/${encodeURIComponent(allocationId)}/quiz` : `/api/assignments/${encodeURIComponent(assignmentId)}/quiz`;
    const response = await fetch(path, {signal});
    await checkResponse(response);
    return response.json();
}

export async function startQuiz(assignmentId: string, candidateid: string, allocationId?: string): Promise<QuizAttempt> {
    const response = await fetch("/api/attempts", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify(allocationId ? {assignmentId, allocationId} : {assignmentId, candidateid})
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

export async function getAllocations(signal?: AbortSignal): Promise<Allocation[]> {
    const response = await fetch("/api/allocations", {signal});
    await checkResponse(response);
    return response.json();
}

export async function createAllocation(input: {
    assignmentId: string;
    email: string;
    expires: string;
    sendmail: boolean
}): Promise<Allocation> {
    const response = await fetch("/api/allocations", {
        method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(input)
    });
    await checkResponse(response);
    return response.json();
}

export async function saveQuizAnswer(attemptId: string, question_id: string, answer_selected: Answer): Promise<QuizAttempt> {
    const response = await fetch(`/api/attempts/${encodeURIComponent(attemptId)}/answer`, {
        method: "PATCH", headers: {"Content-Type": "application/json"}, keepalive: true,
        body: JSON.stringify({question_id, answer_selected})
    });
    await checkResponse(response);
    return response.json();
}

export async function closeQuiz(attemptId: string): Promise<QuizAttempt> {
    const response = await fetch(`/api/attempts/${encodeURIComponent(attemptId)}/close`, {
        method: "POST",
        keepalive: true
    });
    await checkResponse(response);
    return response.json();
}

export async function getCandidateResult(attemptId: string, query: string, signal?: AbortSignal): Promise<QuizAttempt> {
    const response = await fetch(`/api/results/${encodeURIComponent(attemptId)}${query}`, {signal});
    await checkResponse(response);
    return response.json();
}
