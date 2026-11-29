import {NavLink} from "react-router-dom";

export default function Navbar() {
    return (
        <nav className="site-nav" aria-label="Main navigation">
            <div className="container">
                <NavLink to="/" end>Dashboard</NavLink>
                <NavLink to="/questions" end>Question bank</NavLink>
                <NavLink to="/questions/new">Create question</NavLink>
                <NavLink to="/assignments">Assignments</NavLink>
                <NavLink to="/allocations">Allocate assignment</NavLink>
                <NavLink to="/candidate-results">Candidate assignments</NavLink>
            </div>
        </nav>
    );
}
