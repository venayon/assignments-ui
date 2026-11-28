import {expect, test} from "@playwright/test";

test("health endpoint reports the backend and MongoDB status", async ({request}) => {
    const response = await request.get("/api/health");

    expect(response.ok()).toBeTruthy();
    await expect(response.json()).resolves.toEqual({
        status: "ok",
        mongodb: "connected"
    });
});
