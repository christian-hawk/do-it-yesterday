# 14. Coding Style & Conventions

*   **Naming:**
    *   **Classes, Enums, Interfaces, Types, DTOs:** `PascalCase` (e.g., `UserEntity`, `UserRole`, `AuthTokens`, `LoginRequestDto`).
    *   **Services:** Use singular form in `PascalCase` (e.g., `UserService`, `ProductService`, `OrganizationService`).
    *   **Controllers:** Use plural form in `PascalCase` (e.g., `UsersController`, `ProductsController`, `OrganizationsController`).
    *   **Entities:** Use singular form with `Entity` suffix (e.g., `UserEntity`, `ProductEntity`, `ClientInformationRecordEntity`).
    *   **Repositories:** Use singular form with `Repository` suffix (e.g., `UserRepository`, `ProductRepository`).
    *   **Methods, Variables, Properties, Function names:** `camelCase` (e.g., `getUserById`, `currentUser`).
    *   **Filenames:** `kebab-case.type.ts` (e.g., `user.entity.ts`, `login-request.dto.ts`). Module folders are `lowercase`.
*   **Async/Await:** Use `async/await` for all asynchronous operations. All service methods returning Promises should be `async`.
*   **Imports:**
    *   Organize imports: NestJS/Node.js core modules, then third-party modules, then internal modules/aliases.
    *   Use path aliases defined in `tsconfig.json` (e.g., `@qc/modules/users`).
*   **JSDoc Documentation Requirements:**
    *   **All public service methods** must have comprehensive JSDoc documentation.
    *   **JSDoc Format:**
        ```typescript
        /**
         * Brief description of what the method does.
         * Extended description if needed for complex logic.
         *
         * @param paramName - Description of the parameter and its purpose
         * @param optionalParam - Description of optional parameter (defaults to value)
         * @returns Promise containing description of return value and its structure
         * @throws {ExceptionType} When specific condition causes this exception
         */
        ```
    *   **Required JSDoc Tags:**
        *   Method description (first paragraph)
        *   `@param` for each parameter with type and description
        *   `@returns` describing return value and Promise type
        *   `@throws` for all possible exceptions with conditions
    *   **Optional JSDoc Tags:**
        *   `@example` for complex methods showing usage
        *   `@see` for references to related methods or documentation
        *   `@deprecated` for methods scheduled for removal
*   **Linting & Formatting:**
    *   Adhere to the ESLint and Prettier configurations in the project (`eslint.config.mjs`, Prettier settings likely in `.prettierrc` or `package.json`).
    *   Run `npm run lint` and `npm run format` regularly.

---
➡️ [Next: Testing Guidelines](./15-testing-guidelines.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)