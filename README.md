# Music Generator Backend

A Node.js and Express backend service that integrates with the Suno API for music generation and Supabase for data storage.

## Prerequisites

- Node.js (v14 or higher)
- npm (v6 or higher)
- Supabase account
- Suno API access

## Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in the required environment variables
4. Set up your Supabase database with the following table:
   ```sql
   CREATE TABLE generated_music (
     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
     prompt TEXT NOT NULL,
     duration INTEGER NOT NULL,
     audio_url TEXT,
     status TEXT NOT NULL,
     created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
   );
   ```

## Running the Application

- Development:
  ```bash
  npm run dev
  ```
- Production:
  ```bash
  npm start
  ```

The server will start on `http://localhost:3000` by default.

## API Endpoints

- `GET /health` - Health check endpoint
- `POST /api/generate-music` - Generate music with a prompt
  - Body: `{ "prompt": "your music description", "duration": 30 }`
- `GET /api/music` - Get all generated music tracks

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```
PORT=3000
NODE_ENV=development
SUNO_API_KEY=your_suno_api_key_here
SUNO_BASE_URL=https://suno-api.example.com
SUPABASE_URL=your_supabase_url_here
SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here
```

## Development

- The project uses `nodemon` for development with hot-reloading
- Follows RESTful API conventions
- Uses async/await for asynchronous operations
- Implements proper error handling and logging

## Deployment

1. Set `NODE_ENV=production` in your production environment
2. Make sure all environment variables are properly set
3. Use a process manager like PM2 for production
4. Set up proper CORS configuration for your frontend domain
# music-generator-backend
