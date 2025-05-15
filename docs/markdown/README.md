# Quality and Compliance (Q&C) Platform

**Project Goal:** To build an ISO/SOC2 compliant solution for the Q&C team to manage client interactions, documents, and compliance processes efficiently.

---

## Repository Structure

This repository contains the source code and infrastructure configuration for the platform:

- `.github/workflows` - CI/CD scripts for Continuous Integration (CI)
- `backend/` – Backend service (NextJS Backend)
- `frontend/` – Web application interface (Angular)
- `websocket/` – Web application interface (Python)
- `ai-processors/` – AI Processor functions (Python (Lambda function compatible))
- `ai-coordinator/` – AI Coordinator (Python)
- `terraform/` – Infrastructure-as-Code (Terraform) for deployment and networking
- `docs/` – Detailed technical documentation (architecture, modules, deployment, etc.)
- `{service}/docs` - Detailed technical / implementation documentation based on the service

---

## Documentation

Detailed technical documentation covering architecture, technology stack, deployment, security, and modules can be found here:

➡️ **[Architecture Documentation](architecture.md)**  
➡️ **[Modules Documentation](modules.md)**  
➡️ **[Security Documentation](security.md)**  
➡️ **[Compliance Documentation](compliance.md)**

---

## Deployment Overview (Dev) - change respective environment by replacing "dev" with appropriate one

The application is deployed to **Amazon ECS**, with separate services for the API and frontend. Infrastructure is provisioned using Terraform.

- **Development API URL**: https://dev-qc-api.onteammateai.com/
- **Development Frontend URL**: https://dev-qc-frontend.onteammateai.com/
- **Development Websocket URL**: https://dev-ws-frontend.onteammateai.com/

> URLs for other environments (Staging, Prod) may follow a similar structure.

---

## Accessing Internal Resources

Certain resources (e.g., databases in non-production environments) are private and require secure access.

### VPN Access

VPN access is available for team members to reach internal services during development and testing.  
See the [Deployment Documentation](deployment.md) and [Security Documentation](security.md) for more details. (Manual configuration might be required).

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
```

This repository contains technical documentation for the Quality & Compliance (Q&C) platform.

**Target Audience:** Developers, DevOps engineers, and project stakeholders involved in the development and maintenance of the Q&C platform.

**Project Goal:** To build an ISO/SOC2 compliant solution for the Q&C team to manage and automate client interactions, documents, and compliance processes efficiently.

## Process Overview

The following swimlane diagram illustrates the core processes of the Quality & Compliance platform:

![Q&C Process Swimlane Diagram](./img/swimlane.png)

## Design Mockups

Design mockups (visual direction more than complete and finalised mockups) can be found in the `img` directory and are subject for further discussions:

<table>
  <tr>
    <td align="center">Login Page<br><a href="./img/q-and-c-login.png" target="_blank"><img src="./img/q-and-c-login.png" width="200"></a></td>
    <td align="center">Registration Page<br><a href="./img/q-and-c-register.png" target="_blank"><img src="./img/q-and-c-register.png" width="200"></a></td>
    <td align="center">Projects Page<br><a href="./img/q-and-c-projects.png" target="_blank"><img src="./img/q-and-c-projects.png" width="200"></a></td>
  </tr>
</table>

*(Note: This documentation is a work in progress and will be updated throughout the development lifecycle.)*