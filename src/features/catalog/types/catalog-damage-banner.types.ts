import type { CatalogDamage } from "@/shared/types/file-system.types"

/** Props of `CatalogDamageBanner`. */
export interface CatalogDamageBannerProps {
  /** The damage, or null when the catalog is fine. */
  damage: CatalogDamage | null
  /** Repairs the catalog (the damaged file is first copied aside). */
  onRecover: () => Promise<void>
  /** Hides the banner for the session. */
  onDismiss: () => void
}
