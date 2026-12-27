# Vizora

Galería de imágenes creadas con IA. La gente mira, busca, descarga, comparte y guarda; un bot crea las imágenes.

- Diseño: `docs/superpowers/specs/2026-12-27-galeria-imagenes-ia-design.md`
- Plan: `docs/superpowers/plans/2026-12-27-vizora.md`

## Correr en tu máquina

Necesitas Node 22, pnpm 10 y PostgreSQL 16 con la extensión pgvector.

```bash
pnpm install
pnpm run setup            # crea .env, la base y las tablas
pnpm bot seed-demo        # 240 imágenes de muestra, sin costo
pnpm dev                  # web en http://localhost:5173
```

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm test` | Pruebas de cada parte |
| `pnpm e2e` | Recorridos en celular y computadora |
| `pnpm typecheck` | Revisa los tipos |
| `pnpm build` | Compila la web |

El nombre, el color y el logo se cambian en `packages/shared/src/brand.ts`.
