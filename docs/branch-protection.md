# Instrucciones de Protección de Rama `main`

Para cumplir con el requerimiento de ingeniería de **main protegida** evaluado en la Entrega 1:

1. Ve al repositorio en GitHub: `Settings` > `Branches`.
2. Haz clic en **Add branch protection rule** (o **Add classic rule**).
3. En **Branch name pattern**, escribe: `main`.
4. Activa las siguientes opciones obligatorias:
   - **Require a pull request before merging**:
     - *Require approvals*: mínimo 1 aprobación (revisión de otro integrante del equipo).
   - **Require status checks to pass before merging**:
     - *Require branches to be up to date before merging*.
     - Selecciona los checks de CI:
       - `Backend Lint`
       - `Backend Tests & Coverage (>= 70%)`
       - `Frontend Build & Typecheck`
   - **Do not allow bypassing the above settings**: Aplica las reglas para todos los administradores/colaboradores.
5. Guarda los cambios.
