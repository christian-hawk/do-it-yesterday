# Deployment Strategy

This document describes the deployment environments and processes for the Q&C platform.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Architecture](./architecture.md) | [Technology Stack](./stack.md)

## Environments

Three distinct environments are maintained:

1.  **Development (`dev`)**
    *   **Purpose:** Internal development, testing, and integration.
    *   **Access:** Restricted to the internal team via VPN.
    *   **Resources:** May allow direct access to resources like databases (via VPN) for debugging.
    *   **Deployment:** Likely continuous deployment from the main development branch.

2.  **Staging (`staging`)**
    *   **Purpose:** Client-facing User Acceptance Testing (UAT), pre-production validation.
    *   **Access:** Restricted via VPN, accessible to the client (Q&C team) for review.
    *   **Resources:** Should mirror production infrastructure closely. No direct database access.
    *   **Deployment:** Manual or semi-automated deployment from a release candidate branch.

3.  **Production (`prod`)**
    *   **Purpose:** Live environment for the Q&C team and their clients.
    *   **Access:** Publicly accessible (for the frontend), with strict access controls.
    *   **Resources:** Highly available, monitored, and secured infrastructure.
    *   **Deployment:** Controlled manual deployment from a tested and approved release branch.

## Infrastructure

*   **Hosting:** Deployed on AWS in the `eu-central-1` (Frankfurt) region.
*   **Networking:** Services run within a VPC (`172.20.0.0/16` for dev) with private and public subnets. A NAT Gateway provides predictable outbound IP addresses for whitelisting purposes.
*   **VPN:** AWS Client VPN is used to manage access to `dev` and `staging` environments.

## CI/CD

*   **Platform:** GitHub Actions.
*   **Workflow:**
    *   Code is managed in a GitHub repository.
    *   Automated builds, tests, and potentially deployments (especially to `dev`) triggered on code commits/merges.
    *   Role-Based Access Control (RBAC) will be configured in GitHub Actions to manage deployment permissions.
    *   Docker images will be built and pushed to a container registry (e.g., AWS ECR).
    *   Infrastructure is managed via Terraform. 