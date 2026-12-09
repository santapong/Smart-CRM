import { test, expect, type Page } from "@playwright/test";

type EntryPath = "search-button" | "contacts-shortcut";
type CloseAction = "escape" | "shortcut" | "close-button";

type RestorationCase = {
  name: string;
  entry: EntryPath;
  close: CloseAction;
};

const restorationCases: readonly RestorationCase[] = [
  {
    name: "Search button restores focus after Escape",
    entry: "search-button",
    close: "escape",
  },
  {
    name: "Search button restores focus after clicking X",
    entry: "search-button",
    close: "close-button",
  },
  {
    name: "Ctrl+K from Contacts restores focus after Escape",
    entry: "contacts-shortcut",
    close: "escape",
  },
  {
    name: "Ctrl+K from Contacts restores focus after toggling closed",
    entry: "contacts-shortcut",
    close: "shortcut",
  },
  {
    name: "Ctrl+K from Contacts restores focus after clicking X",
    entry: "contacts-shortcut",
    close: "close-button",
  },
];

const navigationCases: readonly { name: string; entry: EntryPath }[] = [
  {
    name: "Enter opens Alice Anderson after opening Search with the Search button",
    entry: "search-button",
  },
  {
    name: "Enter opens Alice Anderson after opening Search with Ctrl+K from Contacts",
    entry: "contacts-shortcut",
  },
];

test.beforeEach(async ({ page }) => {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill("owner@demo.com");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: /sign in/i }).click();

  await page.waitForURL(/\/dashboard$/);
  await page.waitForLoadState("networkidle");
});

async function openSearch(page: Page, entry: EntryPath) {
  const opener =
    entry === "search-button"
      ? page.getByRole("button", { name: /^Search(?:…|\.\.\.)/ })
      : page.getByRole("link", { name: "Contacts", exact: true });

  await opener.focus();
  await expect(opener).toBeFocused();
  await page.keyboard.press(entry === "search-button" ? "Enter" : "Control+k");

  const dialog = page.getByRole("dialog", { name: "Search", exact: true });
  await expect(dialog).toBeVisible();
  return { opener, dialog };
}

for (const { name, entry, close } of restorationCases) {
  test(name, async ({ page }) => {
    const { opener, dialog } = await openSearch(page, entry);

    if (close === "close-button") {
      await dialog.getByRole("button", { name: "Close", exact: true }).click();
    } else {
      await page.keyboard.press(close === "escape" ? "Escape" : "Control+k");
    }

    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

for (const { name, entry } of navigationCases) {
  test(name, async ({ page }) => {
    const { opener, dialog } = await openSearch(page, entry);
    const contactName = "Alice Anderson";
    const input = dialog.getByPlaceholder(/^Search contacts/);

    await input.fill(contactName);
    await expect(dialog.getByText(contactName, { exact: true })).toBeVisible();
    await input.focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/contacts\/[^/?#]+$/);
    await expect(dialog).toBeHidden();
    await expect(opener).not.toBeFocused();
  });
}
