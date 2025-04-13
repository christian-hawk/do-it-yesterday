# Quality and Compliance

This repository contains the source code and infrastructure configuration for the **Quality and Compliance** platform, including:

- `api/` – Backend service (Node.js / Python / etc.)
- `frontend/` – Web application interface (React / Vue / etc.)
- `terraform/` – Infrastructure-as-Code (Terraform) for deployment and networking

---

## Deployment Overview

The application is deployed to **Amazon ECS**, with separate services for the API and frontend. Infrastructure is provisioned using Terraform.

- **API URL**: [https://dev-qc-api.onteammateai.com/](https://dev-qc-api.onteammateai.com/)
- **Frontend URL**: [https://dev-qc-frontend.onteammateai.com/](https://dev-qc-frontend.onteammateai.com/)

> These are development environment URLs. Other environments may exist and follow similar structure.

---

## Accessing Internal Resources

Certain resources such as databases or internal APIs are private and require secure access.

### VPN Access

VPN access is available for team members to reach internal services during development and testing.    
Check the VPN module documentation for more information on the setup steps. (Manual configuration required).

### SSH Tunnel via Bastion Host

As an alternative to VPN, you can tunnel through the bastion host using SSH.

#### To add your SSH key:

Update the `authorized_keys` list in the Terraform config:

```hcl
authorized_keys = [
  "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAA.......CELzix2ofUGqD injedm@gmail.com",
  // add more developers' keys as needed
]
