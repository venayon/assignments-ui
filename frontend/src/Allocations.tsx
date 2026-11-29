import {useEffect, useState} from "react";
import type {FormEvent} from "react";
import {Link} from "react-router-dom";
import {createAllocation, getAllocations, getAssignments} from "./api";
import type {Allocation, Assignment} from "./types";

function dateText(value: string) {
    return value.slice(0, 10).split("-").reverse().join("-");
}

function today(): string {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/London",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());
    const part = (name: string) => parts.find((item) => item.type === name)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
}

export default function Allocations() {
    const [allocations, setAllocations] = useState<Allocation[]>([]);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [assignmentId, setAssignmentId] = useState("");
    const [email, setEmail] = useState("");
    const [expires, setExpires] = useState("");
    const [sendmail, setSendmail] = useState<boolean | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                const [saved, available] = await Promise.all([getAllocations(controller.signal), getAssignments(controller.signal)]);
                if (!controller.signal.aborted) {
                    setAllocations(saved);
                    setAssignments(available);
                }
            } catch (error: unknown) {
                if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not load allocations");
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        void load();
        return () => controller.abort();
    }, []);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;
        if (!assignmentId || !email.trim() || !expires || sendmail === null) {
            setError("Select an assignment, enter an email and expiry date, and select Yes or No for Send mail.");
            return;
        }
        setSaving(true);
        setError("");
        setNotice("");
        try {
            const saved = await createAllocation({assignmentId, email: email.trim().toLowerCase(), expires, sendmail});
            setAllocations((current) => [saved, ...current]);
            setNotice(`Allocation saved for ${saved.email}. No email was sent. Copy its candidate link below.`);
            setAssignmentId("");
            setEmail("");
            setExpires("");
            setSendmail(null);
        } catch (error: unknown) {
            setError(error instanceof Error ? error.message : "Could not create allocation");
        } finally {
            setSaving(false);
        }
    }

    return <>
        <h1>Allocate assignment</h1>
        <p className="intro">Assign a quiz to a candidate’s email address and set its expiry date.</p>
        <p className="hint">Email sending is not configured. The Yes/No preference is saved; copy and email the
            candidate link manually.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="notice" role="status">{notice}</p>
        {loading ? <p>Loading allocations…</p> : <>
            {assignments.length === 0 ?
                <p><Link to="/assignments">Create an assignment</Link> before allocating it.</p> :
                <form className="assignment-form" aria-label="Allocate assignment"
                      onSubmit={(event) => void submit(event)}>
                    <fieldset disabled={saving}>
                        <legend className="visually-hidden">Allocation details</legend>
                        <div className="form-field"><label htmlFor="allocate-assignment">Assignment</label>
                            <select id="allocate-assignment" value={assignmentId}
                                    onChange={(event) => setAssignmentId(event.target.value)} required>
                                <option value="">Select an assignment</option>
                                {assignments.map((assignment) => <option value={assignment.assignmentId}
                                                                         key={assignment.assignmentId}>{assignment.assignmentName} ({assignment.assignmentId})</option>)}
                            </select></div>
                        <div className="form-field"><label htmlFor="allocate-email">Email</label>
                            <input id="allocate-email" type="email" value={email}
                                   onChange={(event) => setEmail(event.target.value)} required/></div>
                        <div className="form-field"><label htmlFor="allocate-expires">Expires (dd-mm-yyyy)</label>
                            <input id="allocate-expires" type="date" lang="en-GB" min={today()} value={expires}
                                   onChange={(event) => setExpires(event.target.value)} required/>
                            {expires && <p className="hint">Selected expiry: {dateText(expires)}</p>}</div>
                        <fieldset className="form-group">
                            <legend>Send mail</legend>
                            {[true, false].map((value) => <div className="checkbox-option" key={String(value)}>
                                <input id={`mail-${value}`} type="checkbox" checked={sendmail === value}
                                       onChange={(event) => setSendmail(event.target.checked ? value : null)}/>
                                <label htmlFor={`mail-${value}`}>{value ? "Yes" : "No"}</label>
                            </div>)}</fieldset>
                        <button className="primary" type="submit"
                                disabled={saving}>{saving ? "Saving…" : "Save allocation"}</button>
                    </fieldset>
                </form>}
            <section className="next-step" aria-labelledby="allocation-list"><h2 id="allocation-list">Saved
                allocations</h2>
                {allocations.length === 0 ? <p>No allocations yet.</p> :
                    <div className="table-scroll" role="region" aria-label="Allocation list" tabIndex={0}>
                        <table>
                            <thead>
                            <tr>
                                <th scope="col">Assignment</th>
                                <th scope="col">Email</th>
                                <th scope="col">Expires</th>
                                <th scope="col">Send mail</th>
                                <th scope="col">Candidate link</th>
                            </tr>
                            </thead>
                            <tbody>{allocations.map((allocation) => <tr key={allocation.allocationId}>
                                <th scope="row">{allocation.assignmentName}</th>
                                <td>{allocation.email}</td>
                                <td>{dateText(allocation.expires)}</td>
                                <td>{allocation.sendmail ? "Yes" : "No"}</td>
                                <td><input className="share-link" type="text" readOnly
                                           aria-label={`Candidate link for ${allocation.email}`}
                                           value={`${window.location.origin}/assignments/${encodeURIComponent(allocation.assignmentId)}/run?allocation=${encodeURIComponent(allocation.allocationId)}`}
                                           onFocus={(event) => event.currentTarget.select()}/></td>
                            </tr>)}</tbody>
                        </table>
                    </div>}
            </section>
        </>}
    </>;
}
