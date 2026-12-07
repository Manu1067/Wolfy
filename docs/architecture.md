# WOLFY Architecture

## System context

The React frontend communicates with the Spring Boot backend for campus, catalogue, scheduling, and order APIs. The MCP adapter exposes integration tools and forwards approved operations to backend services. The AI service contains the Gemini integration boundary and must keep API keys on the server.

## Components

- Frontend: presentation, Zustand state, TanStack Query server state, Framer Motion, Tailwind CSS.
- Backend: authenticated REST APIs, JPA/PostgreSQL persistence, Flyway migrations, security, health checks, CORS.
- MCP adapter: official MCP SDK tools for external agent integrations.
- AI service: server-side Gemini proxy and future Foxy conversational endpoints.
- PostgreSQL: transactional application data.

## Phase boundaries

This phase establishes runnable infrastructure and contracts. Restaurant search, ordering, scheduled delivery, payments, authentication, and Swiggy integration are intentionally not implemented.

## Security

Secrets stay in environment variables. CORS is origin allowlisted. The backend denies endpoints except explicitly public health routes. Production authentication and authorization require implementation before business APIs are enabled.
