# System Modules Overview

This document provides a concise overview of the core modules that make up the Q&C platform. Each module has its own detailed documentation available via the links provided.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Architecture](./architecture.md) | [Module Directory](./modules/NAVIGATION.md)

## Core Modules

| Module | Description | Key Features | Documentation |
|--------|-------------|--------------|---------------|
| **Authentication** | Secure access control system | • Multi-factor authentication<br>• Role-based access control<br>• Compliance with ISO/SOC standards | [Auth Module](./modules/auth.md) |
| **Clients** | Client information management | • Client profiles<br>• CIR integration<br>• Client-specific settings | [Clients Module](./modules/clients.md) |
| **Projects** | Project and task organization | • Mini-project management<br>• Task assignments<br>• Status tracking | [Projects Module](./modules/projects.md) |
| **Document & Data Management** | Document storage and data management | • Document organization<br>• Version control<br>• OCR capabilities<br>• Structured data storage<br>• Field validation | [Document & Data Management Module](./modules/document_management.md) |

## Feature Modules

| Module | Description | Key Features | Documentation |
|--------|-------------|--------------|---------------|
| **AI Processing** | Intelligent document analysis | • Multi-model AI architecture<br>• OCR and data extraction<br>• Human-in-the-loop review<br>• Confidence scoring<br>• Document classification | [AI Processing Module](./modules/ai_processor.md) |
| **AI Templating** | Template-based extraction framework | • Field template management<br>• Client-specific instructions<br>• Custom field handling<br>• Model selection<br>• Template testing | [AI Templating Module](./modules/ai_templating.md) |
| **Digital Signature** | Electronic document signing | • 21 CFR Part 11 compliant<br>• Sequential and parallel workflows<br>• Certificate management<br>• Signature verification<br>• Mobile-friendly signing | [Signature Module](./modules/signature.md) |
| **Email Sync** | Email processing and management | • Email monitoring<br>• Automated responses<br>• Attachment processing<br>• Email categorization | [Email Sync Module](./modules/email_sync.md) |
| **Reports** | Data visualization and reporting | • Compliance reporting<br>• Status dashboards<br>• Exportable reports<br>• Custom report builder | [Reports Module](./modules/reports.md) |

## Integration Modules

| Module | Description | Key Features | Documentation |
|--------|-------------|--------------|---------------|
| **Laboratory Integration** | Lab test processing | • Sample management<br>• Test result processing<br>• Laboratory submissions | [Laboratory Integration Module](./modules/laboratory_integration.md) |

## Support Modules

| Module | Description | Key Features | Documentation |
|--------|-------------|--------------|---------------|
| **Notifications** | User alerts and messaging | • Real-time notifications<br>• Email notifications<br>• Alert preferences | [Notifications Module](./modules/notifications.md) |
| **Collaboration** | User interaction features | • Comments and discussions<br>• Task assignments<br>• @mention functionality | [Collaboration Module](./modules/collaboration.md) |

## System Architecture

The Q&C platform uses a microservices architecture deployed on AWS infrastructure with a focus on scalable AI processing capabilities. For the detailed architecture diagram and AWS services configuration, see the [Architecture](./architecture.md) document.

## Module Interactions

All modules interact through the API Gateway, which enforces authentication and routes requests appropriately. Key interactions include:

1. **Authentication** secures all modules with role-based access control
2. **Document Management** provides centralized storage for all files
3. **AI Processing** and **AI Templating** deliver intelligent document analysis to multiple modules
4. **Email Sync** processes external communications and triggers workflows
5. **Compliance** ensures regulatory requirements are met across all processes

See the [Architecture](./architecture.md) document for a more detailed view of system design and component interactions.

## Implementation Status

Refer to the [Project Timeline](./timeline.md) for current implementation status of each module.