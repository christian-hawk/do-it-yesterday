# 10. Authentication & Authorization

*   **Authentication:**
    *   Passport.js is the standard. Strategies (`LocalStrategy`, `JwtStrategy`, `JwtRefreshStrategy`) are defined in the `auth/strategies` directory.
    *   `JwtAuthGuard` is the primary guard for protecting routes.
    *   `@Public()` decorator to bypass `JwtAuthGuard`.
    *   `@GetCurrentUser()` and `@GetCurrentUserId()` decorators to access authenticated user details in controllers.
*   **Authorization:**
    *   **Role-Based Access Control (RBAC):**
        *   `RolesGuard` and `@RestrictRoles(...UserRole[])` decorator for basic role checks. (Not heavily used in current files but available).
    *   **Attribute-Based Access Control (ABAC) / Policy-Based:**
        *   CASL (`@casl/ability`) is used for fine-grained permissions.
        *   `CaslAbilityFactory` creates user abilities.
        *   Permission rules are defined in functions (e.g., `defineUserAbilities` in `users/permissions/user.permissions.ts`) and provided to `CaslModule.forRoot([...ruleProviders])`.
        *   `AbilitiesGuard` and `@CheckAbilities({ action: CaslAction.Read, subject: UserSubjects.UserDetails })` decorator to enforce CASL permissions on controller methods.
        *   Subjects for CASL should be defined as enums (e.g., `UserSubjects`) or entity classes.

---
➡️ [Next: Error Handling](./11-error-handling.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)