import type {FormEvent} from "react";
import {useEffect, useState} from "react";
import {useParams, useSearchParams} from "react-router-dom";
import {closeQuiz, getAttempt, getQuiz, saveQuizAnswer, startQuiz, submitQuiz} from "./api";
import QuizReview from "./QuizReview";
import type {Answer, QuizAttempt, QuizInfo} from "./types";

const options: Answer[] = ["a", "b", "c", "d"];

export default function TakeQuiz() {
    const {id} = useParams();
    const [search, setSearch] = useSearchParams();
    const attemptId = search.get("attempt");
    const allocationId = search.get("allocation") || undefined;
    const [info, setInfo] = useState<QuizInfo | null>(null);
    const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
    const [candidateid, setCandidateid] = useState("");
    const [answers, setAnswers] = useState<Record<string, Answer>>({});
    const [step, setStep] = useState(0);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [closedView, setClosedView] = useState(false);
    const [saveNotice, setSaveNotice] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError("");
        setStep(0);
        setAnswers({});
        setClosedView(false);
        setSaveNotice("");

        async function load() {
            try {
                if (!id) throw new Error("Assignment not found");
                if (attemptId) {
                    const saved = await getAttempt(attemptId, controller.signal);
                    if (saved.assignmentId !== id) throw new Error("This result belongs to a different assignment");
                    if (!controller.signal.aborted) {
                        setInfo(saved);
                        setAttempt(saved);
                        setAnswers(Object.fromEntries(saved.questions.filter((question) => question.answer_selected).map((question) => [question.question_id, question.answer_selected!])));
                    }
                } else {
                    const quiz = await getQuiz(id, controller.signal, allocationId);
                    if (!controller.signal.aborted) {
                        if (quiz.assignmentId !== id) throw new Error("This allocation belongs to a different assignment");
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
    }, [id, attemptId, allocationId]);

    useEffect(() => {
        if (error) document.getElementById("quiz-errors")?.focus();
    }, [error]);

    async function begin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || !id) return;
        if (!allocationId && !candidateid.trim()) {
            setError("Candidate ID is required.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            const saved = await startQuiz(id, candidateid.trim(), allocationId);
            setAttempt(saved);
            setSearch({attempt: saved.attemptId, ...(allocationId ? {allocation: allocationId} : {})});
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

    useEffect(() => {
        const savedId = attempt?.attemptId;
        if (!savedId || attempt.submittedAt) return;
        const persistClose = () => {
            navigator.sendBeacon(`/api/attempts/${encodeURIComponent(savedId)}/close`);
        };
        window.addEventListener("pagehide", persistClose);
        return () => {
            window.removeEventListener("pagehide", persistClose);
            persistClose();
        };
    }, [attempt?.attemptId, attempt?.submittedAt]);

    async function choose(option: Answer) {
        if (!attempt || busy) return;
        const question = attempt.questions[step];
        const previous = answers[question.question_id];
        setAnswers((current) => ({...current, [question.question_id]: option}));
        setBusy(true);
        setError("");
        setSaveNotice("");
        try {
            const saved = await saveQuizAnswer(attempt.attemptId, question.question_id, option);
            setAttempt(saved);
            setSaveNotice("Answer saved.");
        } catch (error: unknown) {
            setAnswers((current) => {
                const restored = {...current};
                if (previous) restored[question.question_id] = previous;
                else delete restored[question.question_id];
                return restored;
            });
            setError(error instanceof Error ? error.message : "Could not save the answer. Try again.");
        } finally {
            setBusy(false);
        }
    }

    async function saveAndClose() {
        if (!attempt || busy) return;
        setBusy(true);
        setError("");
        try {
            setAttempt(await closeQuiz(attempt.attemptId));
            setClosedView(true);
        } catch (error: unknown) {
            setError(error instanceof Error ? error.message : "Could not save progress");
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
                            {info.allocationId ?
                                <p>Email: <strong>{info.email}</strong><br/>Expires: {info.expires?.slice(0, 10).split("-").reverse().join("-")}
                                </p> : <>
                                    <label htmlFor="candidate-id">Candidate ID</label>
                                    <input id="candidate-id" type="text" value={candidateid}
                                           onChange={(event) => setCandidateid(event.target.value)} required/></>}
                        </div>
                        <p>Answer every question. After submission, your score and answer review are final and
                            read-only.</p>
                        <button className="primary" type="submit"
                                disabled={busy}>{busy ? "Starting…" : "Start quiz"}</button>
                    </fieldset>
                </form>
            )}
            {attempt?.submittedAt ? (
                <QuizReview attempt={attempt}/>
            ) : closedView ? (
                <section aria-label="Saved progress"><h2>Progress saved</h2>
                    <p>Your entire assignment and selected answers have been saved. You can close this window.</p>
                    <button type="button" onClick={() => setClosedView(false)}>Resume quiz</button>
                </section>
            ) : attempt && current && (
                <form className="question-form" aria-label="Answer quiz" noValidate
                      onSubmit={(event) => void finish(event)}>
                    <p className="hint">Candidate: {attempt.candidateid}</p>
                    <h2>Question {step + 1} of {attempt.questions.length}</h2>
                    <fieldset disabled={busy}>
                        <legend>{current.question}</legend>
                        {options.map((option) => <div className="radio-option" key={`${current.question_id}-${option}`}>
                            <input id={`quiz-${option}`} type="radio" name="quiz-answer"
                                   checked={answers[current.question_id] === option}
                                   onChange={() => void choose(option)}/>
                            <label htmlFor={`quiz-${option}`}>{option.toUpperCase()}. {current.choice[option]}</label>
                        </div>)}
                        <p className="hint" role="status">{busy ? "Saving…" : saveNotice}</p>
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
                            <button type="button" onClick={() => void saveAndClose()}>Save and close</button>
                        </div>
                    </fieldset>
                </form>
            )}
        </>
    );
}
