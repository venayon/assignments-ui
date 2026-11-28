const database = db.getSiblingDB("assignments");

database.questions.deleteMany({});
database.assignment.deleteMany({});
database.candidate_results.deleteMany({});

database.questions.insertMany([
    {
        question_id: "Q-001",
        category: "TypeScript",
        active: true,
        created_dated: new Date(),
        question: "Which TypeScript keyword makes every property in a type optional?",
        choice: {
            a: "Required",
            b: "Partial",
            c: "Readonly",
            d: "Record"
        },
        answer: "b"
    },
    {
        question_id: "Q-002",
        category: "React",
        active: true,
        created_dated: new Date(),
        question: "Which React hook adds state to a function component?",
        choice: {
            a: "useEffect",
            b: "useContext",
            c: "useState",
            d: "useMemo"
        },
        answer: "c"
    },
    {
        question_id: "Q-003",
        category: "General",
        active: false,
        created_dated: new Date(),
        question: "Which HTTP method is commonly used to create a resource?",
        choice: {
            a: "GET",
            b: "POST",
            c: "DELETE",
            d: "HEAD"
        },
        answer: "b"
    }
]);

database.assignment.insertMany([
    {
        assignmentId: "ASN-001",
        assignmentName: "TypeScript Fundamentals",
        level: "Beginner",
        questionIds: ["Q-001", "Q-002"]
    }
]);
