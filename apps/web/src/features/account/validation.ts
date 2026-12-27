const MIN_PASSWORD = 8

export function checkEmail(email: string): string | undefined {
  if (!email) return 'Escribe tu correo.'
  // Solo descarta errores de dedo; el servidor tiene la última palabra.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Escribe un correo válido, como nombre@correo.com.'
}

export function checkNewPassword(password: string): string | undefined {
  if (password.length < MIN_PASSWORD) return `Usa ${MIN_PASSWORD} caracteres o más.`
}
