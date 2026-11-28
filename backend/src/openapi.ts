export const openApiDocument = {
    openapi: "3.0.3",
    info: {
        title: "Assignments API",
        version: "1.0.0",
        description:
            "API for managing questions, assignments, and candidate results.",
    },
    servers: [{url: "/", description: "This server"}],
    tags: [
        {name: "Health"},
        {name: "Questions"},
        {name: "Assignments"},
        {name: "Results"},
    ],
    paths: {
        "/api/health": {
            get: {
                tags: ["Health"],
                summary: "Check backend and MongoDB status",
                responses: {
                    "200": {
                        description: "Health status",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Health"},
                            },
                        },
                    },
                },
            },
        },
        "/api/questions": {
            get: {
                tags: ["Questions"],
                summary: "List questions",
                parameters: [
                    {
                        name: "category",
                        in: "query",
                        schema: {type: "string"},
                    },
                    {
                        name: "active",
                        in: "query",
                        schema: {type: "string", enum: ["true", "false"]},
                    },
                ],
                responses: {
                    "200": {
                        description: "Matching questions",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "array",
                                    items: {$ref: "#/components/schemas/Question"},
                                },
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                },
            },
            post: {
                tags: ["Questions"],
                summary: "Create a question",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {$ref: "#/components/schemas/QuestionInput"},
                        },
                    },
                },
                responses: {
                    "201": {
                        description: "Question created",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Question"},
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "409": {$ref: "#/components/responses/Conflict"},
                },
            },
        },
        "/api/questions/{questionId}": {
            parameters: [
                {
                    name: "questionId",
                    in: "path",
                    required: true,
                    schema: {type: "string"},
                },
            ],
            get: {
                tags: ["Questions"],
                summary: "Get a question",
                responses: {
                    "200": {
                        description: "Question",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Question"},
                            },
                        },
                    },
                    "404": {$ref: "#/components/responses/NotFound"},
                },
            },
            patch: {
                tags: ["Questions"],
                summary: "Update question fields",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {$ref: "#/components/schemas/QuestionUpdate"},
                        },
                    },
                },
                responses: {
                    "200": {
                        description: "Updated question",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Question"},
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "404": {$ref: "#/components/responses/NotFound"},
                    "409": {$ref: "#/components/responses/Conflict"},
                },
            },
            delete: {
                tags: ["Questions"],
                summary: "Delete an unassigned question",
                responses: {
                    "204": {description: "Question deleted"},
                    "404": {$ref: "#/components/responses/NotFound"},
                    "409": {$ref: "#/components/responses/Conflict"},
                },
            },
        },
        "/api/assignments": {
            get: {
                tags: ["Assignments"],
                summary: "List assignments",
                responses: {
                    "200": {
                        description: "Assignments",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "array",
                                    items: {$ref: "#/components/schemas/Assignment"},
                                },
                            },
                        },
                    },
                },
            },
            post: {
                tags: ["Assignments"],
                summary: "Create an assignment using active questions",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {$ref: "#/components/schemas/AssignmentInput"},
                        },
                    },
                },
                responses: {
                    "201": {
                        description: "Assignment created",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Assignment"},
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "409": {$ref: "#/components/responses/Conflict"},
                },
            },
        },
        "/api/assignments/{assignmentId}": {
            parameters: [
                {
                    name: "assignmentId",
                    in: "path",
                    required: true,
                    schema: {type: "string"},
                },
            ],
            get: {
                tags: ["Assignments"],
                summary: "Get an assignment",
                responses: {
                    "200": {
                        description: "Assignment",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Assignment"},
                            },
                        },
                    },
                    "404": {$ref: "#/components/responses/NotFound"},
                },
            },
            patch: {
                tags: ["Assignments"],
                summary: "Update assignment fields",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {$ref: "#/components/schemas/AssignmentUpdate"},
                        },
                    },
                },
                responses: {
                    "200": {
                        description: "Updated assignment",
                        content: {
                            "application/json": {
                                schema: {$ref: "#/components/schemas/Assignment"},
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "404": {$ref: "#/components/responses/NotFound"},
                    "409": {$ref: "#/components/responses/Conflict"},
                },
            },
            delete: {
                tags: ["Assignments"],
                summary: "Delete an assignment",
                responses: {
                    "204": {description: "Assignment deleted"},
                    "404": {$ref: "#/components/responses/NotFound"},
                },
            },
        },
        "/api/assignments/{assignmentId}/quiz": {
            get: {
                tags: ["Assignments"], summary: "Get candidate quiz details without answers",
                parameters: [{name: "assignmentId", in: "path", required: true, schema: {type: "string"}}],
                responses: {
                    "200": {
                        description: "Quiz details",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/QuizInfo"}}}
                    },
                    "404": {$ref: "#/components/responses/NotFound"}
                }
            }
        },
        "/api/attempts": {
            post: {
                tags: ["Results"], summary: "Start a quiz and save the presented questions and answer key",
                requestBody: {
                    required: true, content: {
                        "application/json": {
                            schema: {
                                type: "object", required: ["candidateid", "assignmentId"], additionalProperties: false,
                                properties: {candidateid: {type: "string"}, assignmentId: {type: "string"}}
                            }
                        }
                    }
                },
                responses: {
                    "201": {
                        description: "Attempt snapshot created; correct answers withheld",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/QuizAttempt"}}}
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "404": {$ref: "#/components/responses/NotFound"},
                    "409": {$ref: "#/components/responses/Conflict"}
                }
            }
        },
        "/api/attempts/{attemptId}": {
            parameters: [{name: "attemptId", in: "path", required: true, schema: {type: "string"}}],
            get: {
                tags: ["Results"], summary: "Resume a quiz or read its immutable result and snapshots",
                responses: {
                    "200": {
                        description: "Attempt; correct answers appear only after submission",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/QuizAttempt"}}}
                    },
                    "404": {$ref: "#/components/responses/NotFound"}
                }
            },
            delete: {
                tags: ["Results"], summary: "Delete an attempt and its per-question result records",
                responses: {"204": {description: "Attempt deleted"}, "404": {$ref: "#/components/responses/NotFound"}}
            }
        },
        "/api/results": {
            get: {
                tags: ["Results"],
                summary: "List stored results",
                parameters: [
                    {name: "attemptId", in: "query", schema: {type: "string"}},
                    {
                        name: "candidateid",
                        in: "query",
                        schema: {type: "string"},
                    },
                    {
                        name: "assignmentId",
                        in: "query",
                        schema: {type: "string"},
                    },
                ],
                responses: {
                    "200": {
                        description: "Matching results",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "array",
                                    items: {$ref: "#/components/schemas/CandidateResult"},
                                },
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                },
            },
            post: {
                tags: ["Results"],
                summary: "Grade and store an assignment submission",
                description:
                    "Candidates submit attemptId and exactly one answer per saved question. Grading uses the server snapshot with an 80 percent pass mark. Completed attempts return the original result. The legacy candidateid/assignmentId payload is also supported.",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {$ref: "#/components/schemas/ResultSubmission"},
                        },
                    },
                },
                responses: {
                    "200": {
                        description: "Previously submitted attempt; result unchanged",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/QuizAttempt"}}}
                    },
                    "201": {
                        description: "Submission graded and stored",
                        content: {
                            "application/json": {
                                schema: {oneOf: [{$ref: "#/components/schemas/GradedSubmission"}, {$ref: "#/components/schemas/QuizAttempt"}]},
                            },
                        },
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "404": {$ref: "#/components/responses/NotFound"},
                    "409": {$ref: "#/components/responses/Conflict"},
                },
            },
        },
        "/api/results/{resultId}": {
            delete: {
                tags: ["Results"],
                summary: "Delete a stored result",
                parameters: [
                    {
                        name: "resultId",
                        in: "path",
                        required: true,
                        schema: {type: "string"},
                    },
                ],
                responses: {
                    "204": {description: "Result deleted"},
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "404": {$ref: "#/components/responses/NotFound"},
                },
            },
        },
    },
    components: {
        schemas: {
            Health: {
                type: "object",
                required: ["status", "mongodb"],
                properties: {
                    status: {type: "string", example: "ok"},
                    mongodb: {type: "string", enum: ["connected", "disconnected"]},
                },
            },
            Choice: {
                type: "object",
                required: ["a", "b", "c", "d"],
                properties: {
                    a: {type: "string"},
                    b: {type: "string"},
                    c: {type: "string"},
                    d: {type: "string"},
                },
            },
            QuestionInput: {
                type: "object",
                required: ["category", "question", "choice", "answer"],
                properties: {
                    question_id: {
                        type: "string",
                        example: "Q-101",
                        description:
                            "Optional on creation. The server generates a unique Q-prefixed UUID when omitted.",
                    },
                    category: {type: "string", example: "TypeScript"},
                    active: {type: "boolean", default: true},
                    question: {type: "string"},
                    choice: {$ref: "#/components/schemas/Choice"},
                    answer: {type: "string", enum: ["a", "b", "c", "d"]},
                },
            },
            QuestionUpdate: {
                type: "object",
                minProperties: 1,
                properties: {
                    question_id: {type: "string"},
                    category: {type: "string"},
                    active: {type: "boolean"},
                    question: {type: "string"},
                    choice: {$ref: "#/components/schemas/Choice"},
                    answer: {type: "string", enum: ["a", "b", "c", "d"]},
                },
            },
            Question: {
                allOf: [
                    {$ref: "#/components/schemas/QuestionInput"},
                    {
                        type: "object",
                        required: ["question_id", "active", "created_dated"],
                        properties: {
                            active: {type: "boolean"},
                            created_dated: {type: "string", format: "date-time"},
                        },
                    },
                ],
            },
            AssignmentInput: {
                type: "object",
                required: ["assignmentId", "assignmentName", "level", "questionIds"],
                properties: {
                    assignmentId: {type: "string", example: "ASN-101"},
                    assignmentName: {type: "string"},
                    level: {
                        type: "string",
                        enum: ["Beginner", "Intermediate", "Advanced"],
                    },
                    questionIds: {
                        type: "array",
                        minItems: 1,
                        items: {type: "string"},
                    },
                },
            },
            AssignmentUpdate: {
                type: "object",
                minProperties: 1,
                properties: {
                    assignmentId: {type: "string"},
                    assignmentName: {type: "string"},
                    level: {
                        type: "string",
                        enum: ["Beginner", "Intermediate", "Advanced"],
                    },
                    questionIds: {
                        type: "array",
                        minItems: 1,
                        items: {type: "string"},
                    },
                },
            },
            Assignment: {
                allOf: [
                    {$ref: "#/components/schemas/AssignmentInput"},
                    {
                        type: "object",
                        properties: {_id: {type: "string"}},
                    },
                ],
            },
            ResultAnswer: {
                type: "object",
                required: ["question_id", "answer_selected"],
                properties: {
                    question_id: {type: "string"},
                    answer_selected: {type: "string", enum: ["a", "b", "c", "d"]},
                },
            },
            LegacyResultSubmission: {
                type: "object",
                required: ["candidateid", "assignmentId", "answers"],
                properties: {
                    candidateid: {type: "string", example: "CAND-101"},
                    assignmentId: {type: "string", example: "ASN-001"},
                    answers: {
                        type: "array",
                        minItems: 1,
                        items: {$ref: "#/components/schemas/ResultAnswer"},
                    },
                },
            },
            ResultSubmission: {
                oneOf: [{$ref: "#/components/schemas/LegacyResultSubmission"}, {
                    type: "object", required: ["attemptId", "answers"], additionalProperties: false,
                    properties: {
                        attemptId: {type: "string"},
                        answers: {type: "array", minItems: 1, items: {$ref: "#/components/schemas/ResultAnswer"}}
                    }
                }]
            },
            QuizInfo: {
                type: "object", required: ["assignmentId", "assignmentName", "level", "totalQuestions", "passPercent"],
                properties: {
                    assignmentId: {type: "string"}, assignmentName: {type: "string"},
                    level: {type: "string", enum: ["Beginner", "Intermediate", "Advanced"]},
                    totalQuestions: {type: "integer"}, passPercent: {type: "number", enum: [80]}
                }
            },
            QuizAttempt: {
                allOf: [{$ref: "#/components/schemas/QuizInfo"}, {
                    type: "object", required: ["attemptId", "candidateid", "startedAt", "questions"],
                    properties: {
                        attemptId: {type: "string"},
                        candidateid: {type: "string"},
                        startedAt: {type: "string", format: "date-time"},
                        submittedAt: {type: "string", format: "date-time"},
                        correctAnswers: {type: "integer"},
                        scorePercent: {type: "number"},
                        passed: {type: "boolean"},
                        questions: {
                            type: "array", items: {
                                type: "object", required: ["question_id", "category", "question", "choice"],
                                properties: {
                                    question_id: {type: "string"},
                                    category: {type: "string"},
                                    question: {type: "string"},
                                    choice: {$ref: "#/components/schemas/Choice"},
                                    answer: {
                                        type: "string",
                                        enum: ["a", "b", "c", "d"],
                                        description: "Withheld until submitted"
                                    },
                                    answer_selected: {type: "string", enum: ["a", "b", "c", "d"]},
                                    result: {type: "boolean"}
                                }
                            }
                        }
                    }
                }]
            },
            CandidateResult: {
                type: "object",
                required: [
                    "candidateid",
                    "assignmentId",
                    "question_id",
                    "answer_selected",
                    "result",
                ],
                properties: {
                    _id: {type: "string"},
                    candidateid: {type: "string"},
                    assignmentId: {type: "string"},
                    question_id: {type: "string"},
                    answer_selected: {type: "string", enum: ["a", "b", "c", "d"]},
                    result: {type: "boolean"},
                    attemptId: {type: "string"},
                    assignmentName: {type: "string"},
                    level: {type: "string"},
                    category: {type: "string"},
                    question: {type: "string"},
                    choice: {$ref: "#/components/schemas/Choice"},
                    correct_answer: {type: "string", enum: ["a", "b", "c", "d"]},
                    submittedAt: {type: "string", format: "date-time"},
                    scorePercent: {type: "number"},
                    passPercent: {type: "number"},
                    passed: {type: "boolean"},
                },
            },
            GradedSubmission: {
                type: "object",
                required: [
                    "candidateid",
                    "assignmentId",
                    "totalQuestions",
                    "correctAnswers",
                    "scorePercent",
                    "results",
                ],
                properties: {
                    candidateid: {type: "string"},
                    assignmentId: {type: "string"},
                    totalQuestions: {type: "integer"},
                    correctAnswers: {type: "integer"},
                    scorePercent: {type: "number", minimum: 0, maximum: 100},
                    attemptId: {type: "string"}, submittedAt: {type: "string", format: "date-time"},
                    passPercent: {type: "number", enum: [80]}, passed: {type: "boolean"},
                    results: {
                        type: "array",
                        items: {$ref: "#/components/schemas/CandidateResult"},
                    },
                },
            },
            Error: {
                type: "object",
                required: ["error"],
                properties: {
                    error: {type: "string"},
                    details: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                path: {type: "string"},
                                message: {type: "string"},
                            },
                        },
                    },
                },
            },
        },
        responses: {
            ValidationError: {
                description: "Invalid request data",
                content: {
                    "application/json": {
                        schema: {$ref: "#/components/schemas/Error"},
                    },
                },
            },
            NotFound: {
                description: "Resource not found",
                content: {
                    "application/json": {
                        schema: {$ref: "#/components/schemas/Error"},
                    },
                },
            },
            Conflict: {
                description: "Request conflicts with existing data",
                content: {
                    "application/json": {
                        schema: {$ref: "#/components/schemas/Error"},
                    },
                },
            },
        },
    },
} as const;
