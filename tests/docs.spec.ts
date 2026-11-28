import {expect, test} from "@playwright/test";

test("Swagger UI serves the API documentation and OpenAPI specification", async ({
                                                                                     request
                                                                                 }) => {
    const uiResponse = await request.get("/api/docs/");
    expect(uiResponse.ok()).toBeTruthy();
    expect(await uiResponse.text()).toContain("swagger-ui");

    const specResponse = await request.get("/api/openapi.json");
    expect(specResponse.ok()).toBeTruthy();
    const specification = await specResponse.json();
    expect(specification.openapi).toBe("3.0.3");
    expect(specification.paths).toHaveProperty("/api/questions");
    expect(specification.paths).toHaveProperty("/api/results");
});
