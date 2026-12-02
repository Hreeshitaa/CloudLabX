# CloudLabX

### Cloud-Based Virtual Laboratory for Academic Learning

CloudLabX is a cloud-oriented virtual laboratory platform designed to provide students with on-demand, isolated computing environments for performing academic experiments and practical exercises.

The platform provides a centralised academic lab management system where HODs/Administrators manage users and academic structures, faculty create and evaluate experiments, and students access practical lab environments to complete their assigned work.

By integrating academic management, experiment workflows, and Docker-based containerisation, CloudLabX aims to simplify practical learning while reducing the need for students to configure complex development environments on their personal machines.

---

## 1. Project Overview

Traditional academic laboratories often require dedicated infrastructure, manual software installation, and individual system configuration. These limitations can make practical learning difficult to manage and scale.

CloudLabX addresses these challenges by providing a platform where:

- Administrators manage students, faculty, departments, divisions, and subjects.
- Faculty create, publish, and evaluate academic experiments.
- Students access assigned experiments and launch virtual lab environments.
- Docker containers provide isolated execution environments for practical activities.
- Lab resources can be managed throughout the experiment lifecycle.

The platform brings academic administration and practical computing activities together in a single application.

## 2. Key Features

### 2.1 Role-Based Access Control

CloudLabX provides separate interfaces and functionality for three user roles:

- **HOD / Administrator:** Manages academic records, user accounts, faculty assignments, and platform-level activities.
- **Faculty:** Accesses assigned subjects, creates experiments, publishes practical assignments, and evaluates student submissions.
- **Students:** Views assigned experiments, launches lab environments, performs practical exercises, and submits completed work.

### 2.2 Academic Management

The administrative module provides centralised management of academic information.

- Create and manage student and faculty accounts.
- Organise students by department, academic year, and division.
- Manage academic subjects.
- Assign faculty members to subjects.
- Maintain structured academic records.

### 2.3 Experiment Management

Faculty members can create and manage practical academic experiments.

Each experiment can include:

- Experiment title and description.
- Theoretical background.
- Practical instructions.
- Submission deadlines.
- Maximum marks.
- Publication status.

Published experiments become accessible to the relevant students through their dashboard.

### 2.4 On-Demand Virtual Lab Environments

Students can launch virtual environments to perform their practical work.

- Launch environments associated with practical experiments.
- Access browser-based development tools.
- Work within isolated execution environments.
- Perform coding and practical activities without requiring complex local installations.
- Manage the lab lifecycle through the platform.

### 2.5 Docker-Based Containerisation

Docker is used to provision isolated lab environments.

Containerisation helps separate individual lab execution environments and provides a structured approach to managing the software dependencies required for practical activities.

### 2.6 Submission and Evaluation

CloudLabX supports the academic submission and evaluation workflow.

- Students submit their completed practical work.
- Faculty members review student submissions.
- Faculty can assign marks and provide feedback.
- Submission status helps track the evaluation process.

### 2.7 Administrative Analytics

The administrative dashboard provides an overview of platform activity and academic information through centralised analytics and dashboard metrics.

## 3. System Architecture

CloudLabX follows a layered architecture connecting the user interface, application services, academic management modules, database, and container-based computing infrastructure.

The architecture separates user interactions from backend processing and lab environment provisioning.

```mermaid
flowchart TB

    subgraph USERS["USER LAYER"]
        A["HOD / Admin"]
        B["Faculty"]
        C["Students"]
    end

    subgraph APP["APPLICATION LAYER"]
        D["React.js Frontend"]
        E["FastAPI Backend"]
        F["JWT Authentication"]
    end

    subgraph SERVICES["CORE SERVICES"]
        G["Academic Management<br/>User Accounts<br/>Departments and Divisions<br/>Subjects and Faculty Assignment"]

        H["Experiment Management<br/>Experiment Creation<br/>Experiment Publishing<br/>Submission Evaluation"]

        I["Lab Management<br/>Environment Provisioning<br/>Lab Access<br/>Container Cleanup"]
    end

    subgraph INFRA["DATA AND COMPUTE LAYER"]
        J[("SQLite Database")]
        K["Docker Engine"]
        L["On-Demand Lab Containers"]
    end

    A --> D
    B --> D
    C --> D

    D <-->|REST API| E
    E <--> F

    E --> G
    E --> H
    E --> I

    G <--> J
    H <--> J
    I <--> J

    I --> K
    K --> L

    classDef users fill:#e8f0ff,stroke:#4775c5,color:#172b4d
    classDef app fill:#e8f7f1,stroke:#32936f,color:#164b38
    classDef services fill:#fff4e5,stroke:#d69b45,color:#65420c
    classDef infrastructure fill:#f1eaff,stroke:#8965c4,color:#38245c

    class A,B,C users
    class D,E,F app
    class G,H,I services
    class J,K,L infrastructure
```

### Architecture Workflow

1. **User Layer:** HOD/Admin, faculty, and students interact with the platform through their respective dashboards.
2. **Application Layer:** The React frontend communicates with the FastAPI backend through REST API requests. JWT is used for authentication.
3. **Core Services:** The backend handles academic management, experiment workflows, submissions, and lab provisioning.
4. **Data and Compute Layer:** SQLite stores application data, while Docker manages the creation and execution of isolated lab containers.

## 4. Technology Stack

| Component               | Technology            |
| ----------------------- | --------------------- |
| Frontend                | React.js              |
| Frontend Build Tool     | Vite                  |
| Backend                 | Python                |
| Backend Framework       | FastAPI               |
| Database                | SQLite                |
| Authentication          | JSON Web Tokens (JWT) |
| Containerisation        | Docker                |
| Development Environment | Visual Studio Code    |
| Version Control         | Git and GitHub        |

## 5. Application Screenshots

The following screenshots demonstrate the major interfaces and workflows implemented in CloudLabX, covering administrative operations, faculty experiment management, student activities, and virtual lab execution.

### 5.1 Login Interface

The login interface provides a centralised authentication entry point for HOD/Administrators, faculty, and students. Users are directed to their respective dashboards according to their assigned roles.
![Login](screenshots/login.png)


### 5.2 HOD / Administrator Dashboard

The administrator dashboard provides access to the academic management functionalities of the platform. It serves as the central interface for managing users and academic structures.
![Admin Dashboard](screenshots/admin-dashboard.png)


### 5.3 Faculty Dashboard

The faculty dashboard provides access to assigned subjects and experiment management functionalities. Faculty members can manage their academic activities and monitor student submissions.
![Faculty Dashboard](screenshots/faculty-dashboard.png)


### 5.4 Experiment Creation

This interface demonstrates how faculty members create practical experiments by entering the experiment details, theoretical background, instructions, deadlines, and maximum marks before publishing them for students.
![Create Experiment](screenshots/create-experiment.png)


### 5.5 Student Dashboard

The student dashboard provides access to assigned subjects, available experiments, and relevant academic activities. It acts as the starting point for students to access their practical learning tasks.
![Student Dashboard](screenshots/student-dashboard.png)


### 5.6 Student Experiment View

Students can view the details of an assigned experiment, including its theoretical content, practical instructions, and submission requirements. This interface connects academic instructions with practical execution.
![Student Experiment](screenshots/student-experiment.png)


### 5.7 Browser-Based VS Code Environment

CloudLabX provides access to a browser-based Visual Studio Code development environment within the virtual lab. Students can write, edit, and manage their code while performing practical exercises.
![VS Code](screenshots/vscode-environment.png)


### 5.8 Online Compiler

The online compiler interface allows students to write and execute code within the lab environment. It supports practical programming activities without requiring a separate local compiler installation.
![Online Compiler](screenshots/online-compiler.png)


### 5.9 Administrative Analytics

The analytics interface provides administrators with a consolidated view of relevant academic and platform information. It helps monitor activity and understand the overall usage of CloudLabX.
![Admin Analytics](screenshots/analytics-admin.png)


### 5.10 Lab Creation and Management

This interface demonstrates the lab creation workflow used to provision virtual environments for practical activities. It represents the connection between academic experiments and the computing resources required to execute them.
![Lab Creation](screenshots/lab-creation.png)


## 6. Current Implementation Status

CloudLabX is currently implemented as a locally hosted, Docker-based virtual laboratory platform.

The current implementation includes:

- React-based frontend with role-specific dashboards.
- FastAPI backend for application logic and API operations.
- SQLite database for persistent application data.
- JWT-based authentication.
- Academic management for students, faculty, departments, and subjects.
- Faculty-driven experiment creation and management.
- Student experiment access and submission workflows.
- Docker-based virtual lab provisioning.
- Browser-based development and coding environments.
- Administrative analytics.

The application currently runs in a local development environment, with Docker handling the lab container execution workflow.

## 7. Future Scope

The following enhancements are planned for future development:

- **Cloud Deployment:** Deploy the application and supporting infrastructure on AWS EC2.
- **Cloud Infrastructure Integration:** Explore cloud-based storage and infrastructure management.
- **Scalability:** Introduce improved resource allocation and management for concurrent lab sessions.
- **Container Orchestration:** Explore Kubernetes for managing lab containers at scale.
- **Monitoring:** Implement enhanced monitoring of resource utilisation and lab activity.
- **Lifecycle Automation:** Further improve automated environment provisioning, termination, and resource cleanup.

## 8. Project Objective

The primary objective of CloudLabX is to make practical technical education more accessible by providing students with flexible, isolated, and on-demand computing environments.

By combining academic experiment management with containerised lab infrastructure, CloudLabX aims to reduce environment setup complexity and create a more structured approach to practical learning.

---

**CloudLabX**
*Learn. Experiment. Build.*
