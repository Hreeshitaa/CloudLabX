# CloudLabX – Cloud-Based Virtual Laboratory Platform

**A cloud-based academic laboratory platform that enables students to perform practical experiments in isolated virtual environments.**

## Overview

CloudLabX is a cloud-based virtual laboratory platform designed to provide college students with access to practical programming and technology experiments through a centralised web application.

The platform allows students to select academic experiments and launch dedicated virtual lab environments without requiring complex local software installations.

It provides separate interfaces and functionality for HOD/Admins, faculty members and students, supporting academic management, experiment creation, practical execution and submission.

The project uses containerisation to provide isolated laboratory environments and aims to make practical learning more accessible, organised and scalable.

## Problem Statement

Traditional academic laboratories can face several limitations:

- Dependence on physical laboratory infrastructure.
- Software installation and configuration difficulties.
- Limited access to computing resources.
- Challenges in managing practical assignments and submissions.
- Difficulty providing consistent development environments to students.

CloudLabX aims to address these challenges through a centralised virtual laboratory platform.

## Objectives

- Provide students with browser-accessible practical laboratory environments.
- Enable faculty members to create and manage academic experiments.
- Allow administrators to manage students, faculty and academic subjects.
- Use Docker-based environments for isolated practical execution.
- Simplify experiment submissions, evaluation and feedback.
- Explore cloud-based deployment and resource management.

## Key Features

### HOD / Admin Dashboard
- Manage student and faculty accounts.
- Assign students to academic divisions and subjects.
- Manage academic information.
- Control access to the platform.

### Faculty Dashboard
- View assigned subjects.
- Create and publish practical experiments.
- Add experiment theory and instructions.
- Set submission deadlines and maximum marks.
- Review student submissions and provide feedback.

### Student Dashboard
- Access assigned subjects and experiments.
- View experiment instructions and deadlines.
- Launch virtual laboratory environments.
- Complete practical exercises.
- Submit work for faculty evaluation.

### Virtual Laboratory Environments
- Docker-based isolated environments.
- Experiment-oriented lab provisioning.
- Support for practical programming and technology exercises.
- Resource cleanup when a laboratory session ends.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Database | SQLite |
| Authentication | JWT-based authentication |
| Containerisation | Docker |
| API Communication | REST APIs |
| Development Tools | Visual Studio Code, Docker Desktop, Git |

## System Architecture

CloudLabX follows a frontend-backend architecture.

1. The React frontend provides the user interface.
2. The FastAPI backend handles authentication, academic management and application logic.
3. SQLite stores application data.
4. Docker provides isolated environments for practical experiments.
5. The frontend communicates with the backend through API endpoints.

**Architecture diagram:** Add your architecture diagram here.

## Project Workflow

1. HOD/Admin creates student and faculty accounts.
2. Students are assigned academic details and subjects.
3. Faculty members create experiments with instructions and deadlines.
4. Students access their assigned experiments.
5. Students launch the required virtual laboratory environment.
6. Students complete the practical exercise and submit their work.
7. Faculty members evaluate submissions and provide feedback.

## Project Structure

```text
CloudLabX/
│
├── backend/
│   ├── main.py
│   ├── auth_security.py
│   └── kubernetes_api.py
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       └── main.jsx
│
├── docker/
│   ├── java/
│   ├── jupyter/
│   └── sql/
│
├── lab-images/
│   ├── python-lab/
│   ├── web-lab/
│   └── devops-lab/
│
├── build-environments.ps1
├── .gitignore
└── README.md
```

## Local Setup and Installation

**Prerequisites**

- Python
- Node.js and npm
- Docker Desktop
- Git

**1. Clone the repository**

```bash
git clone https://github.com/Hreeshitaa/CloudLabX.git
cd CloudLabX
```

**2. Backend setup**

Add the verified backend dependency installation and startup instructions here.

**3. Frontend setup**

```bash
cd frontend
npm install
npm run dev
```

**4. Docker setup**

Ensure Docker Desktop is running and build the required lab images using the project's verified build instructions.

**Note:** Complete backend setup instructions and Docker build commands should be added after verifying the current project configuration.

## Screenshots

Add actual screenshots of the following:

- Login page
- HOD/Admin dashboard
- Faculty dashboard
- Student dashboard
- Virtual laboratory environment

## Future Enhancements

- Deployment on Amazon Web Services (AWS).
- Cloud-based infrastructure for laboratory environments.
- Improved resource allocation and automatic scaling.
- Enhanced monitoring and resource management.
- Support for additional practical laboratory environments.

## Project Status

CloudLabX is currently being developed and tested in a local Docker-based environment. Cloud deployment is planned as a future enhancement.

## Author

**Hreeshitaa**

B.Tech Information Technology  
Minor in Cloud Computing

GitHub: [Hreeshitaa](https://github.com/Hreeshitaa)