import type {Answer, QuizAttempt} from "./types";

const options: Answer[] = ["a", "b", "c", "d"];

export default function QuizReview({attempt}: { attempt: QuizAttempt }) {
    const submitted = attempt.status === "submitted";
    const correct = attempt.correctAnswers ?? attempt.questions.filter((question) =>
        question.answer_selected && question.answer_selected === question.answer).length;
    const score = attempt.scorePercent ?? Math.round(correct / Math.max(1, attempt.questions.length) * 10000) / 100;
    const timestamp = attempt.submittedAt || attempt.closedAt || attempt.lastSavedAt;
    return <>
        <section className="result-summary" aria-label="Quiz result">
            <h2>{submitted ? attempt.passed ? "Passed" : "Failed" : "Incomplete"}</h2>
            <p className="score">Score: {score}%</p>
            <p>{correct} of {attempt.questions.length} answers correct. Pass mark: {attempt.passPercent}%.</p>
            <p>Candidate: {attempt.candidateid}</p>
            <p>Status: {attempt.status.replace("_", " ")} · Attempt: {attempt.attempt}</p>
            <p className="hint">Attempt ID: {attempt.attemptId}<br/>
                {submitted ? "Submitted" : attempt.closedAt ? "Closed" : "Last saved"}: {new Date(timestamp).toLocaleString("en-GB")}
            </p>
        </section>
        <h2>Answer review</h2>
        {attempt.migrationNote && <p className="hint">{attempt.migrationNote}</p>}
        <p>Your results are read-only. Save this page’s link to return to them.</p>
        {attempt.questions.map((question, index) => {
            const answered = Boolean(question.answer_selected);
            const correctAnswer = question.result ?? (answered && question.answer_selected === question.answer);
            return <section className="answer-review" key={question.question_id}
                            aria-label={`Review question ${index + 1}`}>
                <h3>{index + 1}. {question.question}</h3>
                <p><span className={`tag ${answered && correctAnswer ? "active-tag" : "inactive-tag"}`}>
                    {!answered ? "Not answered" : correctAnswer ? "Correct" : "Wrong"}</span></p>
                <ul className="review-choices">
                    {options.map((option) => <li key={option}>
                        <strong>{option.toUpperCase()}.</strong> {question.choice[option]}
                        {question.answer_selected === option && <strong> — Your answer</strong>}
                        {question.answer === option && <strong> — Correct answer</strong>}
                    </li>)}
                </ul>
            </section>;
        })}
    </>;
}
