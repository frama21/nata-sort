import type { FeatureRoute } from "@/shared/types/route.types"

export const routes: FeatureRoute[] = [
  {
    path: "/",
    lazy: () => import("./pages/WelcomePage").then(m => ({ Component: m.WelcomePage })),
    nav: { label: "nav.sorter", order: 0 },
    // The same screen as a project's own URL (`project` module): the start screen swaps for the workspace in
    // place, with no page-enter animation, and the session (the layout's) carries the open project across.
    screen: "sorter",
    session: true
  }
]
