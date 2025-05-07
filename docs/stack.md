# Technology Stack

This document details the technologies used across the Q&C platform.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Architecture](./architecture.md) | [Deployment](./deployment.md)

## Infrastructure & Deployment

*   **Cloud Provider:** AWS
    *   *Support Window:* AWS maintains continuous service with no fixed end-of-life dates; features evolve continuously
*   **Region:** `eu-central-1` (Frankfurt)
*   **Containerization:** Docker (for services like AI Modules, potentially others)
    *   *Support Window:* Docker Engine maintains stable releases for 12 months
*   **CI/CD:** GitHub Actions
    *   *Support Window:* Continuous support with regular updates; no fixed EOL
*   **Infrastructure as Code:** Terraform
    *   *Support Window:* Major versions supported for approximately 18-24 months
*   **Networking:**
    *   AWS NAT Gateway (for predictable outbound IPs)
    *   AWS Client VPN (with SAML) for accessing Dev/Staging environments.

## Backend

*   **Framework:** NestJS v11.0.0+
    *   *Support Window:* Major versions typically supported for 12-18 months; v11 support extends to 2026
*   **Language:** TypeScript 5.0+
    *   *Support Window:* Major versions supported for approximately 2 years; TS 5.0 supported until 2027
*   **Database:** PostgreSQL 18+
    *   *Support Window:* Major versions supported for 5 years; PostgreSQL 18 supported until 2029
*   **ORM:** TypeORM
    *   *Support Window:* No formal EOL policy; typically follows TypeScript support timeline

## Frontend

*   **Framework:** Angular 19+
    *   *Support Window:* Major versions receive active support for 6 months, LTS for 18 months; Angular 19 LTS until late 2026
*   **Language:** TypeScript 5.0+
    *   *Support Window:* Major versions supported for approximately 2 years; TS 5.0 supported until 2025
*   **UI Library:** PrimeNG 17+
    *   *Support Window:* Follows Angular support timeline
*   **State Management:** NgRx
    *   *Support Window:* Follows Angular major version support
*   **Testing:** Jest, Cypress
    *   *Support Window:* Continuous updates; no formal EOL policy

## AI Microservices

*   **Language:** Python 3.11+
    *   *Support Window:* Python versions typically supported for 5 years; Python 3.11 supported until October 2027
*   **Framework:** FastAPI
    *   *Support Window:* No formal EOL policy; follows Python version support
*   **Package Management:** Poetry
    *   *Support Window:* No formal EOL policy; follows Python ecosystem
*   **ML Libraries:** TensorFlow 2.x, PyTorch 2.x, Hugging Face Transformers
    *   *Support Window:* TensorFlow major versions typically supported for 3 years; PyTorch follows community-driven support
*   **Containerization:** Docker
    *   *Support Window:* Docker Engine maintains stable releases for 12 months

## Serverless

*   **Functions:** AWS Lambda
    *   *Support Window:* AWS maintains continuous service with runtime-specific support windows

## Other

*   **Version Control:** Git (hosted on GitHub)
    *   *Support Window:* Continuous support with no planned obsolescence

## Proposed Version Upgrade Strategy

* **Critical Infrastructure Components:** Upgrade within 3 months of release for security patches, 6 months for major versions
* **Framework Components:** Upgrade to new LTS versions within 6 months of release
* **Database:** Upgrade to new major versions within 12 months of release after thorough testing
* **Language Runtimes:** Stay within active support window, plan upgrades 6 months before EOL
* **Libraries and Dependencies:** Monthly security patch review, quarterly minor version updates, annual major version evaluation

*(This list will be updated as technology choices are finalized.)* 