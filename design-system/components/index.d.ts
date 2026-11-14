// Creative Suite components (namespace CS). Dokumentasi props; tidak dicek tipe.
type App = "nata" | "rona" | "kala";
type IconName = "folder" | "check" | "x" | "undo" | "flag" | "search" | "settings" | "help" | "chevron" | "image" | "film" | "info" | "alert" | "trash" | "plus" | "download" | "done";
type Tone = "info" | "success" | "warning" | "danger";
type LabelColor = "red" | "yellow" | "green" | "blue" | "purple";

export interface ButtonProps { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "dense" | "default" | "large"; icon?: IconName; disabled?: boolean; onClick?: () => void; children?: React.ReactNode; }
export interface IconButtonProps { icon: IconName; label: string; size?: "dense" | "default"; variant?: "ghost" | "secondary"; onClick?: () => void; }
export interface InputProps { label?: string; hint?: string; error?: string; placeholder?: string; defaultValue?: string; }
export interface NumberFieldProps { label?: string; hint?: string; defaultValue?: string; unit?: string; }
export interface CheckboxProps { label: string; description?: string; tone?: "neutral" | "accent" | "danger"; defaultChecked?: boolean; disabled?: boolean; }
export interface SwitchProps { label: string; defaultChecked?: boolean; }
export interface SegmentedControlProps { label: string; options: { value: string; label: string; icon?: IconName }[]; defaultValue?: string; }
export interface TabsProps { label: string; items: string[]; defaultValue?: string; }
export interface SliderProps { label: string; min?: number; max?: number; defaultValue?: number; unit?: string; }
export interface SelectProps { label?: string; value: string; }
export interface MenuProps { label: string; trigger?: string; icon?: IconName; defaultOpen?: boolean; items: { label?: string; icon?: IconName; kbd?: string; checked?: boolean; danger?: boolean; active?: boolean; separator?: boolean }[]; }
export interface TooltipProps { text: string; kbd?: string; open?: boolean; children?: React.ReactNode; }
export interface DialogProps { title: string; sheet?: boolean; trigger?: string; defaultOpen?: boolean; actions?: React.ReactNode; children?: React.ReactNode; }
export interface ToastProps { tone?: Tone | "progress"; open?: boolean; action?: string; onAction?: () => void; children: React.ReactNode; }
export interface SettingsAppearanceProps { app: App; theme?: "dark" | "light"; accent?: App; reduceMotion?: boolean; target?: () => HTMLElement; }
export interface BadgeProps { tone?: "neutral" | "accent"; dot?: "success" | "warning" | "danger"; children: React.ReactNode; }
export interface KbdProps { children: React.ReactNode; }
export interface ProgressProps { label: string; value: number; }
export interface SpinnerProps { label?: string; }
export interface SkeletonProps { width?: number | string; height?: number; radius?: number; }
export interface SelectionMarkProps { app: App; inline?: boolean; }
export interface SuiteMarkProps { app: App; size?: number; variant?: "mark" | "logo"; }
export interface SuiteSwitcherProps { current: App; }
export interface TopBarProps { app: App; project?: string; path?: string; switcher?: boolean; }
export interface StatusBarProps { saved?: string; items?: string[]; }
export interface AppShellProps { app: App; }
export interface LauncherProps { app: App; recent?: [string, string][]; }
export interface MediaThumbnailProps { app: App; name: string; selected?: boolean; rating?: number; label?: LabelColor; flag?: "pick" | "reject"; duration?: string; tone?: number; }
export interface CatalogMarksProps { rating?: number; label?: LabelColor; flag?: "pick" | "reject"; editable?: boolean; }
export interface FilterBarProps { active?: string[]; count?: number; }
export interface MetadataPanelProps { groups?: { title: string; rows: [string, string][] }[]; }
export interface EmptyStateProps { icon?: IconName; title: string; action?: React.ReactNode; children?: React.ReactNode; }
export interface BannerProps { tone?: Tone; title: string; action?: React.ReactNode; children?: React.ReactNode; }
export interface ConfirmDialogProps { title: string; confirmLabel: string; cancelLabel?: string; danger?: boolean; children?: React.ReactNode; }
export interface ShortcutHelpProps { items: { keys: string[]; label: string }[]; }
