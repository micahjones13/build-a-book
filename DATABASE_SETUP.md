# Database Setup Guide

This guide will help you set up a PostgreSQL database for your Build-A-Book application.

## Option 1: Vercel Postgres (Recommended for Vercel Deployments)

### Steps:

1. **Create a Vercel account** (if you don't have one)
   - Go to [vercel.com](https://vercel.com) and sign up

2. **Create a new Vercel Postgres database**
   - In your Vercel dashboard, go to the "Storage" tab
   - Click "Create Database" → Select "Postgres"
   - Choose a name for your database
   - Select a region close to you
   - Click "Create"

3. **Get your connection string**
   - After creating the database, Vercel will provide you with:
     - `POSTGRES_URL` (for pooled connections - recommended)
     - `POSTGRES_URL_NON_POOLING` (for direct connections)

4. **Add to your `.env.local` file**
   ```env
   POSTGRES_URL=postgres://default:password@host:5432/database
   ```

5. **Initialize the database tables**
   ```bash
   npm run db:init
   ```

## Option 2: Supabase (Free Tier Available)

### Steps:

1. **Create a Supabase account**
   - Go to [supabase.com](https://supabase.com) and sign up

2. **Create a new project**
   - Click "New Project"
   - Fill in project details
   - Wait for the database to be provisioned (2-3 minutes)

3. **Get your connection string**
   - Go to Project Settings → Database
   - Find "Connection string" → "URI"
   - Copy the connection string (it looks like: `postgresql://postgres:[YOUR-PASSWORD]@db.xxx.supabase.co:5432/postgres`)

4. **Add to your `.env.local` file**
   ```env
   POSTGRES_URL=postgresql://postgres:password@db.xxx.supabase.co:5432/postgres
   ```

5. **Initialize the database tables**
   ```bash
   npm run db:init
   ```

## Option 3: Neon (Serverless Postgres - Free Tier)

### Steps:

1. **Create a Neon account**
   - Go to [neon.tech](https://neon.tech) and sign up

2. **Create a new project**
   - Click "Create Project"
   - Choose a name and region
   - Click "Create Project"

3. **Get your connection string**
   - After creating, you'll see a connection string
   - Copy it (it looks like: `postgresql://user:password@ep-xxx.region.aws.neon.tech/dbname`)

4. **Add to your `.env.local` file**
   ```env
   POSTGRES_URL=postgresql://user:password@ep-xxx.region.aws.neon.tech/dbname
   ```

5. **Initialize the database tables**
   ```bash
   npm run db:init
   ```

## Option 4: Local PostgreSQL (For Development)

### Steps:

1. **Install PostgreSQL locally**
   - macOS: `brew install postgresql@14`
   - Windows: Download from [postgresql.org](https://www.postgresql.org/download/)
   - Linux: `sudo apt-get install postgresql`

2. **Start PostgreSQL**
   ```bash
   # macOS
   brew services start postgresql@14
   
   # Linux
   sudo systemctl start postgresql
   ```

3. **Create a database**
   ```bash
   createdb buildabook
   ```

4. **Add to your `.env.local` file**
   ```env
   POSTGRES_URL=postgresql://localhost:5432/buildabook
   # Or with username/password:
   POSTGRES_URL=postgresql://your_username:your_password@localhost:5432/buildabook
   ```

5. **Initialize the database tables**
   ```bash
   npm run db:init
   ```

## Initialize Database Tables

After setting up your database connection, run:

```bash
npm run db:init
```

This will create all necessary tables:
- `users` - User accounts (optional)
- `books` - Book records
- `characters` - Character images and details
- `pages` - Story pages
- `orders` - Payment records

## Troubleshooting

### Error: "missing_connection_string"
- Make sure you have `POSTGRES_URL` or `POSTGRES_URL_NON_POOLING` in your `.env.local` file
- Restart your development server after adding the environment variable

### Error: "Connection refused"
- Check that your database is running
- Verify the connection string is correct
- For cloud databases, check firewall/network settings

### Error: "Database does not exist"
- Create the database first (for local PostgreSQL)
- For cloud services, the database is usually created automatically

## Quick Start (Recommended for Testing)

For quick testing, I recommend **Supabase** or **Neon** as they offer free tiers and are easy to set up:

1. Sign up at [supabase.com](https://supabase.com) or [neon.tech](https://neon.tech)
2. Create a new project/database
3. Copy the connection string to `.env.local`
4. Run `npm run db:init`
5. Start developing!

