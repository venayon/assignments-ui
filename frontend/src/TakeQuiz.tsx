import type {FormEvent} from "react";
import {useEffect, useState} from "react";
import {useParams, useSearchParams} from "react-router-dom";
import {getAttempt, getQuiz, startQuiz, submitQuiz} from "./api";
import type {Answer, QuizAttempt, QuizInfo} from "./types";

const options: Answer[] = ["a", "b", "c", "d"];

export default function TakeQuiz() {
    const {id} = useParams();
    const [search, setSearch] = useSearchParams();
    const attemptId = search.get("attempt");
    const [info, setInfo] = useState<QuizInfo | null>(null);
    const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
    const [candidateid, setCandidateid] = useState("");
    const [answers, setAnswers] = useState<Record<string, Answer>>({});
    const [step, setStep] = useState(0);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError("");
        setStep(0);
        setAnswers({});

        async function load() {
            try {
                if (!id) throw new Error("Assignment not found");
                if (attemptId) {
                    const saved = await getAttempt(attemptId, controller.signal);
                    if (saved.assignmentId !== id) throw new Error("This result belongs to a different assignment");
                    if (!controller.signal.aborted) {
                        setInfo(saved);
                        setAttempt(saved);
                    }
                } else {
                    const quiz = await getQuiz(id, controller.signal);
                    if (!controller.signal.aborted) {
                        setInfo(quiz);
                        setAttempt(null);
                    }
                }
            } catch (error: unknown) {
                if (!controller.signal.aborted) {
                    setInfo(null);
                    setAttempt(null);
                    setError(error instanceof Error ? error.message : "Could not load quiz");
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        void load();
        return () => controller.abort();
    }, [id, attemptId]);

    useEffect(() => {
        if (error) document.getElementById("quiz-errors")?.focus();
    }, [error]);

    async function begin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || !id) return;
        if (!candidateid.trim()) {
            setError("Candidate ID is required.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            const saved = await startQuiz(id, candidateid.trim());
            setAttempt(saved);
            setSearch({attempt: saved.attemptId});
        } catch (error: unknown) {
            setError(error instanceof Error ? error.message : "Could not start quiz. Try again.");
        } finally {
            setBusy(false);
        }
    }

    async function finish(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || !attempt) return;
        if (attempt.questions.some((question) => !answers[question.question_id])) {
            setError("Select an answer for every question before submitting.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            const saved = await submitQuiz(attempt.attemptId, attempt.questions.map((question) => ({
                question_id: question.question_id, answer_selected: answers[question.question_id]
            })));
            setAttempt(saved);
        } catch (error: unknown) {
            setError(error instanceof Error ? error.message : "Could not submit quiz. Try again.");
        } finally {
            setBusy(false);
        }
    }

    if (loading) return <p role="status">Loading quiz…</p>;
    const current = attempt?.questions[step];
    return (
        <>
            <h1>{info?.assignmentName ?? "Quiz unavailable"}</h1>
            {info && <p className="intro">{info.level} · {info.totalQuestions} questions · Pass
                mark: {info.passPercent}%</p>}
            {error && <p id="quiz-errors" role="alert" className="error" tabIndex={-1}>{error}</p>}
            {info && !attempt && (
                <form className="question-form" aria-label="Start quiz" noValidate
                      onSubmit={(event) => void begin(event)}>
                    <fieldset disabled={busy}>
                        <legend>Start quiz</legend>
                        <div className="form-field">
                            <label htmlFor="candidate-id">Candidate ID</label>
                            <input id="candidate-id" type="text" value={candidateid}
                                   onChange={(event) => setCandidateid(event.target.value)} required/>
                        </div>
                        <p>Answer every question. After submission, your score and answer review are final and
                            read-only.</p>
                        <button className="primary" type="submit"
                                disabled={busy}>{busy ? "Starting…" : "Start quiz"}</button>
                    </fieldset>
                </form>
            )}
            {attempt?.submittedAt ? (
                <>
                    <section className="result-summary" aria-label="Quiz result">
                        <h2>{attempt.passed ? "Passed" : "Failed"}</h2>
                        <p className="score">Score: {attempt.scorePercent}%</p>
                        <p>{attempt.correctAnswers} of {attempt.totalQuestions} answers correct. Pass
                            mark: {attempt.passPercent}%.</p>
                        <p>Candidate: {attempt.candidateid}</p>
                        <p className="hint">Attempt: {attempt.attemptId}<br/>Submitted: {new Date(attempt.submittedAt).toLocaleString("en-GB")}
                        </p>
                    </section>
                    <h2>Answer review</h2>
                    <p>Your results are read-only. Save this page’s link to return to them.</p>
                    {attempt.questions.map((question, index) => (
                        <section className="answer-review" key={question.question_id}
                                 aria-label={`Review question ${index + 1}`}>
                            <h3>{index + 1}. {question.question}</h3>
                            <p><span
                                className={`tag ${question.result ? "active-tag" : "inactive-tag"}`}>{question.result ? "Correct" : "Wrong"}</span>
                            </p>
                            <ul className="review-choices">
                                {options.map((option) => <li key={option}>
                                    <strong>{option.toUpperCase()}.</strong> {question.choice[option]}
                                    {question.answer_selected === option && <strong> — Your answer</strong>}
                                    {question.answer === option && <strong> — Correct answer</strong>}
                                </li>)}
                            </ul>
                        </section>
                    ))}
                </>
            ) : attempt && current && (
                <form className="question-form" aria-label="Answer quiz" noValidate
                      onSubmit={(event) => void finish(event)}>
                    <p className="hint">Candidate: {attempt.candidateid}</p>
                    <h2>Question {step + 1} of {attempt.questions.length}</h2>
                    <fieldset disabled={busy}>
                        <legend>{current.question}</legend>
                        {options.map((option) => <div className="radio-option" key={`${current.question_id}-${option}`}>
                            <input id={`quiz-${option}`} type="radio" name="quiz-answer"
                                   checked={answers[current.question_id] === option} onChange={() => {
                                setAnswers((previous) => ({...previous, [current.question_id]: option}));
                                setError("");
                            }}/>
                            <label htmlFor={`quiz-${option}`}>{option.toUpperCase()}. {current.choice[option]}</label>
                        </div>)}
                        <div className="actions quiz-actions">
                            {step > 0 && <button type="button" onClick={() => {
                                setStep(step - 1);
                                setError("");
                            }}>Previous</button>}
                            {step < attempt.questions.length - 1 ? (
                                <button className="primary" type="button" onClick={() => {
                                    if (!answers[current.question_id]) setError("Select an answer before continuing.");
                                    else {
                                        setStep(step + 1);
                                        setError("");
                                    }
                                }}>Next question</button>
                            ) : <button className="primary" type="submit"
                                        disabled={busy}>{busy ? "Submitting…" : "Submit quiz"}</button>}
                        </div>
                    </fieldset>
                </form>
            )}
        </>
    );
}
