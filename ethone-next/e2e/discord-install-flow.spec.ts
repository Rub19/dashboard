import { test, expect } from "@playwright/test";

test.describe("Discord Bot Install Flow", () => {
  test("shows installation screen for an uninstalled guild on /discord and allows skip", async ({ page }) => {
    const mockGuilds = [
      {
        id: "mock-uninstalled-1",
        name: "Serveur Test Sans Bot",
        iconUrl: "",
        owner: true,
        permissions: "8",
      },
    ];

    await page.addInitScript((guilds) => {
      localStorage.setItem("ethone:discord:guilds", JSON.stringify(guilds));
      localStorage.setItem("ethone:connected:discord", "true");
      localStorage.setItem("ethone:token:discord", "mock-token");
      localStorage.setItem("ethone:discord:bot_guild_ids", JSON.stringify([]));
    }, mockGuilds);

    await page.goto("/discord", { waitUntil: "domcontentloaded" });

    await page.getByRole("button", { name: "Reject all" }).click();
    await page.getByRole("button", { name: "Passer", exact: true }).click();
    await page.getByRole("button", { name: /Serveur Test Sans Bot/ }).click();

    await expect(page.locator("text=Installer Etho sur Serveur Test Sans Bot")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Ajoute Etho au serveur")).toBeVisible();
    await expect(page.locator("text=Place son rôle tout en haut")).toBeVisible();
    await expect(page.locator("text=Reviens ici")).toBeVisible();
    await expect(page.locator("button:has-text('Vérifier')")).toBeVisible();

    const skipButton = page.locator("button:has-text('Passer l\\'attente')");
    await expect(skipButton).toBeVisible();
    await skipButton.click();

    await expect(page.locator("text=Installer Etho sur Serveur Test Sans Bot")).toBeHidden();
    await expect(page.getByText("Serveur Test Sans Bot").first()).toBeVisible();
  });
});
