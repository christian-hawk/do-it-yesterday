# System Architecture

This document outlines the high-level architecture of the Q&C platform.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Technology Stack](./stack.md) | [Deployment](./deployment.md) | [Modules Overview](./modules.md)

## Overview

The system is composed of several key services designed to work together to provide the required functionality for quality and compliance management.

*   **Frontend:** The user interface accessible by the Q&C team and potentially their clients.
*   **Backend (API):** The core application logic, data management, and interface for the frontend and other services.
*   **AI Modules (API AI Modules):** Specialized services handling AI-related tasks, likely including data extraction from documents.
*   **Lambda Functions:** Serverless functions for specific, event-driven tasks like email synchronization and processing.

## Diagram

![Q&C Architecture Diagram](img/diagram-qandc.drawio-0.8.1.png)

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
* **AWS KMS**: Creates and controls encryption keys for data protection
* **AWS Secrets Manager**: Rotates, manages, and retrieves database credentials, API keys, and other secrets

### Network Security
* **AWS VPC**: Provides isolated network environments with security groups and network ACLs
* **AWS Shield**: Protects against DDoS attacks
* **AWS WAF**: Filters malicious web traffic based on configurable rules

### Data Security
* **Amazon S3**: Provides encrypted object storage with versioning and access logging
* **Amazon RDS**: Offers encrypted database services with automated backups
* **AWS Backup**: Centrally manages and automates backups across AWS services

### Compliance Validation
* **AWS Artifact**: Provides on-demand access to AWS compliance reports
* **AWS Security Hub**: Provides a comprehensive view of security alerts and compliance status

### Monitoring
* **Sentry**: For application error tracking and performance monitoring (third-party)

These services collectively ensure our platform meets ISO 27001 and SOC 2 compliance requirements through comprehensive security controls, monitoring, logging, and audit capabilities.

## Cost Estimates

Based on our architecture diagram and revised deployment specifications, we've prepared accurate cost estimates for the Q&C platform across all environments.

### Resource Allocation by Environment

| Environment | ECS Tasks (Baseline) | ECS Tasks (Peak) | vCPU per Task | Memory per Task |
|-------------|----------------------|------------------|---------------|----------------|
| Development | 4-5                  | 5                | 1 vCPU        | 2 GB           |
| Staging     | 4-5                  | 5                | 1 vCPU        | 2 GB           |
| Production  | 4-5                  | 10               | 1 vCPU        | 2 GB           |

### Monthly Cost Breakdown

| Service Category | Service                 | Monthly Cost ($) | Details                                      |
|------------------|-------------------------|------------------|----------------------------------------------|
| **Compute**      | ECS (Fargate)           | $855 - $1,083    | • Dev/Stage/Prod: All using 1 vCPU, 2GB tasks<br>• Dev/Stage: 4-5 tasks each<br>• Prod: 4-5 baseline, up to 10 during peaks<br>• 3 availability zones |
|                  | Lambda Functions        | $17 - $46        | • Document processor: 100K invocations<br>• Email sync: 50K invocations<br>• Average execution: 200ms |
| **Storage**      | S3                      | $57 - $114       | • 200GB standard storage<br>• Intelligent-Tiering for cost optimization<br>• Lifecycle rules for infrequent access |
|                  | RDS (PostgreSQL)        | $171 - $319      | • Dev: Single AZ db.t3.medium<br>• Staging: Single AZ db.t3.medium<br>• Prod: Multi-AZ db.t3.medium<br>• 100GB storage per instance<br>• Daily automated snapshots at midnight EDT<br>• 7-day point-in-time recovery |
| **Messaging**    | SQS                     | $6 - $17         | • Standard queues for processing<br>• ~1M requests per month |
| **Network**      | VPN Connection          | $34              | • Client VPN for dev/staging access |
|                  | NAT Gateway             | $40 - $80        | • Dev/Stage: 1 gateway shared<br>• Prod: 1 gateway per AZ<br>• 200GB data processing |
|                  | Load Balancer           | $40              | • Application Load Balancer<br>• Shared across environments |
| **Security**     | CloudTrail              | $6               | • Management events only<br>• S3 data events for critical operations |
|                  | CloudWatch              | $46 - $91        | • 30GB logs/month<br>• Essential metrics and alerts |
|                  | AWS Config              | $17 - $34        | • Basic configuration tracking<br>• Focused on security-critical resources |
|                  | AWS KMS                 | $14              | • Key management for essential encryption |
|                  | AWS Secrets Manager     | $11              | • Secrets rotation for credentials |
|                  | Security Hub            | $29 - $57        | • Core security controls<br>• Compliance checks for ISO/SOC |
| **Third-Party**  | Sentry                  | $57              | • Team Lite plan (5 members) |
|                  | Loops.so                | $34              | • Email communications (Starter plan) |
|                  | Vonage                  | $34 - $108       | • SMS 2FA services (Pay-as-you-go)<br>• See detailed OTP scenarios below |

### Authentication Scenarios (OTP/2FA)

| Usage Scenario    | Monthly Active Users | OTP Events per Month | Estimated Cost ($) |
|-------------------|----------------------|----------------------|--------------------|
| **Low Usage**     | 100                  | 1,000                | $34                |
| **Medium Usage**  | 250                  | 3,000                | $68                |
| **High Usage**    | 500                  | 7,500                | $108               |

*OTP cost assumptions: $0.034 per SMS message to US numbers (Vonage standard rate). Each user authenticates approximately 3-5 times per month with 2FA (new device login, session expiration, etc.)*

### Total Costs by Environment

| Environment | Monthly Cost ($) | Annual Cost ($)  | Key Components                               |
|-------------|------------------|------------------|--------------------------------------------- |
| Development | $399 - $513      | $4,788 - $6,156  | • Full-sized Fargate resources (1vCPU/2GB)<br>• Single AZ db.t3.medium<br>• Daily snapshots<br>• Shared network components |
| Staging     | $422 - $536      | $5,064 - $6,432  | • Full-sized Fargate resources (1vCPU/2GB)<br>• Single AZ db.t3.medium<br>• Daily snapshots<br>• Reduced monitoring |
| Production  | $638 - $889      | $7,656 - $10,668 | • Full capacity (1vCPU/2GB tasks)<br>• Multi-AZ db.t3.medium<br>• Point-in-time recovery<br>• Complete monitoring |
| **TOTAL**   | **$1,459 - $1,938** | **$17,508 - $23,256** | **All environments combined** |

### Compute Savings Plans Comparison

| Commitment Type | Payment Option      | 1-Year Savings | 3-Year Savings | Upfront Payment | Monthly Payment | Monthly Savings | Total Savings ($) |
|----------------|---------------------|----------------|----------------|-----------------|-----------------|-----------------|-------------------|
| No Commitment  | On-Demand           | 0%             | 0%             | $0              | $855            | $0              | $0                |
| 1 Year         | No Upfront          | 33%            | -              | $0              | $573            | $282            | $3,384            |
| 1 Year         | Partial Upfront     | 42%            | -              | $2,964          | $285            | $570            | $4,332            |
| 1 Year         | All Upfront         | 47%            | -              | $5,415          | $0              | $855 - $428 = $427 | $5,124            |
| 3 Year         | No Upfront          | -              | 52%            | $0              | $410            | $445            | $16,020           |
| 3 Year         | Partial Upfront     | -              | 58%            | $5,472          | $165            | $690            | $19,548           |
| 3 Year         | All Upfront         | -              | 66%            | $10,431         | $0              | $855 - $290 = $565 | $21,078           |

*Savings Plan calculations based on $855/month Fargate compute costs. Partial upfront typically requires ~29-35% of the total commitment paid upfront.*

**Summary**: 3-year All Upfront provides the highest total savings ($21,078) over the commitment period, while 1-year Partial Upfront offers a good balance between initial investment ($2,964) and total savings ($4,332).

### Database Reserved Instance Comparison

| Commitment Type | Payment Option      | 1-Year Savings | 3-Year Savings | Upfront Payment | Monthly Payment | Monthly Savings | Total Savings ($) |
|----------------|---------------------|----------------|----------------|-----------------|-----------------|-----------------|-------------------|
| No Commitment  | On-Demand           | 0%             | 0%             | $0              | $228            | $0              | $0                |
| 1 Year         | No Upfront          | 20%            | -              | $0              | $182            | $46             | $552              |
| 1 Year         | Partial Upfront     | 32%            | -              | $876            | $91             | $137            | $768              |
| 1 Year         | All Upfront         | 38%            | -              | $1,696          | $0              | $228 - $141 = $87 | $1,044            |
| 3 Year         | No Upfront          | -              | 40%            | $0              | $137            | $91             | $3,276            |
| 3 Year         | Partial Upfront     | -              | 55%            | $2,257          | $46             | $182            | $4,500            |
| 3 Year         | All Upfront         | -              | 62%            | $3,119          | $0              | $228 - $87 = $141 | $5,076            |

*RDS Reserved Instance calculations based on $228/month RDS costs for db.t3.medium instances across environments. Multi-AZ deployments would double these savings.*

**Summary**: For databases, 3-year All Upfront provides maximum savings ($5,076), but 3-year Partial Upfront offers substantial savings ($4,500) with lower initial investment ($2,257).

### Combined Savings Summary (Compute + Database)

| Commitment Type | Payment Option      | Total Upfront ($) | Monthly Savings ($) | 3-Year Total Savings ($) |
|----------------|---------------------|-------------------|---------------------|--------------------------|
| No Commitment  | On-Demand           | $0                | $0                  | $0                       |
| 1 Year (renewed 3x) | No Upfront     | $0                | $328                | $11,808                  |
| 1 Year (renewed 3x) | Partial Upfront| $3,840            | $707                | $15,300                  |
| 1 Year (renewed 3x) | All Upfront    | $7,111            | $514                | $17,604                  |
| 3 Year         | No Upfront          | $0                | $536                | $19,296                  |
| 3 Year         | Partial Upfront     | $7,729            | $872                | $24,048                  |
| 3 Year         | All Upfront         | $13,550           | $706                | $26,154                  |

*Combines both compute and database savings. All costs in USD.*

**Summary**: The 3-Year All Upfront option provides the maximum combined savings of $26,154 over three years, representing a 64% reduction from on-demand pricing. If upfront capital is limited, the 3-Year Partial Upfront option still delivers excellent savings of $24,048 with lower initial investment ($7,729).

### Cost Optimization Strategies

* **Combined Commitment Strategy**: As detailed above, using both Compute Savings Plans and RDS Reserved Instances together provides $706-$872/month in savings
* **Fargate Spot**: Use Spot instances for non-critical workloads for up to 70% savings on development environment tasks
* **S3 Intelligent-Tiering**: Automatically move objects to optimal access tiers, saving up to 40% on S3 storage costs
* **Development Environment Schedule**: Automatically shut down development environment during non-working hours (e.g., nights and weekends) for ~60% additional savings
* **Right-sizing**: Regularly review CloudWatch metrics to ensure instances are properly sized
* **Centralized Logging**: Implement log filtering at source to reduce CloudWatch costs
* **Reservation Modifications**: AWS allows modifying reserved instances as needs change, providing flexibility while maintaining savings

*Note: Estimates based on EU-central-1 region with right-sized resources, converted to USD at exchange rate of 1.14. Actual costs may vary based on usage patterns and AWS pricing changes. All services included provide SOC 2 and ISO 27001 compliance.*

*(Details about specific module interactions will be documented within each module's section.)* 