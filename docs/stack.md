# Technology Stack

This document details the technologies used across the Q&C platform.

## Infrastructure & Deployment

*   **Cloud Provider:** AWS
*   **Region:** `eu-central-1` (Frankfurt)
*   **Containerization:** Docker (for services like AI Modules, potentially others)
*   **CI/CD:** GitHub Actions
*   **Infrastructure as Code:** Terraform
*   **Networking:**
    *   AWS NAT Gateway (for predictable outbound IPs)
    *   AWS Client VPN (with SAML) for accessing Dev/Staging environments.

## Backend

*   *(Specific language/framework TBD)*
*   *(Database TBD)*

## Frontend

*   *(Specific framework TBD - e.g., React, Vue, Angular)*

## AI Modules

*   **Package Management:** Poetry
*   *(Specific AI/ML libraries TBD)*

## Serverless

*   **Functions:** AWS Lambda

## Other

*   **Version Control:** Git (hosted on GitHub)

*(This list will be updated as technology choices are finalized.)* 