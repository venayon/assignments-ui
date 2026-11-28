import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

function makeQuestion(questionId: string, answer: "a" | "b" | "c" | "d") {
  return {
    question_id: questionId,
    category: "Playwright Test",
    question: `Question ${questionId}?`,
    choice: {
      a: "Choice A",
      b: "Choice B",
      c: "Choice C",
      d: "Choice D"
    },
    answer
  };
}

test("questions can be created, read, updated, filtered, and deleted", async ({
  request
}) => {
  const questionId = `TEST-${randomUUID()}`;
  const createResponse = await request.post("/api/questions", {
    data: makeQuestion(questionId, "b")
  });

  expect(createResponse.status()).toBe(201);
  expect(await createResponse.json()).toMatchObject({
    question_id: questionId,
    active: true,
    answer: "b"
  });

  try {
    const readResponse = await request.get(`/api/questions/${questionId}`);
    expect(readResponse.status()).toBe(200);
    expect(await readResponse.json()).toMatchObject({
      question_id: questionId,
      question: `Question ${questionId}?`
    });

    const updateResponse = await request.patch(`/api/questions/${questionId}`, {
      data: { active: false, category: "Updated Test" }
    });
    expect(updateResponse.status()).toBe(200);
    expect(await updateResponse.json()).toMatchObject({
      question_id: questionId,
      active: false,
      category: "Updated Test"
    });

    const filteredResponse = await request.get(
      "/api/questions?category=Updated%20Test&active=false"
    );
    expect(await filteredResponse.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ question_id: questionId })
      ])
    );
  } finally {
    const deleteResponse = await request.delete(`/api/questions/${questionId}`);
    expect(deleteResponse.status()).toBe(204);
  }

  expect((await request.get(`/api/questions/${questionId}`)).status()).toBe(404);
});

test("assignments can be created, read, updated, and deleted", async ({ request }) => {
  const questionId = `TEST-${randomUUID()}`;
  const assignmentId = `TEST-${randomUUID()}`;
  const questionResponse = await request.post("/api/questions", {
    data: makeQuestion(questionId, "a")
  });
  expect(questionResponse.status()).toBe(201);

  try {
    const createResponse = await request.post("/api/assignments", {
      data: {
        assignmentId,
        assignmentName: "API Test Assignment",
        level: "Beginner",
        questionIds: [questionId]
      }
    });
    expect(createResponse.status()).toBe(201);

    const readResponse = await request.get(`/api/assignments/${assignmentId}`);
    expect(await readResponse.json()).toMatchObject({
      assignmentId,
      questionIds: [questionId]
    });

    const updateResponse = await request.patch(
      `/api/assignments/${assignmentId}`,
      { data: { level: "Intermediate" } }
    );
    expect(updateResponse.status()).toBe(200);
    expect(await updateResponse.json()).toMatchObject({
      assignmentId,
      level: "Intermediate"
    });

    const deleteQuestionResponse = await request.delete(
      `/api/questions/${questionId}`
    );
    expect(deleteQuestionResponse.status()).toBe(409);

    const deleteAssignmentResponse = await request.delete(
      `/api/assignments/${assignmentId}`
    );
    expect(deleteAssignmentResponse.status()).toBe(204);
  } finally {
    await request.delete(`/api/assignments/${assignmentId}`);
    const deleteQuestionResponse = await request.delete(
      `/api/questions/${questionId}`
    );
    expect([204, 404]).toContain(deleteQuestionResponse.status());
  }
});

test("submissions are graded and persisted per question", async ({ request }) => {
  const candidateid = `TEST-${randomUUID()}`;
  const firstQuestionId = `TEST-${randomUUID()}`;
  const secondQuestionId = `TEST-${randomUUID()}`;
  const assignmentId = `TEST-${randomUUID()}`;
  const createdQuestionIds: string[] = [];
  let createdResultIds: string[] = [];

  for (const question of [
    makeQuestion(firstQuestionId, "a"),
    makeQuestion(secondQuestionId, "d")
  ]) {
    const response = await request.post("/api/questions", { data: question });
    expect(response.status()).toBe(201);
    createdQuestionIds.push(question.question_id);
  }

  
  const assignmentResponse = await request.post("/api/assignments", {
    data: {
      assignmentId,
      assignmentName: "Grading Test Assignment",
      level: "Advanced",
      questionIds: createdQuestionIds
    }
  });
  expect(assignmentResponse.status()).toBe(201);

  try {
    const incompleteResponse = await request.post("/api/results", {
      data: {
        candidateid,
        assignmentId,
        answers: [{ question_id: firstQuestionId, answer_selected: "a" }]
      }
    });
    expect(incompleteResponse.status()).toBe(400);

    const submissionResponse = await request.post("/api/results", {
      data: {
        candidateid,
        assignmentId,
        answers: [
          { question_id: firstQuestionId, answer_selected: "a" },
          { question_id: secondQuestionId, answer_selected: "b" }
        ]
      }
    });
    expect(submissionResponse.status()).toBe(201);
    const submission = await submissionResponse.json();
    expect(submission).toMatchObject({
      candidateid,
      assignmentId,
      totalQuestions: 2,
      correctAnswers: 1,
      scorePercent: 50
    });
    expect(submission.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          question_id: firstQuestionId,
          answer_selected: "a",
          result: true
        }),
        expect.objectContaining({
          question_id: secondQuestionId,
          answer_selected: "b",
          result: false
        })
      ])
    );
    createdResultIds = submission.results.map(
      (result: { _id: string }) => result._id
    );

    const savedResponse = await request.get(
      `/api/results?candidateid=${candidateid}&assignmentId=${assignmentId}`
    );
    expect(await savedResponse.json()).toHaveLength(2);
  } finally {
    for (const resultId of createdResultIds) {
      const deleteResponse = await request.delete(`/api/results/${resultId}`);
      expect(deleteResponse.status()).toBe(204);
    }
    await request.delete(`/api/assignments/${assignmentId}`);
    for (const questionId of createdQuestionIds) {
      const deleteResponse = await request.delete(`/api/questions/${questionId}`);
      expect([204, 404]).toContain(deleteResponse.status());
    }
  }
});

test("invalid request bodies and filters return validation errors", async ({
  request
}) => {
  const bodyResponse = await request.post("/api/questions", {
    data: { question_id: "missing-fields" }
  });

  expect(bodyResponse.status()).toBe(400);
  expect(await bodyResponse.json()).toMatchObject({
    error: "Validation failed"
  });

  const queryResponse = await request.get("/api/questions?active=sometimes");
  expect(queryResponse.status()).toBe(400);
  expect(await queryResponse.json()).toMatchObject({
    error: "Validation failed"
  });
});
