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
        "/api/allocations": {
            get: {
                tags: ["Assignments"], summary: "List saved allocations and manual-sharing details",
                responses: {
                    "200": {
                        description: "Allocations",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "array",
                                    items: {$ref: "#/components/schemas/Allocation"}
                                }
                            }
                        }
                    }
                }
            },
            post: {
                tags: ["Assignments"], summary: "Allocate an assignment; no email is sent",
                requestBody: {
                    required: true,
                    content: {"application/json": {schema: {$ref: "#/components/schemas/AllocationInput"}}}
                },
                responses: {
                    "201": {
                        description: "Allocation saved for manual sharing",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/Allocation"}}}
                    },
                    "400": {$ref: "#/components/responses/ValidationError"},
                    "404": {$ref: "#/components/responses/NotFound"}
                }
            }
        },
        "/api/allocations/{allocationId}/quiz": {
            get: {
                tags: ["Assignments"], summary: "Candidate allocation details; validates expiry",
                parameters: [{name: "allocationId", in: "path", required: true, schema: {type: "string"}}],
                responses: {
                    "200": {description: "Quiz details, allocated email and expiry"},
                    "403": {description: "Allocation expired"}, "404": {$ref: "#/components/responses/NotFound"}
                }
            }
        },
        "/api/allocations/{allocationId}": {
            delete: {
                tags: ["Assignments"], summary: "Delete an allocation",
                parameters: [{name: "allocationId", in: "path", required: true, schema: {type: "string"}}],
                responses: {
                    "204": {description: "Allocation deleted"},
                    "404": {$ref: "#/components/responses/NotFound"}
                }
            }
        },
        "/api/attempts/{attemptId}/answer": {
            patch: {
                tags: ["Results"], summary: "Autosave one selected answer in the whole attempt",
                parameters: [{name: "attemptId", in: "path", required: true, schema: {type: "string"}}],
                requestBody: {
                    required: true,
                    content: {"application/json": {schema: {$ref: "#/components/schemas/ResultAnswer"}}}
                },
                responses: {
                    "200": {
                        description: "Saved attempt",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/QuizAttempt"}}}
                    },
                    "403": {description: "Allocation expired"}, "409": {description: "Submitted result is read-only"}
                }
            }
        },
        "/api/attempts/{attemptId}/close": {
            post: {
                tags: ["Results"], summary: "Mark an unfinished attempt closed without losing saved answers",
                parameters: [{name: "attemptId", in: "path", required: true, schema: {type: "string"}}],
                responses: {
                    "200": {
                        description: "Whole saved attempt",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/QuizAttempt"}}}
                    }
                }
            }
        },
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
                                type: "object", required: ["assignmentId"], additionalProperties: false,
                                properties: {
                                    candidateid: {type: "string"},
                                    assignmentId: {type: "string"},
                                    allocationId: {type: "string"}
                                },
                                description: "Provide allocationId or candidateid. Allocated identity is taken from the saved normalized email."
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
                tags: ["Results"], summary: "Delete one whole candidate attempt",
                responses: {"204": {description: "Attempt deleted"}, "404": {$ref: "#/components/responses/NotFound"}}
            }
        },
        "/api/results": {
            get: {
                tags: ["Results"],
                summary: "List whole candidate attempts, including drafts and closed sessions",
                parameters: [
                    {name: "attemptId", in: "query", schema: {type: "string"}},
                    {name: "email", in: "query", schema: {type: "string"}},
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
                                schema: {anyOf: [{$ref: "#/components/schemas/GradedSubmission"}, {$ref: "#/components/schemas/QuizAttempt"}]},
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
            get: {
                tags: ["Results"], summary: "Admin read-only review of a whole attempt",
                parameters: [
                    {
                        name: "resultId",
                        in: "path",
                        required: true,
                        schema: {type: "string"},
                        description: "The unique attemptId for GET"
                    },
                    {name: "candidateid", in: "query", schema: {type: "string"}},
                    {name: "submittedAt", in: "query", schema: {type: "string", format: "date-time"}}
                ],
                responses: {
                    "200": {
                        description: "Entire saved assignment; composite keys checked when supplied",
                        content: {"application/json": {schema: {$ref: "#/components/schemas/CandidateResult"}}}
                    },
                    "404": {$ref: "#/components/responses/NotFound"}
                }
            },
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
            QuizQuestion: {
                type: "object", required: ["question_id", "category", "question", "choice"],
                properties: {
                    question_id: {type: "string"}, category: {type: "string"}, question: {type: "string"},
                    choice: {$ref: "#/components/schemas/Choice"},
                    answer: {
                        type: "string",
                        enum: ["a", "b", "c", "d"],
                        description: "Withheld before submission on candidate endpoints; admin review includes saved keys"
                    },
                    answer_selected: {type: "string", enum: ["a", "b", "c", "d"]}, result: {type: "boolean"}
                }
            },
            QuizAttempt: {
                allOf: [{$ref: "#/components/schemas/QuizInfo"}, {
                    type: "object",
                    required: ["attemptId", "candidateid", "email", "attempt", "status", "startedAt", "lastSavedAt", "questions"],
                    properties: {
                        _id: {type: "string"},
                        attemptId: {type: "string"},
                        allocationId: {type: "string"},
                        candidateid: {type: "string"},
                        email: {type: "string"},
                        attempt: {type: "integer"},
                        attemptCount: {
                            type: "integer",
                            description: "Actual stored attempts across all statuses for this normalized email/assignment group, independent of list filters"
                        },
                        status: {type: "string", enum: ["in_progress", "closed", "submitted"]},
                        startedAt: {type: "string", format: "date-time"},
                        lastSavedAt: {type: "string", format: "date-time"},
                        submittedAt: {type: "string", format: "date-time"},
                        closedAt: {type: "string", format: "date-time"},
                        correctAnswers: {type: "integer"},
                        scorePercent: {type: "number"},
                        passed: {type: "boolean"},
                        migrationNote: {type: "string"},
                        questions: {type: "array", items: {$ref: "#/components/schemas/QuizQuestion"}}
                    }
                }]
            },
            CandidateResult: {$ref: "#/components/schemas/QuizAttempt"},
            AllocationInput: {
                type: "object", required: ["assignmentId", "email", "expires", "sendmail"], additionalProperties: false,
                properties: {
                    assignmentId: {type: "string"}, email: {type: "string", format: "email"},
                    expires: {
                        type: "string",
                        format: "date",
                        description: "ISO calendar date; valid through that Europe/London day"
                    },
                    sendmail: {
                        type: "boolean",
                        description: "Preference only. No email provider is configured; send the allocation link manually."
                    }
                }
            },
            Allocation: {
                type: "object",
                required: ["allocationId", "assignmentId", "email", "expires", "sendmail", "createddate"],
                properties: {
                    allocationId: {type: "string"}, assignmentId: {type: "string"}, assignmentName: {type: "string"},
                    email: {type: "string", format: "email"}, expires: {type: "string", format: "date-time"},
                    sendmail: {type: "boolean"}, createddate: {type: "string", format: "date-time"}
                }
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
                        items: {$ref: "#/components/schemas/QuizQuestion"},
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
