import { expect, test, type Page } from "@playwright/test"

// Same OPFS stand-in for the native folder picker as sorting-flow.spec.ts.
const FOLDER = "e2e-safety"

test.beforeEach(async ({ page }) => {
  await page.addInitScript(folder => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true })
  }, FOLDER)
  await page.goto("/")
  await page.evaluate(async folder => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry(folder, { recursive: true }).catch(() => {})
    const dir = await root.getDirectoryHandle(folder, { create: true })
    for (let i = 1; i <= 3; i++) {
      const canvas = new OffscreenCanvas(64, 48)
      canvas.getContext("2d")!.fillRect(0, 0, 64, 48)
      const file = await dir.getFileHandle(`photo_${i}.png`, { create: true })
      const writable = await file.createWritable()
      await writable.write(await canvas.convertToBlob({ type: "image/png" }))
      await writable.close()
    }
  }, FOLDER)
  await page.getByRole("button", { name: "Open folder" }).click()
  await expect(page.getByRole("img", { name: "photo_1.png" })).toBeVisible()
})

const addFolder = async (page: Page, name: string) => {
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill(name)
  await input.press("Enter")
  // On a phone the one-tap bar has the same name; either one proves the folder exists.
  await expect(page.getByRole("button", { name: `Sort to ${name}` }).first()).toBeVisible()
}

/** Files inside the sort folder `name`, read from disk. */
const filesIn = (page: Page, name: string) =>
  page.evaluate(
    async ([folder, sub]) => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      try {
        const dir = await root.getDirectoryHandle(sub)
        const names: string[] = []
        for await (const [n] of dir as unknown as AsyncIterable<[string, FileSystemHandle]>) names.push(n)
        return names.sort()
      } catch {
        return null // the folder does not exist
      }
    },
    [FOLDER, name] as const
  )

for (const [mode, verb] of [
  ["Copy", "Copied"],
  ["Cut", "Moved"]
] as const) {
  test(`${mode}: a shortcut that fires twice before the first sort finishes sorts the photo once`, async ({
    page
  }) => {
    await addFolder(page, "Keep")
    await page.getByRole("radio", { name: mode }).click()
    await page.getByRole("radio", { name: "Single" }).focus()

    // Two keydowns in the same tick, like key auto-repeat or a double-click on "Sort".
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++) {
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }))
      }
    })
    await expect(page.getByRole("img", { name: "photo_2.png" })).toBeVisible()
    // No spurious failure in the top bar, and exactly one entry in the log.
    await expect(page.locator("footer").getByRole("status")).toHaveText("Saved")
    // The log row says where to ("to Keep"); its icon is named by what happened (Copied or Moved).
    await expect(
      page
        .locator("aside")
        .getByRole("listitem")
        .filter({ hasText: "to Keep" })
        .filter({ has: page.getByRole("img", { name: verb }) })
    ).toHaveCount(1)
    expect(await filesIn(page, "Keep")).toEqual(["photo_1.png"])
  })
}

test("a rejected folder name stays in the field with an inline error", async ({ page }) => {
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill("a/b")
  await input.press("Enter")

  await expect(input).toHaveValue("a/b")
  await expect(input).toHaveAttribute("aria-invalid", "true")
  const error = page.locator(`#${await input.getAttribute("aria-describedby")}`)
  await expect(error).toBeVisible()
  // Editing the name clears the error.
  await input.fill("ab")
  await expect(input).not.toHaveAttribute("aria-invalid", "true")
})

test("deleting a folder asks first; cancel keeps it and its files", async ({ page }) => {
  await addFolder(page, "Keep")
  await page.getByRole("radio", { name: "Single" }).focus()
  await page.keyboard.press("1")
  await expect.poll(() => filesIn(page, "Keep")).toEqual(["photo_1.png"])

  const trigger = page.getByRole("button", { name: "Actions for Keep" })
  const askToDelete = async () => {
    await trigger.click()
    await page.getByRole("menuitem", { name: "Delete" }).click()
  }
  await askToDelete()
  const dialog = page.getByRole("dialog", { name: /Delete folder/ })
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Keep folder" }).click()

  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused() // focus returns to the menu button it came from
  expect(await filesIn(page, "Keep")).toEqual(["photo_1.png"])

  await askToDelete()
  await dialog.getByRole("button", { name: "Delete folder", exact: true }).click()
  await expect.poll(() => filesIn(page, "Keep")).toBeNull()
  await expect(page.getByRole("button", { name: "Sort to Keep" })).toHaveCount(0)
})

test("on a narrow screen (under 720 px), Escape cancels the delete confirmation but keeps the folders sheet open", async ({
  page
}) => {
  await page.setViewportSize({ width: 600, height: 900 })
  await page.getByRole("button", { name: "Sort", exact: true }).click()
  await addFolder(page, "Keep")

  const trigger = page.getByRole("button", { name: "Actions for Keep" })
  await trigger.click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await expect(page.getByRole("dialog", { name: /Delete folder/ })).toBeVisible()
  await page.keyboard.press("Escape")

  await expect(page.getByRole("dialog", { name: /Delete folder/ })).toBeHidden()
  await expect(trigger).toBeVisible() // the sheet is still open, with the folder in it
  await expect(trigger).toBeFocused()
})

test("on a narrow screen the action bar's Sort toggles the folders sheet, which sits flush on the bar", async ({
  page
}) => {
  await page.setViewportSize({ width: 600, height: 900 })
  const sort = page.getByRole("button", { name: "Sort", exact: true })
  await sort.click()
  await expect(page.getByRole("textbox", { name: "Add folder" })).toBeVisible()

  // Flush on the action bar, with no drop shadow over it.
  const sheet = page.locator('[data-side="dock"]')
  // Polled: the sheet slides in, so it settles after the open transition.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const dock = document.querySelector('[data-side="dock"]')!.getBoundingClientRect()
        const bar = document.querySelector('[data-slot="action-bar"]')!.getBoundingClientRect()
        return Math.round(bar.top - dock.bottom)
      })
    )
    .toBe(0)
  await expect(sheet).toHaveCSS("box-shadow", "none")

  // The bar stays usable while the sheet is open, and Sort closes it again.
  await page.getByRole("button", { name: "Next", exact: true }).click()
  await expect(page.getByText(/^Photo 2\//).first()).toBeVisible()
  await sort.click()
  await expect(page.getByRole("textbox", { name: "Add folder" })).toBeHidden()
})

/** Puts `exports/out.png` and `notes.txt` into the directory `name`, creating it, the way another app would. */
const putOtherContent = (page: Page, name: string) =>
  page.evaluate(
    async ([folder, name]) => {
      const dir = await (
        await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
      ).getDirectoryHandle(name, {
        create: true
      })
      const sub = await dir.getDirectoryHandle("exports", { create: true })
      for (const [d, n] of [
        [sub, "out.png"],
        [dir, "notes.txt"]
      ] as const) {
        const w = await (await d.getFileHandle(n, { create: true })).createWritable()
        await w.write("x")
        await w.close()
      }
    },
    [FOLDER, name] as const
  )

test("deleting a sort folder keeps the directory and what other apps put in it", async ({ page }) => {
  await addFolder(page, "Keep")
  await page.getByRole("radio", { name: "Single" }).focus()
  await page.keyboard.press("1")
  await expect.poll(() => filesIn(page, "Keep")).toEqual(["photo_1.png"])
  await putOtherContent(page, "Keep")

  await page.getByRole("button", { name: "Actions for Keep" }).click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await page
    .getByRole("dialog", { name: /Delete folder/ })
    .getByRole("button", { name: "Delete folder", exact: true })
    .click()

  await expect(page.getByText('Folder "Keep" still holds 2 other items, so it was kept on disk')).toBeVisible()
  await expect(page.getByRole("button", { name: "Sort to Keep" })).toHaveCount(0)
  expect(await filesIn(page, "Keep")).toEqual(["exports", "notes.txt"]) // the copy is gone, the rest stays
})

test("Cut: deleting a sort folder moves the photos back to the project folder", async ({ page }) => {
  await addFolder(page, "Keep")
  await page.getByRole("radio", { name: "Cut" }).click()
  await page.getByRole("radio", { name: "Single" }).focus()
  await page.keyboard.press("1")
  await expect.poll(() => filesIn(page, "Keep")).toEqual(["photo_1.png"])

  await page.getByRole("button", { name: "Actions for Keep" }).click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await page
    .getByRole("dialog", { name: /Delete folder/ })
    .getByRole("button", { name: "Delete folder", exact: true })
    .click()

  await expect.poll(() => filesIn(page, "Keep")).toBeNull()
  const rootFiles = await page.evaluate(async folder => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)
    const names: string[] = []
    for await (const [n, h] of dir as unknown as AsyncIterable<[string, FileSystemHandle]>)
      if (h.kind === "file") names.push(n)
    return names.filter(n => n.endsWith(".png")).sort()
  }, FOLDER)
  expect(rootFiles).toEqual(["photo_1.png", "photo_2.png", "photo_3.png"])
})

test("a sort folder is never created over a directory that is already in the project", async ({ page }) => {
  await putOtherContent(page, "media")
  const input = page.getByRole("textbox", { name: "Add folder" })
  await input.fill("media")
  await input.press("Enter")

  await expect(page.getByText('A folder named "media" already exists in the project').first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Sort to media" })).toHaveCount(0)
  expect(await filesIn(page, "media")).toEqual(["exports", "notes.txt"])
})
