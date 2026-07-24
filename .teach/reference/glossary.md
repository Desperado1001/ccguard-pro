# Reference: Glossary

A quick lookup of terms used in ccguard and this project.

## Project

| Term | Meaning |
|------|---------|
| **ccguard** | The CLI tool you're building. Short for "coding cost guard". |
| **Phase 1** | The first slice of work: core CLI with status, session, check, init, etc. |
| **Dual-track** | Two separate displays: subscription quota % and shadow price. Never mixed. |

## Code

| Term | Meaning |
|------|---------|
| **Collector** | A module that fetches data from one source (e.g. Codex API, GLM API, local files). |
| **Aggregator** | The core brain that combines all collector outputs into one view model. |
| **CLI** | Command-line interface. You type commands and it prints results. |
| **Source binding** | A config rule saying "sessions from tool X count against plan Y". |
| **Shadow price** | Estimated cost in USD/CNY based on tokens, not the real subscription charge. |
| **Dashboard scraping** | Fetching data by reading a webpage's HTML, used when no official API exists. OpenCode Go uses this to get quota. |
| **Auth cookie** | A browser cookie that proves you are logged in. Used for dashboard scraping. It expires and must be copied again. |
| **Workspace ID** | Your OpenCode workspace identifier, found in the URL when you open the dashboard. |
| **Status** | The main `ccguard status` command showing all quotas. |
| **Session** | One continuous chat with an AI agent. |
| **Turn** | One message pair in a session (you ask, AI answers). |

## Process

| Term | Meaning |
|------|---------|
| **PRD** | Product Requirements Document. What the product should do. |
| **ADR** | Architecture Decision Record. Why one important design choice was made. |
| **Plan** | The implementation plan that breaks work into small tasks. |
| **TDD** | Test-Driven Development. Write a test first, then make it pass. |
