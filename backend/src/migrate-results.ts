import mongoose, {Types} from "mongoose";
import {AttemptCounterModel, CandidateResultModel, candidateKey} from "./models.js";
import type {Answer, Assignment, QuestionChoice, QuizAttempt} from "./models.js";

interface LegacyRow {
    _id: Types.ObjectId;
    attemptId?: string;
    candidateid: string;
    assignmentId: string;
    assignmentName?: string;
    level?: Assignment["level"];
    question_id: string;
    question?: string;
    category?: string;
    choice?: QuestionChoice;
    correct_answer?: Answer;
    answer_selected?: Answer;
    result?: boolean;
    submittedAt?: Date;
    scorePercent?: number;
    passPercent?: number;
    passed?: boolean;
}

export async function migrateResults(): Promise<void> {
    const db = mongoose.connection.db;
    if (!db) throw new Error("Database is not connected");
    const migrations = db.collection<{ _id: string; completedAt: Date }>("app_migrations");
    const migrationId = "whole-candidate-attempt-v1";
    if (!await migrations.findOne({_id: migrationId})) {
        const oldRows = await db.collection<LegacyRow>("candidate_results")
            .find({question_id: {$exists: true}, questions: {$exists: false}}).sort({_id: 1}).toArray();
        const snapshots = await db.collection<QuizAttempt>("quiz_attempts").find().toArray();
        const sourceIds = new Set(snapshots.map((attempt) => attempt.attemptId));
        const attempts = new Map<string, QuizAttempt>();
        for (const snapshot of snapshots) attempts.set(snapshot.attemptId, snapshot);

        for (const row of oldRows) {
            // Keep an exact, idempotent backup before replacing the old per-question rows.
            await db.collection<LegacyRow>("candidate_results_legacy").updateOne(
                {_id: row._id}, {$setOnInsert: row}, {upsert: true});
            if (row.attemptId && sourceIds.has(row.attemptId)) continue;
            const key = row.attemptId || JSON.stringify([row.candidateid, row.assignmentId, row.submittedAt ?? "undated"]);
            let attempt = attempts.get(key);
            if (!attempt) {
                const date = row.submittedAt ?? row._id.getTimestamp();
                attempt = {
                    attemptId: row.attemptId || `legacy-${row._id.toHexString()}`,
                    candidateid: row.candidateid, email: "", assignmentId: row.assignmentId,
                    assignmentName: row.assignmentName || row.assignmentId, level: row.level || "Beginner",
                    attempt: 0, status: "submitted", passPercent: row.passPercent ?? 80,
                    startedAt: date, submittedAt: date, lastSavedAt: date,
                    scorePercent: row.scorePercent, passed: row.passed, questions: [],
                    migrationNote: "Imported legacy results. Missing historical text or keys are marked unavailable; missing timestamps use the original document creation time."
                };
                attempts.set(key, attempt);
            }
            const unavailable = "Not captured in the original result";
            attempt.questions.push({
                question_id: row.question_id, category: row.category || "General",
                question: row.question || unavailable,
                choice: row.choice || {a: unavailable, b: unavailable, c: unavailable, d: unavailable},
                answer: row.correct_answer, answer_selected: row.answer_selected, result: row.result
            });
        }

        const counters = new Map<string, number>();
        const ordered = [...attempts.values()].sort((left, right) =>
            new Date(left.startedAt).getTime() - new Date(right.startedAt).getTime() || left.attemptId.localeCompare(right.attemptId));
        for (const attempt of ordered) {
            const email = attempt.email || (attempt.candidateid.includes("@") ? attempt.candidateid.trim().toLowerCase() : "");
            const key = candidateKey(attempt.candidateid, email, attempt.assignmentId);
            const ordinal = (counters.get(key) ?? 0) + 1;
            counters.set(key, ordinal);
            const correct = attempt.correctAnswers ?? attempt.questions.filter((question) => question.result).length;
            const submitted = Boolean(attempt.submittedAt);
            const record: QuizAttempt = {
                ...attempt, email, attempt: ordinal,
                status: submitted ? "submitted" : "in_progress",
                lastSavedAt: attempt.submittedAt || attempt.startedAt,
                correctAnswers: submitted ? correct : undefined,
                scorePercent: submitted ? attempt.scorePercent ?? Math.round(correct / attempt.questions.length * 10000) / 100 : undefined,
                passed: submitted ? attempt.passed ?? correct * 100 >= attempt.passPercent * attempt.questions.length : undefined
            };
            // Do not replace a document that was already converted during an interrupted migration.
            await db.collection<QuizAttempt>("candidate_results").updateOne(
                {attemptId: record.attemptId, questions: {$exists: true}}, {$setOnInsert: record}, {upsert: true});
            await AttemptCounterModel.updateOne({_id: key}, {$max: {count: ordinal}}, {upsert: true});
        }
        if (oldRows.length > 0) {
            await db.collection<LegacyRow>("candidate_results").deleteMany({_id: {$in: oldRows.map((row) => row._id)}});
        }
        const indexes = await CandidateResultModel.collection.indexes().catch(() => []);
        if (indexes.some((index) => index.name === "attemptId_1_question_id_1")) {
            await CandidateResultModel.collection.dropIndex("attemptId_1_question_id_1");
        }
        await CandidateResultModel.createIndexes();
        await migrations.updateOne({_id: migrationId}, {$set: {completedAt: new Date()}}, {upsert: true});
        console.log(`Migrated ${oldRows.length} backed-up answer rows and ${snapshots.length} snapshots into whole candidate attempts.`);
    } else {
        await CandidateResultModel.createIndexes();
    }
}
