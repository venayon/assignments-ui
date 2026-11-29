import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {deleteQuestion, getQuestions, setQuestionActive} from "./api";
import type {Question} from "./types";

export default function QuestionBank() {
    const [questions, setQuestions] = useState<Question[]>([]);
    const [category, setCategory] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);
    const [notice, setNotice] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadQuestions() {
            try {
                const data = await getQuestions(controller.signal);
                if (!controller.signal.aborted) setQuestions(data);
            } catch (error: unknown) {
                if (!controller.signal.aborted) {
                    setError(error instanceof Error ? error.message : "Could not load questions");
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        void loadQuestions();
        return () => controller.abort();
    }, []);

    async function toggleQuestion(question: Question) {
        setBusyId(question.question_id);
        setError("");
        setNotice("");
        try {
            const updated = await setQuestionActive(question.question_id, !question.active);
            setQuestions((current) => current.map((item) =>
                item.question_id === updated.question_id ? updated : item
            ));
            setNotice(`${updated.question_id} is now ${updated.active ? "active" : "inactive"}.`);
        } catch (error: unknown) {
            setError(error instanceof Error ? error.message : "Could not update question");
        } finally {
            setBusyId(null);
        }
    }

    async function removeQuestion(questionId: string) {
        setBusyId(questionId);
        setError("");
        setNotice("");
        try {
            await deleteQuestion(questionId);
            setQuestions((current) => current.filter((item) => item.question_id !== questionId));
            setNotice(`${questionId} was deleted.`);
        } catch (error: unknown) {
            setError(error instanceof Error ? error.message : "Could not delete question");
        } finally {
            setBusyId(null);
        }
    }

    const categories = [...new Set([category, ...questions.map((question) => question.category)])]
        .filter((item) => item !== "")
        .sort();
    const filteredQuestions = questions.filter((question) => !category || question.category === category);
    const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / pageSize));
    // Deleting the last row on a page should display the nearest remaining page.
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const visibleQuestions = filteredQuestions.slice(startIndex, startIndex + pageSize);

    return (
        <>
            <h1>Question bank</h1>
            <p className="intro">Review questions and choose which are available for assignments.</p>
            <p><Link to="/questions/new">Create question</Link></p>
            {error && <p role="alert" className="error">{error}</p>}
            <p role="status" className="notice">{notice}</p>
            {loading ? <p role="status">Loading questions…</p> : (
                <>
                    <div className="question-filters">
                        <div className="filter">
                            <label htmlFor="category">Filter by category</label>
                            <select id="category" value={category} onChange={(event) => {
                                setCategory(event.target.value);
                                setPage(1);
                            }}>
                                <option value="">All categories</option>
                                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </div>
                        <div className="filter">
                            <label htmlFor="page-size">Questions per page</label>
                            <select id="page-size" value={pageSize} onChange={(event) => {
                                setPageSize(Number(event.target.value));
                                setPage(1);
                            }}>
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>
                        </div>
                    </div>
                    {visibleQuestions.length === 0 ? (
                        <p>{error ? "Questions are unavailable. Reload the page to try again." : "No questions found."}</p>
                    ) : (
                        <div className="table-scroll" role="region" aria-label="Question list" tabIndex={0}>
                            <table>
                                <caption>Showing {startIndex + 1}–{startIndex + visibleQuestions.length} of {filteredQuestions.length} questions{category ? ` in ${category}` : " in all categories"}</caption>
                                <thead>
                                <tr>
                                    <th scope="col">ID</th>
                                    <th scope="col">Question</th>
                                    <th scope="col">Category</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Actions</th>
                                </tr>
                                </thead>
                                <tbody>
                                {visibleQuestions.map((question) => (
                                    <tr key={question.question_id}>
                                        <th scope="row">{question.question_id}</th>
                                        <td>{question.question}</td>
                                        <td>{question.category}</td>
                                        <td><span
                                            className={`tag ${question.active ? "active-tag" : "inactive-tag"}`}>{question.active ? "Active" : "Inactive"}</span>
                                        </td>
                                        <td>
                                            <div className="actions">
                                                <button type="button" disabled={busyId !== null}
                                                        onClick={() => void toggleQuestion(question)}
                                                        aria-label={`${question.active ? "Deactivate" : "Activate"} ${question.question_id}`}>
                                                    {question.active ? "Deactivate" : "Activate"}
                                                </button>
                                                <button type="button" className="danger" disabled={busyId !== null}
                                                        onClick={() => void removeQuestion(question.question_id)}
                                                        aria-label={`Delete ${question.question_id}`}>
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {filteredQuestions.length > 0 && (
                        <nav className="pagination" aria-label="Question pagination">
                            <button type="button" disabled={currentPage === 1}
                                    onClick={() => setPage(currentPage - 1)}>Previous
                            </button>
                            <p aria-live="polite" aria-atomic="true">Page {currentPage} of {totalPages}</p>
                            <button type="button" disabled={currentPage === totalPages}
                                    onClick={() => setPage(currentPage + 1)}>Next
                            </button>
                        </nav>
                    )}
                </>
            )}
        </>
    );
}
