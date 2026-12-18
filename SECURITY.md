# Seguridad

## Reportar una vulnerabilidad

No abras un issue público. Usa **Security → Report a vulnerability** en este repositorio
(reporte privado de GitHub) o escribe directamente al dueño del repositorio. Indica qué
encontraste, cómo reproducirlo y qué impacto crees que tiene. Responderemos en un plazo
de 7 días.

Solo se mantiene la rama `main`.

## Buenas prácticas del proyecto

- Ningún secreto en el repositorio: los `.env` están en `.gitignore`; solo se versiona
  `.env.example`.
- La clave de servicio de Supabase y los tokens solo viven en el servidor; nada `VITE_*`
  lleva claves.
- El CI revisa las dependencias (`npm audit`) y Dependabot propone actualizaciones.
