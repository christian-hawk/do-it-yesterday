# 3. Module Development

*   Each distinct feature or domain should reside in its own module.
*   Modules should encapsulate their functionality and expose a clear API through exported providers or controllers.
*   **Naming Conventions:**
    *   Module files and class names should use PascalCase (e.g., `UsersModule`).
    *   **Services:** Use singular form (e.g., `UserService`, `ProductService`, `OrganizationService`).
    *   **Controllers:** Use plural form (e.g., `UsersController`, `ProductsController`, `OrganizationsController`).
    *   **Entities:** Use singular form (e.g., `UserEntity`, `ProductEntity`).
    *   **Repositories:** Use singular form (e.g., `UserRepository`, `ProductRepository`).
    *   Folder names should be kebab-case or lowercase.
*   **Imports/Exports:**
    *   Import necessary modules (e.g., `TypeOrmModule.forFeature([...])` for entities, other feature modules).
    *   Declare controllers and providers.
    *   Export services or providers that need to be used by other modules.

---
➡️ [Next: Controllers](./04-controllers.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)