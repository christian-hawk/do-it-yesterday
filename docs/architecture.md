# System Architecture

This document outlines the high-level architecture of the Q&C platform.

## Overview

The system is composed of several key services designed to work together to provide the required functionality for quality and compliance management.

*   **Frontend:** The user interface accessible by the Q&C team and potentially their clients.
*   **Backend (API):** The core application logic, data management, and interface for the frontend and other services.
*   **AI Modules (API AI Modules):** Specialized services handling AI-related tasks, likely including data extraction from documents.
*   **Lambda Functions:** Serverless functions for specific, event-driven tasks like email synchronization and processing.

## Diagram

```mermaid
graph TD
    A[Users (Q&C Team/Clients)] --> B(Frontend);
    B --> C{Backend API};
    C --> D[(Database)];
    C --> E(AI Modules API);
    F[External Mailboxes] --> G(Lambda - Email Sync);
    G --> C;
    G --> D;
    E --> H(AI Processing);
```

## Key Interactions

*   Users interact primarily with the **Frontend**.
*   The **Frontend** communicates with the **Backend API** for data and actions.
*   The **Backend API** orchestrates calls to **AI Modules** for intelligent processing.
*   **Lambda Functions** handle asynchronous tasks like ingesting emails from external mailboxes and processing them, likely interacting with the **Backend API** and the **Database**.

*(Details about specific module interactions will be documented within each module's section.)* 