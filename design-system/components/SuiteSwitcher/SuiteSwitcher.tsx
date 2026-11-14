import { APP_IDS, APPS, type App } from "../../lib/apps.ts"
import { SuiteMark } from "../SuiteMark/SuiteMark.tsx"

export interface SuiteSwitcherProps {
  /** App yang sedang dibuka: ditandai `aria-current="page"`, bukan tautan. */
  current?: App
}

/** Pindah antar app suite dari top bar; app lain dibuka di tab baru. */
export function SuiteSwitcher({ current = "rona" }: SuiteSwitcherProps) {
  return (
    <nav className="cs-suite" aria-label="Aplikasi creative suite">
      {APP_IDS.map((a) => {
        const here = a === current
        return (
          <a
            key={a}
            className="cs-suite-item"
            href={here ? undefined : APPS[a].url}
            target={here ? undefined : "_blank"}
            rel={here ? undefined : "noopener"}
            aria-current={here ? "page" : undefined}
            title={here ? `${APPS[a].name} (aplikasi ini)` : `Buka ${APPS[a].name} di tab baru. Pilih folder project yang sama di sana.`}
          >
            <SuiteMark app={a} size={16} />
            <span className="cs-suite-name">{APPS[a].job}</span>
          </a>
        )
      })}
    </nav>
  )
}
