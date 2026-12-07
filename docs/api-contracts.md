# WOLFY API Contracts

## Backend

### Health

`GET /api/v1/health`

Response:

```json
{
  "status": "UP",
  "service": "wolfy-backend",
  "timestamp": "ISO-8601 timestamp"
}
```

### Actuator health

`GET /actuator/health`

## MCP adapter

`GET /health` — adapter liveness

`GET /api/v1/tools` — currently returns an empty tool list

## AI service

`GET /health` — liveness and Gemini configuration presence

`POST /api/v1/chat` — placeholder; returns `501 NOT_IMPLEMENTED`

## Error format

Validation failures use HTTP 400 and include field-level messages. Unexpected failures use HTTP 500 with a generic client-safe message. External API credentials and provider details are never returned in API responses.
