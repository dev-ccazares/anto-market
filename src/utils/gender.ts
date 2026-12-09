import type { ThemeChoice } from '../stores/appStore'

/** Gender words follow the girl/boy style chosen for the app. */
export function genderCopy(theme: ThemeChoice | null): {
  welcome: 'Bienvenido' | 'Bienvenida'
  our: 'Nuestro' | 'Nuestra'
} {
  return theme === 'boy'
    ? { welcome: 'Bienvenido', our: 'Nuestro' }
    : { welcome: 'Bienvenida', our: 'Nuestra' }
}
