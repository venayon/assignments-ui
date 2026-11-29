# Candidate Assessment App

A web app for preparing multiple-choice assessments, assigning them to candidates, and reviewing their results.
Business users can manage assessments and monitor progress. Interviewers can review saved answers and scores to
support interview discussions.

## Main use cases

| Use case | What you can do |
| --- | --- |
| Maintain a question bank | Create questions in Java, Python, TypeScript, React or General, with four choices and one correct answer. Filter by category, activate or deactivate questions, and delete unused questions. |
| Prepare an assessment | Create an assignment with a unique ID, a name, and a Beginner, Intermediate or Advanced level. Select its questions from the active question bank. |
| Invite a candidate | Select an assignment, enter the candidate's email and an expiry date, and save the allocation. Copy the candidate-specific link and email it manually. |
| Complete an assessment | Candidates open their link and answer questions. Each answer is saved automatically. They can save and close, then resume the same attempt before the allocation expires. |
| Review candidate results | Open **Candidate assignments**, filter by assignment name, and select a row or candidate link. Review the original questions, choices, selected answers, correct answers and score. |
| Monitor activity | Use the dashboard to view question, active question, assignment and completed submission totals. |

The question bank and candidate results tables offer 10, 25 or 50 rows per page, with **Previous** and **Next** controls.

## Understanding results

- **In progress:** the candidate has started but has not submitted.
- **Closed:** progress is saved and the attempt can be resumed before expiry.
- **Submitted:** the assessment is final and its result is read-only. The pass mark is **80%**.
- **Attempt:** the sequence number assigned when a candidate starts a new attempt for an assignment.
- **Attempt count:** all currently stored attempts for that candidate and assignment, including unfinished and closed
  attempts. Email addresses are grouped regardless of letter case. Resuming an existing attempt does not add an attempt.

## Example interview use case

An interviewer creates a Beginner Java assessment and allocates it to a candidate. They manually send the saved
candidate link. The candidate completes the quiz and submits it. The interviewer opens the saved result, reviews
incorrect answers, and uses those topics for follow-up questions during the interview.

## Current service notes

- **Send mail** records a preference only; the app does not send emails.
- An allocation remains valid through its selected expiry day in the **Europe/London** time zone.
- Remote candidates need an app address they can reach; a `localhost` link only works on the computer hosting the app.
- Sign-in and role-based permissions are not implemented. Hiding management navigation on candidate pages does not
  restrict access to management pages.
