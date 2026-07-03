FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Vite needs these at build time to inject into the frontend bundle
# These are public keys (anon key), safe to include in the image
ENV VITE_SUPABASE_URL=https://upbrkzmaasxjgzsejawp.supabase.co
ENV VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVwYnJrem1hYXN4amd6c2VqYXdwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc5MjI1MjgsImV4cCI6MjA4MzQ5ODUyOH0.P62sxbcPTqfykoPLTlQ8qXAOBBr3lUplREkAONluRtY
ENV VITE_WEBHOOK_BASE_URL=https://app-ventturehealth.g1qdop.easypanel.host

RUN npm run build

EXPOSE 3000

CMD ["node", "server/index.js"]
