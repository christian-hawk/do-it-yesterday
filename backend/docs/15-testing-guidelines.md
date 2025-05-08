# 15. Testing Guidelines

*   **General Principles:**
    *   Write unit tests for services, ensuring all business logic paths are covered. Mock dependencies (repositories, other services) to isolate the unit under test.
    *   Write integration tests for controllers or to test interactions between multiple services within a module. These may involve a test database.
    *   Consider End-to-End (E2E) tests for critical user flows, simulating real API calls.
    *   Strive for high test coverage, but prioritize testing critical and complex logic.
*   **Tools:**
    *   **Jest:** The primary testing framework.
    *   **`@nestjs/testing`:** Provides utilities for testing NestJS applications, such as `Test.createTestingModule()`.
    *   **Supertest:** Useful for E2E tests to make HTTP requests to the application.
*   **Unit Tests (Services):**
    *   Focus on a single method or unit of logic.
    *   Mock all external dependencies (other services, repositories, `ConfigService`, etc.).
    *   Assert expected return values or that specific methods on mocks were called.
    *   Test edge cases and error conditions.
*   **Integration Tests (Controllers/Modules):**
    *   Test the interaction of components within a module or how a controller responds to HTTP requests.
    *   May use a real database (preferably a separate test database that is reset between tests).
    *   Validate response status codes, body structure, and data.
*   **E2E Tests:**
    *   Test complete user flows from the API endpoint down to the database and back.
    *   Use `supertest` to make requests to the running application (or a test instance).
    *   Validate overall system behavior.
*   **Running Tests:**
    ```bash
    # Run all unit and integration tests
    npm run test

    # Run tests in watch mode
    npm run test:watch

    # Generate coverage report
    npm run test:cov

    # Run E2E tests (ensure your e2e test setup is configured)
    npm run test:e2e
    ```

---
➡️ [Next: Architectural Overview](./16-architectural-overview.md)
⬅️ [Back to Main Guidelines](./00-DEVELOPMENT_GUIDELINES.md)