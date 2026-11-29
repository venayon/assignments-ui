import {useEffect, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {getResults} from "./api";
import type {QuizAttempt} from "./types";

export default function CandidateResults() {
    const [results, setResults] = useState<QuizAttempt[]>([]);
    const [assignmentId, setAssignmentId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const navigate = useNavigate();
    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                const saved = await getResults(controller.signal);
                if (!controller.signal.aborted) setResults(saved);
            } catch (error: unknown) {
                if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load results");
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        void load();
        return () => controller.abort();
    }, []);
    const assignments = [...new Map(results.map((row) => [row.assignmentId, row.assignmentName])).entries()];
    const visible = results.filter((row) => !assignmentId || row.assignmentId === assignmentId);

    function reviewUrl(row: QuizAttempt): string {
        const query = new URLSearchParams({candidateid: row.candidateid});
        if (row.submittedAt) query.set("submittedAt", row.submittedAt);
        return `/candidate-results/${encodeURIComponent(row.attemptId)}?${query}`;
    }

    return <>
        <h1>Candidate assignments</h1>
        <p className="intro">Review entire candidate attempts, including submitted, closed and unfinished quizzes.</p>
        {error && <p role="alert" className="error">{error}</p>}
        {loading ? <p role="status">Loading candidate assignments…</p> : <>
            <div className="filter"><label htmlFor="result-assignment">Filter by assignment name</label>
                <select id="result-assignment" value={assignmentId}
                        onChange={(event) => setAssignmentId(event.target.value)}>
                    <option value="">All assignments</option>
                    {assignments.map(([id, name]) => <option key={id} value={id}>{name} ({id})</option>)}
                </select></div>
            {visible.length === 0 ? <p>No candidate assignments found.</p> :
                <div className="table-scroll" role="region" aria-label="Candidate results" tabIndex={0}>
                    <table>
                        <caption>Select a row or candidate to review all questions and answers.</caption>
                        <thead>
                        <tr>{["Assignment ID", "Assignment name", "Candidate ID", "Level", "Pass percent", "Passed", "Attempt", "Attempt count", "Status", "Submitted at"].map((label) =>
                            <th scope="col" key={label}>{label}</th>)}</tr>
                        </thead>
                        <tbody>{visible.map((row) => <tr
                            key={`${row.candidateid}-${row.submittedAt || row.startedAt}-${row.attemptId}`}
                            className="clickable-row" tabIndex={0} onClick={() => navigate(reviewUrl(row))}
                            onKeyDown={(event) => {
                                if (event.key === "Enter" && event.target === event.currentTarget) navigate(reviewUrl(row));
                            }}>
                            <td>{row.assignmentId}</td>
                            <td>{row.assignmentName}</td>
                            <th scope="row"><Link to={reviewUrl(row)}>{row.candidateid}</Link></th>
                            <td>{row.level}</td>
                            <td>{row.passPercent}%</td>
                            <td>{row.status === "submitted" ? row.passed ? "Yes" : "No" : "Not submitted"}</td>
                            <td>{row.attempt}</td>
                            <td>{row.attemptCount}</td>
                            <td>{row.status.replace("_", " ")}</td>
                            <td>{row.submittedAt ? new Date(row.submittedAt).toLocaleString("en-GB") : "Not submitted"}</td>
                        </tr>)}</tbody>
                    </table>
                </div>}
        </>}
    </>;
}
