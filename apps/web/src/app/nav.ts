import { Heart, House, Search, UserRound, type LucideIcon } from 'lucide-react'

export type NavItem = { to: string; label: string; icon: LucideIcon }

export const NAV: readonly NavItem[] = [
  { to: '/', label: 'Inicio', icon: House },
  { to: '/buscar', label: 'Buscar', icon: Search },
  { to: '/favoritos', label: 'Favoritos', icon: Heart },
  { to: '/cuenta', label: 'Cuenta', icon: UserRound },
]
