# Build-a-Book

Turn photos of a child and their favorite toys into an illustrated storybook that a parent can review, edit and (in demo mode) order in print.

**Status:** foundation in place. Accounts, database and private file storage work; book creation is next.

## Run it locally

Needs Node 22 and Docker.

```bash
nvm use
npm install
cp .env.example .env.local
npm run services      # Postgres, file storage and a mail catcher, in Docker
npm run setup         # create tables and the storage bucket
npm run dev
```

The app runs at http://localhost:3000. Sign-up emails are caught at http://localhost:8025, not sent.

## Checks

`npm run lint`, `npm run typecheck`, `npm test` (needs the Docker services running)

## Trying the outside services

- `npm run try:images -- photo.jpg Maya child bunny.jpg Bun toy` tests whether characters stay recognizable. It needs `OPENAI_API_KEY`, costs real money, and sends the photos to OpenAI. Results go to `.spike/`, which git ignores.
- `npm run try:lulu` checks the book format and price in Lulu's sandbox. It creates no print job.
