# ADR 0005. Sesión JWT en cookie httpOnly con versión de token

- **Estado:** aceptada · **Fecha:** 2026-11-28

## Contexto
Guardar el token en `localStorage` lo expone a cualquier script (XSS). Un JWT puro no se puede revocar.

## Decisión
- JWT firmado (HS256) en una cookie `httpOnly`, `SameSite=Lax`, `Secure` en producción, con vigencia de 7 días.
- El JWT lleva `version_token`; el usuario guarda su versión actual. Cerrar sesión en todos los dispositivos o cambiar la contraseña incrementa la versión y anula los tokens anteriores.
- Contraseñas con bcrypt (costo 12). Límite de 5 intentos de inicio de sesión por minuto por IP.
- Los roles se verifican en la API con un *guard*; la web solo oculta lo que el usuario no puede usar.

## Consecuencias
- Como Next reenvía `/api` desde el mismo origen, la cookie funciona sin CORS.
- Cada petición autenticada consulta la versión del usuario (una lectura por clave primaria).
