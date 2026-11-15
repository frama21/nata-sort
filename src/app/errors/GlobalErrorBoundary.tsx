import { Component, type ErrorInfo, type ReactNode } from "react"

import { Button } from "@/shared/components/ui/button"
import { EmptyState } from "@/shared/components/ui/empty-state"
import { AlertTriangleIcon } from "lucide-react"
import { t } from "@/shared/i18n"

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

/**
 * Last-resort boundary around the whole app (providers and router included).
 * Route errors are caught earlier by RouteErrorBoundary; this one catches the
 * rest so a failure never leaves a blank page.
 */
export class GlobalErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[GlobalErrorBoundary]", error, info.componentStack)
  }

  handleReset = () => this.setState({ error: null })

  override render() {
    if (this.state.error) {
      return (
        <div className="min-h-svh flex items-center justify-center p-6">
          <EmptyState
            role="alert"
            icon={<AlertTriangleIcon className="text-destructive" />}
            title={t("error.title")}
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="flat" color="accent" onClick={this.handleReset}>
                  {t("error.retry")}
                </Button>
                <Button onClick={() => location.reload()}>{t("error.reload")}</Button>
              </div>
            }
          >
            {this.state.error.message || t("error.description")}
          </EmptyState>
        </div>
      )
    }

    return this.props.children
  }
}
