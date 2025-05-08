# 9. Configuration

*   Use the global `ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' })`.
*   Access configuration values via `ConfigService` injected into services, modules, etc.
    *   `this.configService.get<string>('DB_HOST')`
    *   `this.configService.get<number>('DB_PORT', 3000)` (with default value)
    *   `this.configService.getOrThrow<string>('SECRET')` (throws if not found)
*   Store sensitive information (API keys, secrets, passwords) in `.env` files, which should be in `.gitignore`.
*   Provide a `.env.example` file with placeholder values.

---
➡️ [Next: Authentication & Authorization](./10-authentication-authorization.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)