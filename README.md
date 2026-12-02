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

    subgraph APPLICATION["APPLICATION LAYER"]
        D["React.js Frontend"]
        E["FastAPI Backend"]
        F["JWT Authentication"]
    end

    subgraph DATA["DATABASE LAYER"]
        G[("SQLite Database")]
    end

    subgraph LAB["CONTAINER LAB LAYER"]
        H["Docker Engine"]
        I["Python Lab"]
        J["Web Development Lab"]
        K["DevOps Lab"]
    end

    A --> D
    B --> D
    C --> D
    D <-->|REST API| E
    E --> F
    E <-->|Read / Write| G
    E -->|Lab Management| H
    H --> I
    H --> J
    H --> K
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