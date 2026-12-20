import type { FeatureRoute } from "@/shared/types/route.types"

export const routes: FeatureRoute[] = [
  // An open project's own URL: a refresh reopens it (ProjectPage). The same screen as the start screen at "/"
  // (`welcome` module), so the start screen swaps for the workspace in place. A bare "/project" goes to "/".
  {
    path: "/project/:projectId?",
    lazy: () => import("./pages/ProjectPage").then(m => ({ Component: m.ProjectPage })),
    screen: "sorter",
    session: true
  }
]
