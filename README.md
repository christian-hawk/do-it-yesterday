# Quality and Compliance (Q&C) Platform

**Project Goal:** To build an ISO/SOC2 compliant solution for the Q&C team to manage client interactions, documents, and compliance processes efficiently.

---

## Repository Structure

This repository contains the source code and infrastructure configuration for the platform:

- `.github/workflows` - CI/CD scripts for Continuous Integration (CI)
- `backend/` – Backend application (NestJS)
- `frontend/` – Web application (Angular)
- `libs/` – Shared libs for backend & frontend
- `websocket/` – Web application interface (Python)
- `ai-processors/` – AI Processor functions (Python (Lambda function compatible))
- `ai-coordinator/` – AI Coordinator (Python)
- `terraform/` – Infrastructure-as-Code (Terraform) for deployment and networking
- `docs/` – Detailed technical documentation (architecture, modules, deployment, etc.)
- `{service}/docs` - Detailed technical / implementation documentation based on the service

---

## Documentation 

Detailed technical documentation covering architecture, technology stack, deployment, security, and modules can be found here:

➡️ **[Full Documentation](./docs/README.md)**

---

## Deployment Overview (Dev) - change respective environment by replacing "dev" with appropriate one

The application is deployed to **Amazon ECS**, with separate services for the API and frontend. Infrastructure is provisioned using Terraform.

- **Development API URL**: [https://dev-qc-api.onteammateai.com/](https://dev-qc-api.onteammateai.com/)
- **Development Frontend URL**: [https://dev-qc-frontend.onteammateai.com/](https://dev-qc-frontend.onteammateai.com/)
- **Development Websocket URL**: [https://dev-ws-frontend.onteammateai.com/](https://dev-ws-frontend.onteammateai.com/)

> URLs for other environments (Staging, Prod) may follow a similar structure.

---

## Accessing Internal Resources

Certain resources (e.g., databases in non-production environments) are private and require secure access.

### VPN Access

VPN access is available for team members to reach internal services during development and testing.
See the [Deployment Documentation](./docs/deployment.md#vpn) and [Security Documentation](./docs/security.md) for more details. (Manual configuration might be required).

### SSH Tunnel via Bastion Host

As an alternative to VPN, you can tunnel through the bastion host using SSH.

#### To add your SSH key:

Update the `authorized_keys` list in the Terraform bastion module configuration.

```hcl
# Example placeholder in terraform configuration
authorized_keys = [
  "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAA.......CELzix2ofUGqD user@example.com",
  # add more developers' keys as needed
]