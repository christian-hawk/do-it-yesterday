# 14. Coding Style & Conventions

*   **Naming:**
    *   Classes, Enums, Interfaces, Types, DTOs: `PascalCase` (e.g., `UserEntity`, `UserRole`, `AuthTokens`, `LoginRequestDto`).
    *   Methods, Variables, Properties, Function names: `camelCase` (e.g., `getUserById`, `currentUser`).
    *   Filenames: `kebab-case.type.ts` (e.g., `user.entity.ts`, `login-request.dto.ts`). Module folders are `lowercase`.
*   **Async/Await:** Use `async/await` for all asynchronous operations. All service methods returning Promises should be `async`.
*   **Imports:**
    *   Organize imports: NestJS/Node.js core modules, then third-party modules, then internal modules/aliases.
    *   Use path aliases defined in `tsconfig.json` (e.g., `@qc/modules/users`).
*   **Linting & Formatting:**
    *   Adhere to the ESLint and Prettier configurations in the project (`eslint.config.mjs`, Prettier settings likely in `.prettierrc` or `package.json`).
    *   Run `npm run lint` and `npm run format` regularly.

---
➡️ [Next: Testing Guidelines](./15-testing-guidelines.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)