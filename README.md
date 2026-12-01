<div align="center">
  <img src="frontend/public/Logo.svg" alt="Stovo" width="96" />
  <h1>Stovo</h1>
  <p><strong>Self-hosted team communication and collaboration</strong></p>
  <p>Messaging, meetings, files, and shared plans in one workspace.</p>
  <p>
    <a href="LICENSE"><img alt="Apache 2.0 license" src="https://img.shields.io/badge/Apache_2.0-343B4A?style=flat-square" /></a>
    <a href="https://github.com/stovo-team/stovo/actions/workflows/docs-validation.yml"><img alt="Documentation and deployment checks" src="https://github.com/stovo-team/stovo/actions/workflows/docs-validation.yml/badge.svg?branch=master" /></a>
  </p>
  <p><a href="https://stovo.cc">Website</a> &nbsp;·&nbsp; <a href="#quick-start">Quick start</a> &nbsp;·&nbsp; <a href="docs/README.md">Documentation</a> &nbsp;·&nbsp; <a href="#community-and-contributing">Community</a></p>
</div>

> Your company's private workspace. On your terms.

## Quick start

### Self-host with Docker Compose

Use a Linux host with Docker Engine, Docker Compose 2.24.4 or newer, and a domain pointing to the host. Allow inbound TCP on ports 80 and 443 for HTTPS. The [Compose guide](docs/self-hosting/docker-compose.md) covers the additional network settings required for calls.

```sh
git clone https://github.com/stovo-team/stovo.git
cd stovo
cp .env.example .env
```

Set your domain, public URLs, and deployment secrets in `.env` using the [configuration table](docs/self-hosting/docker-compose.md#configure-and-start). Then validate the configuration and start the stack. Compose builds the application images from the checkout.

```sh
docker compose --project-directory . -f deploy/compose/production-bluegreen.yml --profile disabled --env-file .env config --quiet
docker compose --project-directory . -f deploy/compose/production-bluegreen.yml --profile disabled --env-file .env up -d --build
```

Open `https://<APP_DOMAIN>` and complete the [first-owner setup](docs/administration/getting-started.md). The owner can then invite teammates.

### Deploy with Kubernetes

For an existing cluster, use the [Helm guide](docs/self-hosting/kubernetes.md) to configure your application images, database, Redis services, ingress, and storage.

### Try the web app locally

Use Node.js 22.22 or later to run the web frontend with sample data. Run these commands from the repository root.

```sh
npm --prefix frontend ci
npm --prefix frontend run dev:mock
```

Open [http://127.0.0.1:5174/app/chats](http://127.0.0.1:5174/app/chats). The [developer guide](docs/engineering/getting-started.md) also covers building both components from source.

## What you can do with Stovo

| Capability | How teams use it |
| --- | --- |
| **Team messaging** | Talk in channels, group chats, and direct messages. Search past conversations and schedule messages or reminders. |
| **Voice and video** | Meet from a chat, share your screen, and invite guests when guest access is configured. |
| **File storage** | Find attachments and direct uploads together in Storage. |
| **Planning** | Coordinate shared plans and manage attendees. |
| **Collaboration** | Work together in Canvas documents, collect votes with polls, and track tasks with checklists. |
| **Workspace administration** | Invite members and manage roles and access from your own instance. |

## Why Stovo?

- **Run the workspace on your infrastructure.** Choose where the application and its data live, and manage access and backups for your deployment.
- **Keep discussions and follow-up together.** Move from a chat to a call, find the files already shared there, and record decisions in a shared Canvas.
- **Inspect and build the source.** The server and web client in this repository are published under the [Apache License 2.0](LICENSE).

## See Stovo in action

The previews below are recorded from the interactive [Stovo landing page](https://stovo.cc). They use **fictional data and illustrative interface mockups**; their example messages, integrations and status labels are not statements about deployed features or performance.

### Keep the conversation moving

Bring the right people together in direct and group chats. Search messages, reply in context, react, share attachments, and schedule messages or reminders for later.

![Animated landing-page preview of team conversations](docs/assets/readme/conversations.gif)

### Keep every file in reach

Files shared in conversations can be found again in Storage alongside direct uploads. Use checklists, polls and shared Canvas documents to keep work close to the conversation.

![Animated landing-page preview of file collections and filters](docs/assets/readme/files.gif)

### Turn updates into a plan

Coordinate with shared plans and attendees, then move into voice or video calls when a message isn't enough. Calls support screen sharing and guest meeting links when configured.

![Animated landing-page preview of team plans](docs/assets/readme/plans.gif)

### Revisit the conversation

Call history helps teams revisit past calls. Transcription and related features depend on instance configuration and an external provider. The following landing-page mockup illustrates a possible notes experience; it is not a feature-by-feature representation of the current interface.

![Animated landing-page mockup of call notes and action items](docs/assets/readme/call-notes.gif)

<div align="center"><a href="https://stovo.cc"><strong>Explore the interactive previews at stovo.cc →</strong></a></div>

## Architecture and documentation

Stovo combines a React and TypeScript web client with a Go backend. The single-host stack uses PostgreSQL for application data, Redis for cache and background jobs, and MinIO for file storage. LiveKit and Coturn support calls. See the [production service diagram](docs/architecture/subsystems.md#production-compose-service-flow) and subsystem map for the full topology.

| Looking for | Start here |
| --- | --- |
| Using a workspace | [User guide](docs/user-guide/getting-started.md) |
| Inviting members and managing access | [Workspace administration](docs/administration/getting-started.md) |
| Configuring, upgrading, or backing up a deployment | [Docker Compose](docs/self-hosting/docker-compose.md) · [Kubernetes and Helm](docs/self-hosting/kubernetes.md) |
| Building and testing changes | [Developer guide](docs/engineering/getting-started.md) · [End-to-end tests](e2e/README.md) |

See the [documentation index](docs/README.md) for more guides.

## Community and contributing

Stovo is under active development. Use [GitHub Discussions](https://github.com/stovo-team/stovo/discussions) for questions and ideas, or [open an issue](https://github.com/stovo-team/stovo/issues/new/choose) to report a bug or request a feature.

To contribute code, tests, or documentation, start with the [contributor guide](CONTRIBUTING.md). For suspected vulnerabilities, follow the private reporting instructions in the [security policy](SECURITY.md).

## License

The code in this repository is licensed under the [Apache License 2.0](LICENSE).
