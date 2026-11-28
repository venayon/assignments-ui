import {Link, Route, Routes} from "react-router-dom";
import Navbar from "./Navbar";
import Dashboard from "./Dashboard";
import QuestionBank from "./QuestionBank";
import CreateQuestion from "./CreateQuestion";
import Assignments from "./Assignments";

export default function App() {
    return (
        <>
            <a className="skip-link" href="#main-content">Skip to main content</a>
            <header className="site-header">
                <div className="container"><Link className="brand" to="/">Assignments</Link></div>
            </header>
            <Navbar/>
            <main id="main-content" className="container">
                <Routes>
                    <Route path="/" element={<Dashboard/>}/>
                    <Route path="/questions" element={<QuestionBank/>}/>
                    <Route path="/questions/new" element={<CreateQuestion/>}/>
                    <Route path="/assignments" element={<Assignments/>}/>
                    <Route path="/assignments/:id/run"
                           element={<><h1>Quiz not available yet</h1><p>This assignment is saved. Taking quizzes will be
                               available soon.</p><Link to="/assignments">Return to assignments</Link></>}/>
                    <Route path="*" element={<><h1>Page not found</h1><Link to="/">Return to dashboard</Link></>}/>
                </Routes>
            </main>
        </>
    );
}
