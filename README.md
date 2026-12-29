# Build-a-Book

Turn photos of a child and their favorite toys into an illustrated storybook that a parent can review, edit and (in demo mode) order in print.

**Status:** parents can sign up, add a cast with photos, and have a story written, edited and approved. Pictures, PDFs and orders are next.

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

Story writing needs `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`. To work without it, set `AI_MODE=fake` in `.env.local` for a free canned story.

The app runs at http://localhost:3000. Sign-up emails are caught at http://localhost:8025, not sent.

## Checks

`npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e` (both need the Docker services; the browser test also needs `npm run build` first). Tests use canned stories and never call a paid service.

## Privacy

- Photos go only to OpenAI, never to Anthropic. Claude receives names, pronouns, notes and the story text. Claude Opus 5.6 requires 30-day data retention.
- Location and other metadata are removed from photos before they are stored.
- Deleting a book deletes its photos.

## Trying the outside services

- `npm run try:images -- photo.jpg Maya child bunny.jpg Bun toy` tests whether characters stay recognizable. It needs `OPENAI_API_KEY`, costs real money, and sends the photos to OpenAI. Results go to `.spike/`, which git ignores.
- `npm run try:lulu` checks the book format and price in Lulu's sandbox. It creates no print job.
