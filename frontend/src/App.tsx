import {Link, Route, Routes, useMatch} from "react-router-dom";
import Navbar from "./Navbar";
import Dashboard from "./Dashboard";
import QuestionBank from "./QuestionBank";
import CreateQuestion from "./CreateQuestion";
import Assignments from "./Assignments";
import TakeQuiz from "./TakeQuiz";
import Allocations from "./Allocations";
import CandidateResults from "./CandidateResults";
import CandidateResultReview from "./CandidateResultReview";

export default function App() {
    const candidatePage = useMatch("/assignments/:id/run");
    return (
        <>
            <a className="skip-link" href="#main-content">Skip to main content</a>
            <header className="site-header">
                <div className="container">{candidatePage ? <span className="brand">Assignments</span> :
                    <Link className="brand" to="/">Assignments</Link>}</div>
            </header>
            {!candidatePage && <Navbar/>}
            <main id="main-content" className="container">
                <Routes>
                    <Route path="/" element={<Dashboard/>}/>
                    <Route path="/questions" element={<QuestionBank/>}/>
                    <Route path="/questions/new" element={<CreateQuestion/>}/>
                    <Route path="/assignments" element={<Assignments/>}/>
                    <Route path="/allocations" element={<Allocations/>}/>
                    <Route path="/candidate-results" element={<CandidateResults/>}/>
                    <Route path="/candidate-results/:attemptId" element={<CandidateResultReview/>}/>
                    <Route path="/assignments/:id/run" element={<TakeQuiz/>}/>
                    <Route path="*" element={<><h1>Page not found</h1><Link to="/">Return to dashboard</Link></>}/>
                </Routes>
            </main>
        </>
    );
}
