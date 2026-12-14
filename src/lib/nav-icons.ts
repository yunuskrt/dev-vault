import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  CircleDot,
  CirclePause,
  GitBranchPlus,
  LayoutDashboard,
  Star,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { GitPanelIcon, PrimaryNavIcon } from '@/types/dashboard'

// An icon is a function and can't be a prop, so the server sends its key

export const PRIMARY_NAV_ICONS: Record<PrimaryNavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  favorites: Star,
}

export const GIT_PANEL_ICONS: Record<GitPanelIcon, LucideIcon> = {
  synced: CheckCircle2,
  uncommitted: CircleDot,
  ahead: ArrowUp,
  behind: ArrowDown,
  diverged: ArrowUpDown,
  conflict: TriangleAlert,
  paused: CirclePause,
  'local-only': CircleDashed,
  'no-repo': GitBranchPlus,
  error: CircleAlert,
}
