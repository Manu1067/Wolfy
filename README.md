# WOLFY

WOLFY is a college-connected scheduled food delivery platform. This monorepo hosts the React frontend, Spring Boot backend, MCP adapter, and Gemini AI service.

## Structure

- `frontend/` – React, TypeScript, Vite, Tailwind CSS
- `backend/` – Java 21, Spring Boot 3, PostgreSQL, Flyway
- `mcp-adapter/` – Node.js/TypeScript MCP integration adapter
- `ai-service/` – secure backend shell for Gemini integration
- `docs/` – architecture and product design documents
- `infrastructure/` – Docker Compose configuration

## Local development

1. Copy `.env.example` to `.env` and set local secrets.
2. Start infrastructure:
   `docker compose --env-file .env -f infrastructure/docker-compose.yml up --build`
3. Frontend:
   `cd frontend && npm install && npm run dev`
4. Backend directly:
   `cd backend && ./mvnw spring-boot:run`
5. MCP adapter:
   `cd mcp-adapter && cp .env.example .env && npm install && npm run dev`
6. AI service:
   `cd ai-service && cp .env.example .env && npm install && npm run dev`

## Health endpoints

- Backend: `GET http://localhost:8080/api/v1/health`
- Actuator: `GET http://localhost:8080/actuator/health`
- MCP adapter: `GET http://localhost:8090/health`
- AI service: `GET http://localhost:8091/health`
