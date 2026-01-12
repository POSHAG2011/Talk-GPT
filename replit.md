# replit.md

## Overview

TalkGPT is an AI-powered chat application that allows users to have conversations with an AI assistant. The application features a clean, modern interface with conversation management, message history, and real-time AI responses powered by OpenAI's API through Replit's AI Integrations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state and caching
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (light/dark mode support)
- **Build Tool**: Vite for development and production builds

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with tsx for TypeScript execution
- **API Pattern**: RESTful endpoints under `/api/*` prefix
- **Authentication**: Replit Auth integration (currently disabled, uses anonymous user fallback)

### Data Storage
- **Database**: PostgreSQL via `DATABASE_URL` environment variable
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts` exports models from `shared/models/`
- **Migrations**: Managed via `drizzle-kit push`

### Key Data Models
- **Users**: Stores user profiles with Replit Auth integration
- **Conversations**: Chat sessions tied to users with titles
- **Messages**: Individual messages within conversations (role: user/assistant)
- **Sessions**: PostgreSQL-backed session storage for authentication

### AI Integration
- **Provider**: OpenAI API via Replit AI Integrations
- **Chat**: GPT models for conversational responses
- **Image Generation**: gpt-image-1 model for image creation
- **Configuration**: Uses `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL` environment variables

### Project Structure
```
client/           # React frontend
  src/
    components/   # UI components (shadcn + custom)
    pages/        # Route pages (Home, Chat, Login)
    hooks/        # Custom React hooks
    lib/          # Utilities and query client
server/           # Express backend
  replit_integrations/  # Modular integrations (auth, chat, image, batch)
  db.ts           # Database connection
  routes.ts       # API route registration
  storage.ts      # Data access layer
shared/           # Shared code between client/server
  schema.ts       # Drizzle schema exports
  models/         # Database table definitions
  routes.ts       # API route type definitions
```

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via `DATABASE_URL` environment variable
- **connect-pg-simple**: Session storage in PostgreSQL

### AI Services
- **OpenAI API**: Chat completions and image generation via Replit AI Integrations
- Environment variables: `AI_INTEGRATIONS_OPENAI_API_KEY`, `AI_INTEGRATIONS_OPENAI_BASE_URL`

### Authentication
- **Replit Auth (OIDC)**: OAuth-based authentication using Replit accounts
- Environment variables: `ISSUER_URL`, `REPL_ID`, `SESSION_SECRET`

### Key NPM Packages
- **drizzle-orm / drizzle-kit**: Database ORM and migration tooling
- **@tanstack/react-query**: Server state management
- **openai**: OpenAI API client
- **express-session**: Session middleware
- **passport / openid-client**: Authentication handling
- **react-markdown**: Rendering AI responses with formatting