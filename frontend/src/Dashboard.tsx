import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {getAssignments, getQuestions, getResults} from "./api";

interface Summary {
    totalQuestions: number;
    activeQuestions: number;
    totalAssignments: number;
    totalSubmissions: number;
}

export default function Dashboard() {
    const [summary, setSummary] = useState<Summary | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadSummary() {
            try {
                const [questions, assignments, results] = await Promise.all([
                    getQuestions(controller.signal),
                    getAssignments(controller.signal),
                    getResults(controller.signal)
                ]);
                if (!controller.signal.aborted) {
                    setSummary({
                        totalQuestions: questions.length,
                        activeQuestions: questions.filter((question) => question.active).length,
                        totalAssignments: assignments.length,
                        totalSubmissions: results.filter((result) => result.status === "submitted").length
                    });
                }
            } catch (error: unknown) {
                if (!controller.signal.aborted) {
                    setError(error instanceof Error ? error.message : "Could not load dashboard");
                }
            }
        }

        void loadSummary();
        return () => controller.abort();
    }, []);

    return (
        <>
            <h1>Dashboard</h1>
            <p className="intro">An overview of your questions, assignments and submissions.</p>
            {error ? <p role="alert" className="error">{error}</p> : !summary ? (
                <p role="status">Loading summary…</p>
            ) : (
                <>
                    <dl className="summary-grid">
                        <div>
                            <dt>Total questions</dt>
                            <dd>{summary.totalQuestions}</dd>
                        </div>
                        <div>
                            <dt>Active questions</dt>
                            <dd>{summary.activeQuestions}</dd>
                        </div>
                        <div>
                            <dt>Total assignments</dt>
                            <dd>{summary.totalAssignments}</dd>
                        </div>
                        <div>
                            <dt>Total submissions</dt>
                            <dd>{summary.totalSubmissions}</dd>
                        </div>
                    </dl>
                    <p className="hint">Submissions count completed candidate attempts. Drafts and closed quizzes are
                        saved separately in the candidate assignments view.</p>
                </>
            )}
            <section className="next-step" aria-labelledby="question-bank-heading">
                <h2 id="question-bank-heading">Manage your question bank</h2>
                <p>Browse questions by category, change their status or delete unused questions.</p>
                <Link to="/questions">View question bank</Link>
            </section>
            <section className="next-step" aria-labelledby="candidate-management-heading">
                <h2 id="candidate-management-heading">Manage candidates</h2>
                <p><Link to="/allocations">Allocate an assignment</Link> or <Link to="/candidate-results">review
                    candidate assignments</Link>.</p>
            </section>
            <section className="next-step" aria-labelledby="assignments-heading">
                <h2 id="assignments-heading">Manage your assignments</h2>
                <p>Create an assignment, choose its level and select active questions.</p>
                <Link to="/assignments">View assignments</Link>
            </section>
        </>
    );
}
