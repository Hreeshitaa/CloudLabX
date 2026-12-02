# CloudLabX ☁️
### Cloud-Based Virtual Laboratory for Academic Learning

CloudLabX is a virtual laboratory platform designed to provide students with on-demand, containerised environments for performing academic experiments.

It allows faculty to create and manage experiments while students can launch isolated lab environments, complete practical tasks, and submit their work through a centralised platform.

## ✨ Key Features

- **Role-Based Access:** Separate dashboards for HOD/Admin, faculty, and students.
- **Experiment Management:** Faculty can create experiments with theory, instructions, deadlines, and marks.
- **On-Demand Lab Environments:** Students can launch virtual environments for practical work.
- **Containerisation:** Docker provides isolated environments for different lab activities.
- **Academic Management:** Organise students, subjects, divisions, and faculty.
- **Submission & Evaluation:** Students submit their work, while faculty can evaluate submissions and provide feedback.

## 🏗️ High-Level Architecture

CloudLabX follows a layered architecture connecting the frontend, backend, database, and container-based lab environments.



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




## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Database | SQLite |
| Authentication | JWT |
| Containerisation | Docker |
| Development Tools | VS Code, Git, GitHub |

## 📸 Project Screenshots

<!-- ADD PROJECT SCREENSHOTS HERE -->

## 🚀 Current Implementation

CloudLabX is currently implemented as a local Docker-based virtual laboratory platform. The backend manages application operations and communicates with Docker to provision lab environments.

## ☁️ Future Scope

- Deploy the platform on **AWS EC2**.
- Explore cloud-based storage and infrastructure management.
- Improve resource allocation and automated lab lifecycle management.
- Explore scalable orchestration and monitoring solutions.

## 🎯 Project Objective

To make practical technical education more accessible by providing students with flexible, isolated, and on-demand virtual laboratory environments without requiring complex local setups.

---

**CloudLabX** — Learn, Experiment, Build.