# 6. Repositories & Data Access (TypeORM)

*   **`BaseRepository<T>`:** All entity-specific repositories should extend `BaseRepository<YourEntity>`.
    *   Implement `entityAlias` (string, e.g., `'user'`).
    *   Implement `allowedIncludeKeys` (ReadonlyArray of entity keys, e.g., `['password', 'hashedRefreshToken']`) to control which sensitive or related fields can be explicitly selected.
    *   Utilize `findAllExtended`, `findOneExtended`, `findAndCountExtended` for common querying patterns with filtering, inclusion, pagination, and ordering.
*   **Entity Definition (`.entity.ts`):**
    *   Define entities using TypeORM decorators (`@Entity`, `@Column`, `@PrimaryGeneratedColumn`, etc.).
    *   Use `@ApiProperty()` for Swagger documentation of entity fields.
    *   Use `@Exclude({ toPlainOnly: true })` from `class-transformer` on sensitive fields (like `password`, `hashedRefreshToken`) to prevent them from being serialized by default in responses (unless explicitly included or exposed).
    *   Implement lifecycle hooks (`@BeforeInsert`, `@BeforeUpdate`) for tasks like password hashing.
    *   Include helper methods directly on the entity if they operate solely on the entity's data (e.g., `comparePassword`).
*   **Data Access Logic:**
    *   Repositories are the sole place for direct database interaction.
    *   Services should call repository methods, not `createQueryBuilder` directly.

---
➡️ [Next: DTOs](./07-dtos.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)