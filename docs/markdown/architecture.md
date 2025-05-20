# System Architecture

This document outlines the high-level architecture of the Q&C platform.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Technology Stack](./stack.md) | [Deployment](./deployment.md) | [Modules Overview](./modules.md)

## Overview

The system is composed of several key services designed to work together to provide the required functionality for quality and compliance management.

*   **Frontend:** The user interface accessible by the Q&C team
*   **Backend (API):** The core application logic, data management, and interface for the frontend and other services.
*   **AI Modules (API AI Modules):** Specialized services handling AI-related tasks, including but not limited to data extraction from documents, document and image analysis, content generation and more.
*   **Lambda Functions:** Serverless functions for specific, event-driven tasks like email synchronization and processing.

## Diagram

![Q&C Architecture Diagram v0.8.1](img/diagram-qandc.drawio-0.8.1.png)
<center><i>Infrastructure Diagram rev. 0.8.1</i></center>
<br>

The diagram above illustrates the complete infrastructure deployed across multiple availability zones, including our containerized services, serverless functions, and network security components.

## Key Interactions

*   Users interact primarily with the **Frontend**.
*   The **Frontend** communicates with the **Backend API** for data and actions.
*   The **Backend API** orchestrates calls to **AI Modules** for intelligent processing.
*   **Lambda Functions** handle asynchronous tasks like ingesting emails from external mailboxes and processing them, likely interacting with the **Backend API** and the **Database**.

## ISO/SOC Compliant AWS Infrastructure

To maintain ISO 27001 and SOC 2 compliance, the following AWS services are required components of our architecture:

### Core Security Services
* **AWS CloudTrail**: Provides governance, compliance, and audit capabilities by tracking user activity and API usage
* **AWS CloudWatch**: Monitors applications, resources, and services with comprehensive logging
* **AWS Config**: Assesses, audits, and evaluates configurations of AWS resources
* **AWS IAM**: Securely manages access to services and resources with fine-grained permissions
* **AWS Secrets Manager**: Rotates, manages, and retrieves database credentials, API keys, and other secrets

### Network Security
* **AWS VPC**: Provides isolated network environments with security groups and network ACLs
* **AWS WAF**: Filters malicious web traffic based on configurable rules

### Data Security
* **Amazon S3**: Provides encrypted object storage with versioning and access logging
* **Amazon RDS**: Offers encrypted database services with automated backups
* **AWS Backup**: Centrally manages and automates backups across AWS services

### Debugging
* **Sentry**: For application error tracking and performance monitoring (third-party)

### Others
* **Loops.so**: For transactional email sending (third party)
* **Vonage**: For text (SMS) sending (third party)

These services collectively ensure our platform meets ISO 27001 and SOC 2 compliance requirements through comprehensive security controls, monitoring, logging, and audit capabilities.

