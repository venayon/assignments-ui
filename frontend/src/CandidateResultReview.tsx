import {useEffect, useState} from "react";
import {Link, useLocation, useParams} from "react-router-dom";
import {getCandidateResult} from "./api";
import type {QuizAttempt} from "./types";
import QuizReview from "./QuizReview";

export default function CandidateResultReview() {
    const {attemptId} = useParams();
    const {search} = useLocation();
    const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
    const [error, setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            setAttempt(null);
            setError("");
            try {
                if (!attemptId) throw new Error("Candidate result not found");
                const saved = await getCandidateResult(attemptId, search, controller.signal);
                if (!controller.signal.aborted) setAttempt(saved);
            } catch (error: unknown) {
                if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load result");
            }
        }

        void load();
        return () => controller.abort();
    }, [attemptId, search]);
    return <>
        <p><Link to="/candidate-results">Return to candidate assignments</Link></p>
        <h1>{attempt?.assignmentName || "Candidate assignment review"}</h1>
        {error ? <p role="alert" className="error">{error}</p> : attempt ? <QuizReview attempt={attempt}/> :
            <p role="status">Loading result…</p>}
    </>;
}
