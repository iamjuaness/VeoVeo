# Flujo de GitHub

Este documento describe cómo se trabaja con ramas, PRs y releases en VeoVeo.

## Ramas

| Rama | Uso |
|---|---|
| `master` | Código estable. Recibe PRs solo desde `develop` o `hotfix/*`. |
| `develop` | Rama por defecto. Recibe PRs de las ramas de trabajo. |
| `feat/<tema>` | Función nueva. |
| `fix/<tema>` | Corrección de un error. |
| `chore/<tema>` | Mantenimiento sin cambio de comportamiento. |
| `docs/<tema>` | Solo documentación. |

**Advertencia:** no hagas commit directo ni force push a `master` ni a `develop`. Las reglas del repo lo bloquean.

## Ciclo de trabajo

1. Actualiza `develop`: `git checkout develop` y `git pull`.
2. Crea la rama de trabajo: `git checkout -b feat/<tema>`.
3. Haz commits pequeños con Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
4. Ejecuta los mismos pasos que el CI: `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
5. Sube la rama: `git push -u origin <rama>`.
6. Abre el PR hacia `develop`: `gh pr create --base develop`.
7. Espera el CI: `gh pr checks <n> --watch`.
8. Cuando el CI pase, mezcla: `gh pr merge <n> --merge --delete-branch`.

Abre un PR por tema. Los PRs pequeños y frecuentes son mejor.

## Reglas del repositorio

`master` y `develop` tienen estas reglas:

- Todo cambio entra por PR.
- El check `Validate & Build` debe pasar.
- No se permite force push.
- No se permite borrar la rama.

## Publicar en `master`

**Precaución:** mezclar en `master` publica el cambio. Vercel despliega desde `master`. Pide confirmación antes de mezclar.

1. Confirma que el CI de `develop` pasa.
2. Abre el PR: `gh pr create --base master --head develop`.
3. Mezcla el PR con merge commit.
4. Actualiza `develop`: `git checkout develop` y `git pull`.

## Versiones

El proyecto usa SemVer. La versión está en `package.json`. Cada hito cerrado sube la versión dentro del último PR del hito, con el commit `chore(release): vX.Y.Z`.

Crea el tag después de mezclar, sobre `master`: `git tag vX.Y.Z` y `git push origin vX.Y.Z`.

## Si falla el CI

1. Lee el error: `gh run view <id> --log-failed`.
2. Corrige en la misma rama del PR.
3. Sube el commit. El CI se ejecuta otra vez.

## Si falla el build en Vercel

Busca el nombre del paquete que falla en todo el repo, incluido `packages/web/vite.config.ts`. Un paquete instalado como dependencia opcional puede ocultar el error en local.
