import { expect, type Page } from "@playwright/test"

/** Closes the open project from the top bar's project menu. */
export const closeProject = async (page: Page) => {
  await page.getByRole("button", { name: "Project menu" }).click()
  await page.getByRole("menuitem", { name: "Close project" }).click()
}

/** Opens the top bar's filter menu (the same Filter button toggles it) and returns the menu. */
export const openFilter = async (page: Page) => {
  const menu = page.getByRole("dialog", { name: "Filter" })
  if (!(await menu.isVisible())) await page.getByRole("button", { name: "Filter", exact: true }).click()
  await expect(menu).toBeVisible()
  return menu
}
