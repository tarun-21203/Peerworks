# PeerWork — Technical Documentation

This directory contains the official technical documentation and finalized design artifacts for the PeerWork application.

PeerWork is a Dalhousie-focused peer-to-peer job board where students can create project/job postings, discover opportunities, apply to postings, review applications, and receive application and matching notifications.

## Documentation Structure

| Document | Purpose |
|---|---|
| [Application Architecture](ARCHITECTURE.md) | Frontend, REST API, Spring Boot layers, security, database, and email service architecture |
| [User Flow](USER_FLOW.md) | Complete user journey and page/navigation workflows |
| [Data Flow](DATA_FLOW.md) | Request/response flow between pages, APIs, backend layers, database, and notification services |
| [Database Design](DATABASE.md) | ER design, tables, attributes, relationships, status values, and design rationale |
| [REST API Documentation](API_DOCUMENTATION.md) | API conventions, endpoints, authentication, authorization, request/response formats, and backend API structure |

## Finalized Design Images

### Application Architecture

![PeerWork Application Architecture](images/peerwork-application-architecture.png)

Shows the application architecture only: React + TypeScript frontend, REST API, Spring Boot backend layers, MySQL, and Spring Boot Mail/SMTP.

### Complete User Journey

![PeerWork Complete User Journey](images/peerwork-user-journey.png)

Shows the complete page-level user journey from landing/sign-up/login through postings, applications, profile, and notifications.

### Database Schema

![PeerWork Database Schema](images/peerwork-database-schema.png)

Shows the finalized nine-table relational database design and its relationships.


## Source Design Artifact

`PeerWork-Database-Design.pdf` contains the database design, data-flow design, and API structure baseline used for this documentation.

## Architecture Principle

Every feature should follow the application layering rule:

```text
React → REST API → Controller → Service → Repository → MySQL
```

Responses travel back through the corresponding layers, with DTOs used at the API boundary rather than exposing JPA entities directly.

## Current API Version

```text
/api/v1
```

Development base URL:

```text
http://localhost:8080/api/v1
```
