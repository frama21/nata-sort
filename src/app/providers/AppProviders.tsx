import type { ReactNode } from "react"

import { TooltipProvider } from "@/shared/components/ui/tooltip"
import { GlobalErrorBoundary } from "../errors"
import { ThemeProvider } from "@/shared/components/theme-provider"

/** App-wide providers. Feature state stays inside features, not here. */
export const AppProviders = ({ children }: { children: ReactNode }) => (
  <GlobalErrorBoundary>
    <ThemeProvider defaultTheme="dark" storageKey="nata-sort-theme">
      <TooltipProvider>{children}</TooltipProvider>
    </ThemeProvider>
  </GlobalErrorBoundary>
)
