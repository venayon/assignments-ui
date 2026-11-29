import type {FormEvent} from "react";
import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {createAssignment, getAssignments, getQuestions} from "./api";
import type {Assignment, Question} from "./types";

const levels: Assignment["level"][] = ["Beginner", "Intermediate", "Advanced"];

export default function Assignments() {
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [assignmentId, setAssignmentId] = useState("");
    const [assignmentName, setAssignmentName] = useState("");
    const [level, setLevel] = useState<Assignment["level"] | "">("");
    const [questionIds, setQuestionIds] = useState<string[]>([]);
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadData() {
            try {
                const [savedAssignments, savedQuestions] = await Promise.all([
                    getAssignments(controller.signal), getQuestions(controller.signal)
                ]);
                if (!controller.signal.aborted) {
                    setAssignments(savedAssignments);
                    setQuestions(savedQuestions.filter((question) => question.active));
                }
            } catch (error: unknown) {
                if (!controller.signal.aborted) {
                    setLoadError(error instanceof Error ? error.message : "Could not load assignments");
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        void loadData();
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (errors.length > 0) document.getElementById("assignment-errors")?.focus();
    }, [errors]);

    function selectQuestion(questionId: string, checked: boolean) {
        setQuestionIds((current) => checked
            ? [...current, questionId]
            : current.filter((id) => id !== questionId));
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;
        const validationErrors: string[] = [];
        if (!assignmentId.trim()) validationErrors.push("Assignment ID is required.");
        if (!assignmentName.trim()) validationErrors.push("Assignment name is required.");
        if (!level) validationErrors.push("Select a level.");
        if (questionIds.length === 0) validationErrors.push("Select at least one active question.");
        setErrors(validationErrors);
        setNotice("");
        if (validationErrors.length > 0 || !level) return;

        setSaving(true);
        try {
            const created = await createAssignment({
                assignmentId: assignmentId.trim(),
                assignmentName: assignmentName.trim(),
                level,
                questionIds
            });
            setAssignments((current) => [...current, created].sort((left, right) =>
                left.assignmentId.localeCompare(right.assignmentId)));
            setNotice(`Assignment ${created.assignmentName} (${created.assignmentId}) was created.`);
            setAssignmentId("");
            setAssignmentName("");
            setLevel("");
            setQuestionIds([]);
        } catch (error: unknown) {
            setErrors([error instanceof Error ? error.message : "Could not create assignment. Try again."]);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <h1>Manage assignments</h1>
            <p className="intro">Build assignments from your active questions and choose a level for each quiz.</p>
            <p className="hint">For allocated candidates, share their email-specific link from <Link to="/allocations">Allocate
                assignment</Link>.</p>
            {loading ? <p role="status">Loading assignments…</p> : loadError ? (
                <p role="alert" className="error">{loadError}. Reload the page to try again.</p>
            ) : (
                <>
                    <section aria-labelledby="saved-assignments-heading">
                        <h2 id="saved-assignments-heading">Saved assignments</h2>
                        {assignments.length === 0 ? <p>No assignments yet. Create one below.</p> : (
                            <div className="table-scroll" role="region" aria-label="Assignment list" tabIndex={0}>
                                <table>
                                    <caption>{assignments.length} assignments</caption>
                                    <thead>
                                    <tr>
                                        <th scope="col">ID</th>
                                        <th scope="col">Name</th>
                                        <th scope="col">Level</th>
                                        <th scope="col">Questions</th>
                                        <th scope="col">Actions</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {assignments.map((assignment) => (
                                        <tr key={assignment.assignmentId}>
                                            <th scope="row">{assignment.assignmentId}</th>
                                            <td>{assignment.assignmentName}</td>
                                            <td>{assignment.level}</td>
                                            <td>{assignment.questionIds.length}</td>
                                            <td><Link
                                                to={`/assignments/${encodeURIComponent(assignment.assignmentId)}/run`}
                                                aria-label={`Start Quiz: ${assignment.assignmentName}`}>Start
                                                Quiz</Link>
                                                <input className="share-link" type="text" readOnly
                                                       aria-label={`Quiz link for ${assignment.assignmentName}`}
                                                       value={`${window.location.origin}/assignments/${encodeURIComponent(assignment.assignmentId)}/run`}
                                                       onFocus={(event) => event.currentTarget.select()}/>
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                    <section className="next-step" aria-labelledby="create-assignment-heading">
                        <h2 id="create-assignment-heading">Create assignment</h2>
                        <p>All fields are required. Select at least one question.</p>
                        {errors.length > 0 && (
                            <div id="assignment-errors" role="alert" className="error" tabIndex={-1}>
                                <h2>There is a problem</h2>
                                <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
                            </div>
                        )}
                        <p role="status" className="notice">{notice}</p>
                        <form className="assignment-form" aria-label="Create assignment" noValidate
                              onSubmit={(event) => void handleSubmit(event)}>
                            <fieldset disabled={saving}>
                                <legend className="visually-hidden">Assignment details</legend>
                                <div className="form-field">
                                    <label htmlFor="assignment-id">Assignment ID</label>
                                    <p className="hint" id="assignment-id-hint">Use a unique ID, for example
                                        ASN-002.</p>
                                    <input id="assignment-id" type="text" value={assignmentId}
                                           onChange={(event) => setAssignmentId(event.target.value)}
                                           aria-describedby="assignment-id-hint" required/>
                                </div>
                                <div className="form-field">
                                    <label htmlFor="assignment-name">Assignment name</label>
                                    <input id="assignment-name" type="text" value={assignmentName}
                                           onChange={(event) => setAssignmentName(event.target.value)} required/>
                                </div>
                                <div className="form-field">
                                    <label htmlFor="assignment-level">Level</label>
                                    <select id="assignment-level" value={level}
                                            onChange={(event) => setLevel(levels.find((item) => item === event.target.value) ?? "")}
                                            required>
                                        <option value="">Select a level</option>
                                        {levels.map((item) => <option key={item} value={item}>{item}</option>)}
                                    </select>
                                </div>
                                <fieldset className="form-group">
                                    <legend>Active questions</legend>
                                    {questions.length === 0 ? (
                                        <p>No active questions are available. <Link to="/questions">Activate or create a
                                            question in the question bank</Link>.</p>
                                    ) : questions.map((question) => (
                                        <div className="checkbox-option" key={question.question_id}>
                                            <input id={`assignment-question-${question.question_id}`} type="checkbox"
                                                   checked={questionIds.includes(question.question_id)}
                                                   onChange={(event) => selectQuestion(question.question_id, event.target.checked)}/>
                                            <label htmlFor={`assignment-question-${question.question_id}`}>
                                                <span
                                                    className="hint">{question.question_id} · {question.category}</span><br/>{question.question}
                                            </label>
                                        </div>
                                    ))}
                                    <p className="hint">Selected questions: {questionIds.length}</p>
                                </fieldset>
                                <button type="submit" className="primary"
                                        disabled={saving || questions.length === 0}>{saving ? "Creating…" : "Create assignment"}</button>
                            </fieldset>
                        </form>
                    </section>
                </>
            )}
        </>
    );
}
