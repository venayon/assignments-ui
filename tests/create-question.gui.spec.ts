import type {Page} from "@playwright/test";
import {expect, test} from "@playwright/test";

async function fillQuestion(page: Page) {
    await page.getByRole("combobox", {name: "Category", exact: true}).selectOption("React");
    await page.getByRole("textbox", {name: "Question", exact: true}).fill(" Which hook adds component state? ");
    for (const [choice, text] of [
        ["A", "useEffect"], ["B", "useState"], ["C", "useMemo"], ["D", "useContext"]
    ]) {
        await page.getByRole("textbox", {name: `Choice ${choice}`, exact: true}).fill(` ${text} `);
    }
}

test.describe("create question", () => {
    let createdQuestions: Promise<{ question_id: string }>[];

    test.beforeEach(async ({page}) => {
        createdQuestions = [];
        page.on("response", (response) => {
            if (response.request().method() === "POST" &&
                new URL(response.url()).pathname === "/api/questions" && response.status() === 201) {
                createdQuestions.push(response.json());
            }
        });
        await page.goto("/questions/new");
    });

    test.afterEach(async ({request}) => {
        for (const pendingQuestion of createdQuestions) {
            const question = await pendingQuestion;
            const deleted = await request.delete(`/api/questions/${question.question_id}`);
            expect(deleted.status()).toBe(204);
        }
    });

    test("offers exactly five categories with one selection and no question ID input", async ({page}) => {
        await expect(page.getByRole("textbox", {name: "Question ID", exact: true})).toHaveCount(0);
        const category = page.getByRole("combobox", {name: "Category", exact: true});
        await expect(category.locator("option")).toHaveText([
            "Select a category", "Java", "Python", "TypeScript", "React", "General"
        ]);
        await expect(category).not.toHaveAttribute("multiple");
        await category.selectOption("Java");
        await category.selectOption("Python");
        await expect(category).toHaveValue("Python");
        await expect(category.locator("option:checked")).toHaveText("Python");
    });

    test("validates empty and whitespace-only fields before sending a request", async ({page}) => {
        let submissions = 0;
        page.on("request", (request) => {
            if (request.method() === "POST" && new URL(request.url()).pathname === "/api/questions") submissions++;
        });

        for (const value of ["", "   "]) {
            for (const label of ["Question", "Choice A", "Choice B", "Choice C", "Choice D"]) {
                await page.getByRole("textbox", {name: label, exact: true}).fill(value);
            }
            await page.getByRole("button", {name: "Create question", exact: true}).click();
            await expect(page.getByRole("alert").getByRole("listitem")).toHaveCount(7);
            await expect(page.getByRole("alert")).toBeFocused();
            await expect(page.getByRole("alert")).toContainText("Category is required.");
            await expect(page.getByRole("alert")).toContainText("Select the correct answer.");
        }
        expect(submissions).toBe(0);
    });

    test("requires a correct answer and allows only one radio selection", async ({page}) => {
        await fillQuestion(page);
        await page.getByRole("button", {name: "Create question", exact: true}).click();
        await expect(page.getByRole("alert").getByRole("listitem")).toHaveCount(1);
        await expect(page.getByRole("alert")).toContainText("Select the correct answer.");
        expect(createdQuestions).toHaveLength(0);

        await page.getByRole("radio", {name: "Choice A", exact: true}).check();
        await page.getByRole("radio", {name: "Choice B", exact: true}).check();
        await expect(page.getByRole("radio", {name: "Choice A", exact: true})).not.toBeChecked();
        await expect(page.getByRole("radio", {name: "Choice B", exact: true})).toBeChecked();
    });

    test("creates a trimmed active question with an automatic ID and displays it in the question bank", async ({
                                                                                                                   page,
                                                                                                                   request
                                                                                                               }) => {
        await page.goto("/questions");
        await page.getByRole("main").getByRole("link", {name: "Create question", exact: true}).click();
        await expect(page).toHaveURL(/\/questions\/new$/);
        await fillQuestion(page);
        await page.getByRole("radio", {name: "Choice B", exact: true}).check();
        const createdResponse = page.waitForResponse((response) =>
            response.request().method() === "POST" && new URL(response.url()).pathname === "/api/questions"
        );
        await page.getByRole("button", {name: "Create question", exact: true}).click();
        const response = await createdResponse;
        expect(response.status()).toBe(201);
        const created: { question_id: string } = await response.json();
        expect(response.request().postDataJSON()).not.toHaveProperty("question_id");
        expect(created.question_id).toMatch(/^Q-[0-9a-f-]{36}$/);
        await expect(page.getByRole("status")).toContainText(`Question ${created.question_id} was created.`);
        const saved = await request.get(`/api/questions/${created.question_id}`);
        expect(saved.status()).toBe(200);
        expect(await saved.json()).toMatchObject({
            question_id: created.question_id,
            category: "React",
            question: "Which hook adds component state?",
            choice: {a: "useEffect", b: "useState", c: "useMemo", d: "useContext"},
            answer: "b",
            active: true,
            created_dated: expect.any(String)
        });
        await expect(page.getByRole("combobox", {name: "Category", exact: true})).toHaveValue("");
        for (const input of await page.getByRole("textbox").all()) await expect(input).toHaveValue("");
        for (const radio of await page.getByRole("radio").all()) await expect(radio).not.toBeChecked();
        await page.getByRole("link", {name: "View question bank", exact: true}).click();
        await page.getByLabel("Filter by category").selectOption("React");
        const next = page.getByRole("navigation", {name: "Question pagination"}).getByRole("button", {
            name: "Next",
            exact: true
        });
        while (await page.getByRole("rowheader", {
            name: created.question_id,
            exact: true
        }).count() === 0 && await next.isEnabled()) {
            await next.click();
        }
        const row = page.getByRole("row").filter({
            has: page.getByRole("rowheader", {
                name: created.question_id,
                exact: true
            })
        });
        await expect(row.getByRole("cell", {name: "Active", exact: true})).toBeVisible();
        await expect(row).toContainText("Which hook adds component state?");
        await page.reload();
        await page.getByLabel("Filter by category").selectOption("React");
        while (await page.getByRole("rowheader", {
            name: created.question_id,
            exact: true
        }).count() === 0 && await next.isEnabled()) {
            await next.click();
        }
        await expect(row).toBeVisible();
    });

    test("assigns different IDs to consecutive question creations", async ({page}) => {
        const ids: string[] = [];
        for (let index = 0; index < 2; index++) {
            await fillQuestion(page);
            await page.getByRole("radio", {name: "Choice B", exact: true}).check();
            const createdResponse = page.waitForResponse((response) =>
                response.request().method() === "POST" && new URL(response.url()).pathname === "/api/questions"
            );
            await page.getByRole("button", {name: "Create question", exact: true}).click();
            const response = await createdResponse;
            expect(response.status()).toBe(201);
            const created: { question_id: string } = await response.json();
            ids.push(created.question_id);
            await expect(page.getByRole("status")).toContainText(`Question ${created.question_id} was created.`);
        }
        expect(ids[0]).not.toBe(ids[1]);
    });

    test("disables the form while saving and allows retry after a server error", async ({page}) => {
        let releaseRequest = () => {
        };
        const pendingRequest = new Promise<void>((resolve) => {
            releaseRequest = resolve;
        });
        await page.route("**/api/questions", async (route) => {
            await pendingRequest;
            await route.fulfill({status: 503, json: {error: "Service unavailable. Try again."}});
        });
        await fillQuestion(page);
        await page.getByRole("radio", {name: "Choice B", exact: true}).check();
        await page.getByRole("button", {name: "Create question", exact: true}).click();
        try {
            await expect(page.getByRole("button", {name: "Creating…", exact: true})).toBeDisabled();
            await expect(page.getByRole("combobox", {name: "Category", exact: true})).toBeDisabled();
        } finally {
            releaseRequest();
        }
        await expect(page.getByRole("alert")).toContainText("Service unavailable. Try again.");
        await expect(page.getByRole("textbox", {name: "Choice B", exact: true})).toHaveValue(" useState ");
        await expect(page.getByRole("radio", {name: "Choice B", exact: true})).toBeChecked();
        await expect(page.getByRole("combobox", {name: "Category", exact: true})).toHaveValue("React");
        await expect(page.getByRole("button", {name: "Create question", exact: true})).toBeEnabled();
        await page.unroute("**/api/questions");
        await page.getByRole("button", {name: "Create question", exact: true}).click();
        await expect(page.getByRole("status")).toContainText(/^Question Q-[0-9a-f-]{36} was created\./);
    });
});
