import { Compass, Heart, House, Search, User, type Icon } from '../components/icons.ts'

export type NavItem = { to: string; label: string; icon: Icon }

const home: NavItem = { to: '/', label: 'Inicio', icon: House }
const favorites: NavItem = { to: '/favoritos', label: 'Favoritos', icon: Heart }

/** Barra de abajo en el celular. */
export const NAV: readonly NavItem[] = [
  home, { to: '/buscar', label: 'Buscar', icon: Search }, favorites, { to: '/cuenta', label: 'Cuenta', icon: User },
]
/** Barra lateral de computadora. El buscador ya está arriba y la cuenta, a la derecha. */
export const RAIL: readonly NavItem[] = [home, { to: '/buscar', label: 'Categorías', icon: Compass }, favorites]
