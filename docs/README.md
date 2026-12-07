# PeerWork — Technical Documentation

This directory holds the technical documentation and design artifacts for
PeerWork, the Dalhousie peer-to-peer job board. Setup, dependencies, build,
test and deployment instructions are in the [project README](../README.md).

## Documentation Structure

| Document | Purpose |
|---|---|
| [Usage Scenarios](USAGE_SCENARIOS.md) | Every implemented feature as a step-by-step scenario, with a table mapping all 48 user stories to their scenario |
| [User Flow](USER_FLOW.md) | Page-level user journey, navigation, and the admin suspension and dispute flows |
| [Application Architecture](ARCHITECTURE.md) | Frontend routes, backend packages and layers, security, email, DTO and API boundaries |
| [REST API Documentation](API_DOCUMENTATION.md) | Every endpoint: request and response formats, authorization and error codes |
| [Database Design](DATABASE.md) | Tables, columns, relationships, status values, migrations and design rationale |
| [Data Flow](DATA_FLOW.md) | How requests and data move between pages, APIs, services, the database and the mail server |
| [Deployment](DEPLOYMENT.md) | CI deploy job, one-time VM provisioning, CI/CD variables, verification |
| [Security](SECURITY.md) | Branch protection, merge request approvals, secrets and application security |
| [Code quality reports](quality/) | DesigniteJava smell reports for the whole backend per category (`quality/codebase/`: architecture, design, implementation) and one CSV per story, each finding with a disposition and justification |

The `design/` folder keeps the design specs and implementation plans
written before the booking and milestone stories (US-32 to US-35) were built.

## Design Images

### Application Architecture

![PeerWork Application Architecture](images/peerwork-application-architecture.png)

The React + TypeScript frontend, the REST API, the Spring Boot backend
layers, MySQL, and Spring Boot Mail/SMTP.

### User Flow

![PeerWork User Flow](images/peerwork-user-flow.png)

The page-level user journey from landing, sign-up and login through
postings, applications, profile and notifications.

### Database Schema

![PeerWork Database Schema](images/peerwork-database-schema.png)

The core relational design (users, profiles, interest and skill tags,
postings, applications, notifications). The tables added later for reviews,
messaging, projects and payments are described in [Database Design](DATABASE.md).

## Architecture Principle

Every feature follows the application layering rule:

```text
React → REST API → Controller → Service → Repository → MySQL
```

Responses travel back through the corresponding layers, with DTOs used at the
API boundary rather than exposing JPA entities directly.

## Current API Version

```text
/api/v1
```

Development base URL:

```text
http://localhost:8080/api/v1
```
