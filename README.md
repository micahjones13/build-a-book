# Build-A-Book 📚

A modern web application that allows users to create custom children's books using AI. Users can upload character photos, describe their story plot, and receive a professionally illustrated PDF book featuring their custom characters.

## Features

- **AI-Powered Story Generation**: GPT-4 creates engaging, age-appropriate stories
- **Custom Character Integration**: Upload photos to create personalized characters
- **DALL-E 3 Illustrations**: Beautiful, consistent illustrations for each page
- **Hybrid Authentication**: Guest mode with optional account creation
- **Stripe Payment Integration**: Secure checkout and payment processing
- **PDF Generation**: High-resolution, print-ready book downloads
- **Playful UI/UX**: Modern, toy-store inspired design
- **Mobile Responsive**: Works perfectly on all devices

## Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: Vercel Postgres (or Supabase)
- **AI**: OpenAI SDK (GPT-4, DALL-E 3)
- **Payment**: Stripe
- **Storage**: AWS S3 (or Cloudinary)
- **PDF Generation**: @react-pdf/renderer

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- OpenAI API key
- Stripe account
- AWS S3 bucket (or Cloudinary account)
- Vercel Postgres database (or Supabase)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd build-a-book
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```
   
   Fill in your environment variables:
   ```env
   # OpenAI Configuration
   OPENAI_API_KEY=your_openai_api_key_here
   
   # Database Configuration
   POSTGRES_URL=your_vercel_postgres_url_here
   
   # Stripe Configuration
   STRIPE_SECRET_KEY=your_stripe_secret_key_here
   STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key_here
   STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret_here
   
   # AWS S3 Configuration
   AWS_ACCESS_KEY_ID=your_aws_access_key_here
   AWS_SECRET_ACCESS_KEY=your_aws_secret_key_here
   AWS_BUCKET_NAME=your_s3_bucket_name_here
   AWS_REGION=us-east-1
   
   # Application Configuration
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key_here
   
   # Book Configuration
   BOOK_PRICE=2499
   BOOK_CURRENCY=usd
   ```

4. **Set up the database**
   ```bash
   # Run the database initialization
   npm run db:init
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Database Setup

The application uses a hybrid authentication system with the following tables:

- **users**: Optional user accounts (nullable)
- **books**: Book records with session_id for guest users
- **characters**: Character images and details
- **pages**: Story pages with text and images
- **orders**: Payment and purchase records

To initialize the database, the `DatabaseService.initializeTables()` method will create all necessary tables and indexes.

## API Endpoints

### Books
- `POST /api/books/create` - Create a new book
- `GET /api/books` - List books by session or user
- `GET /api/books/[id]` - Get book details
- `POST /api/books/[id]/generate` - Generate story with GPT-4
- `POST /api/books/[id]/generate-images` - Generate illustrations with DALL-E
- `GET /api/books/[id]/pdf` - Download PDF

### Characters
- `POST /api/characters/upload` - Upload character image
- `PATCH /api/characters/[id]` - Update character details
- `GET /api/books/[id]/characters` - Get book characters

### Payment
- `POST /api/checkout` - Create Stripe checkout session
- `POST /api/webhooks/stripe` - Handle Stripe webhooks

## User Flow

1. **Landing Page**: User sees the homepage with features and pricing
2. **Create Book**: User fills out story details (title, plot, age range, themes)
3. **Add Characters**: User uploads 1-3 character photos
4. **Review & Generate**: User reviews details and triggers AI generation
5. **Story Generation**: GPT-4 creates the story and splits into pages
6. **Image Generation**: DALL-E 3 creates illustrations for each page
7. **Preview**: User can preview the complete book
8. **Checkout**: User enters email and proceeds to Stripe checkout
9. **Purchase**: After payment, user can download the PDF

## Hybrid Authentication

The app supports both guest users and registered users:

- **Guest Mode**: Books are linked by `session_id` stored in browser localStorage
- **Checkout**: Email is collected for purchase records and future access
- **Optional Account**: Users can create accounts later to access purchase history
- **Session Migration**: Guest books can be transferred to user accounts

## Customization

### Themes and Age Ranges
Edit the `THEMES` and `AGE_RANGES` arrays in `/app/create/page.tsx` to customize available options.

### Pricing
Update the `BOOK_PRICE` environment variable and pricing display in components.

### AI Prompts
Modify prompts in `/lib/openai.ts` to adjust story generation and image creation.

### Styling
The design system is defined in `/app/globals.css` with custom CSS variables and Tailwind classes.

## Deployment

### Vercel (Recommended)

1. **Connect to Vercel**
   ```bash
   npx vercel
   ```

2. **Set environment variables** in Vercel dashboard

3. **Set up Vercel Postgres** database

4. **Deploy**
   ```bash
   npx vercel --prod
   ```

### Other Platforms

The app can be deployed to any platform that supports Next.js:
- Netlify
- Railway
- AWS Amplify
- DigitalOcean App Platform

## Environment Variables Reference

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENAI_API_KEY` | OpenAI API key for GPT-4 and DALL-E | Yes |
| `POSTGRES_URL` | Database connection string | Yes |
| `STRIPE_SECRET_KEY` | Stripe secret key | Yes |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key | Yes |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret | Yes |
| `AWS_ACCESS_KEY_ID` | AWS access key | Yes |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | Yes |
| `AWS_BUCKET_NAME` | S3 bucket name | Yes |
| `AWS_REGION` | AWS region | Yes |
| `NEXT_PUBLIC_APP_URL` | Public app URL | Yes |
| `BOOK_PRICE` | Book price in cents | No (default: 2499) |
| `BOOK_CURRENCY` | Currency code | No (default: usd) |

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support, email support@buildabook.com or create an issue in the repository.

## Roadmap

- [ ] User accounts and authentication
- [ ] Book editing and regeneration
- [ ] Multiple book formats (hardcover, paperback)
- [ ] Print-on-demand integration
- [ ] Multi-language support
- [ ] Advanced character customization
- [ ] Book sharing and social features
- [ ] Analytics dashboard
- [ ] Mobile app

---

Built with ❤️ for creating magical stories for children everywhere.