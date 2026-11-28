import type {FormEvent} from "react";
import {useEffect, useState} from "react";
import {Link} from "react-router-dom";
import {createQuestion} from "./api";
import type {Answer} from "./types";

const answerOptions: Answer[] = ["a", "b", "c", "d"];
const categories = ["Java", "Python", "TypeScript", "React", "General"];

export default function CreateQuestion() {
    const [category, setCategory] = useState("");
    const [question, setQuestion] = useState("");
    const [choices, setChoices] = useState({a: "", b: "", c: "", d: ""});
    const [answer, setAnswer] = useState<Answer | "">("");
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [createdId, setCreatedId] = useState("");

    useEffect(() => {
        if (errors.length > 0) document.getElementById("question-errors")?.focus();
    }, [errors]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;

        const missingFields = [
            {label: "Category", value: category},
            {label: "Question", value: question},
            ...answerOptions.map((option) => ({label: `Choice ${option.toUpperCase()}`, value: choices[option]}))
        ].filter((field) => !field.value.trim()).map((field) => `${field.label} is required.`);

        if (!answer) missingFields.push("Select the correct answer.");
        setErrors(missingFields);
        setCreatedId("");
        if (missingFields.length > 0 || !answer) return;

        setSaving(true);
        try {
            const created = await createQuestion({
                category: category.trim(),
                question: question.trim(),
                choice: {
                    a: choices.a.trim(), b: choices.b.trim(),
                    c: choices.c.trim(), d: choices.d.trim()
                },
                answer
            });
            setCreatedId(created.question_id);
            setCategory("");
            setQuestion("");
            setChoices({a: "", b: "", c: "", d: ""});
            setAnswer("");
        } catch (error: unknown) {
            setErrors([error instanceof Error ? error.message : "Could not create question. Try again."]);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <h1>Create question</h1>
            <p className="intro">Add a question to your bank. All fields are required. New questions are active by
                default.</p>
            {errors.length > 0 && (
                <div id="question-errors" role="alert" className="error" tabIndex={-1}>
                    <h2>There is a problem</h2>
                    <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
                </div>
            )}
            <p role="status" className="notice">
                {createdId && <>Question {createdId} was created. <Link to="/questions">View question bank</Link></>}
            </p>
            <form className="question-form" noValidate onSubmit={(event) => void handleSubmit(event)}>
                <fieldset disabled={saving}>
                    <legend className="visually-hidden">Question details</legend>
                    <div className="form-field">
                        <label htmlFor="new-category">Category</label>
                        <select id="new-category" value={category} onChange={(event) => setCategory(event.target.value)}
                                required>
                            <option value="">Select a category</option>
                            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                    </div>
                    <div className="form-field">
                        <label htmlFor="question-text">Question</label>
                        <textarea id="question-text" rows={3} value={question}
                                  onChange={(event) => setQuestion(event.target.value)} required/>
                    </div>
                    <fieldset className="form-group">
                        <legend>Choices</legend>
                        {answerOptions.map((option) => (
                            <div className="form-field" key={option}>
                                <label htmlFor={`choice-${option}`}>Choice {option.toUpperCase()}</label>
                                <input id={`choice-${option}`} type="text" value={choices[option]}
                                       onChange={(event) => setChoices((current) => ({
                                           ...current,
                                           [option]: event.target.value
                                       }))} required/>
                            </div>
                        ))}
                    </fieldset>
                    <fieldset className="form-group">
                        <legend>Correct answer</legend>
                        {answerOptions.map((option) => (
                            <div className="radio-option" key={option}>
                                <input id={`answer-${option}`} type="radio" name="answer" value={option}
                                       checked={answer === option} onChange={() => setAnswer(option)} required/>
                                <label htmlFor={`answer-${option}`}>Choice {option.toUpperCase()}</label>
                            </div>
                        ))}
                    </fieldset>
                    <div className="actions">
                        <button type="submit" className="primary"
                                disabled={saving}>{saving ? "Creating…" : "Create question"}</button>
                        <Link to="/questions">Cancel</Link>
                    </div>
                </fieldset>
            </form>
        </>
    );
}
