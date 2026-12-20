import type { FeatureRoute } from "@/shared/types/route.types"

export const routes: FeatureRoute[] = [
  {
    path: "/",
    lazy: () => import("./pages/ProjectPage").then(m => ({ Component: m.ProjectPage })),
    nav: { label: "nav.sorter", order: 0 },
    screen: "sorter",
    session: true
  },
  // An open project's own URL: a refresh reopens it (ProjectPage). The same screen as "/", so moving
  // between the two keeps the page, and its open session, mounted. A bare "/project" goes to "/".
  {
    path: "/project/:projectId?",
    lazy: () => import("./pages/ProjectPage").then(m => ({ Component: m.ProjectPage })),
    screen: "sorter",
    session: true
  }
]
