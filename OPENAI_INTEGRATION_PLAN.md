# OpenAI Integration Plan for Build-A-Book

This document outlines the step-by-step process to integrate OpenAI's GPT-4 and DALL-E 3 APIs with your Build-A-Book application.

## Prerequisites

- ✅ OpenAI account with API access
- ✅ OpenAI API key (get from https://platform.openai.com/api-keys)
- ✅ Node.js project with `openai` package installed
- ✅ Existing API routes structure in place

## Phase 1: Environment Setup & Verification

### Step 1.1: Configure Environment Variables

1. **Add OpenAI API Key to `.env.local`**
   ```env
   OPENAI_API_KEY=sk-your-actual-api-key-here
   ```

2. **Verify the key is accessible**
   - Ensure `.env.local` is in `.gitignore`
   - Restart your development server after adding the key

### Step 1.2: Verify Package Installation

```bash
npm list openai
# Should show version 4.x or higher
```

If not installed:
```bash
npm install openai
```

### Step 1.3: Test Basic Connection

Create a test endpoint to verify OpenAI connection:

**File**: `app/api/test-openai/route.ts`

```typescript
import OpenAI from 'openai';
import { NextResponse } from 'next/server';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST() {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { success: false, error: 'OPENAI_API_KEY not configured' },
        { status: 500 }
      );
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { 
          role: "user", 
          content: "Write a one-sentence children's story about a friendly robot." 
        }
      ],
      max_tokens: 100,
    });

    return NextResponse.json({
      success: true,
      story: response.choices[0]?.message?.content,
    });
  } catch (error: any) {
    console.error('OpenAI API Error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error.message || 'Failed to connect to OpenAI' 
      },
      { status: 500 }
    );
  }
}
```

**Test from browser console or Postman:**
```javascript
fetch('/api/test-openai', { method: 'POST' })
  .then(r => r.json())
  .then(console.log);
```

## Phase 2: Story Generation Integration

### Step 2.1: Review Existing Code

Your existing code in `lib/openai.ts` already has the `generateStory` method. Verify it works:

**File**: `lib/openai.ts` (already exists)

The method signature:
```typescript
static async generateStory(
  plotDescription: string,
  characters: Character[],
  ageRange: string,
  themes: string[]
): Promise<string>
```

### Step 2.2: Test Story Generation Endpoint

**File**: `app/api/books/[id]/generate/route.ts` (already exists)

1. **Create a test book** via `/api/books/create`
2. **Add test characters** via `/api/characters/upload`
3. **Call the generate endpoint** with the book ID

**Test flow:**
```javascript
// 1. Create book
const bookRes = await fetch('/api/books/create', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: 'Test Book',
    plot_description: 'A young girl discovers a magical garden',
    age_range: '4-6',
    themes: ['Adventure', 'Magic'],
    session_id: 'test-session-123'
  })
});
const { book } = await bookRes.json();

// 2. Upload character (if you have one)
// ... character upload code ...

// 3. Generate story
const generateRes = await fetch(`/api/books/${book.id}/generate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ characters: [] })
});
const result = await generateRes.json();
console.log('Generated story:', result);
```

### Step 2.3: Refine Story Generation Prompts

**Location**: `lib/openai.ts` - `generateStory` method

**Current prompt structure:**
- Plot description
- Character descriptions
- Age range
- Themes

**Enhancement suggestions:**
1. Add explicit instructions for children's book style
2. Specify story length (word count per page)
3. Include dialogue requirements
4. Add educational value instructions

**Example enhanced prompt:**
```typescript
const prompt = `You are a professional children's book author. Create an engaging story for ages ${ageRange}.

REQUIREMENTS:
- Age-appropriate language and themes
- Include dialogue between characters
- Each paragraph should be 2-3 sentences (for easy page breaks)
- Educational value: teach about ${themes.join(', ')}
- Positive, uplifting ending
- Total length: approximately 800-1200 words (12-16 pages when split)

Plot: ${plotDescription}

Characters:
${characterDescriptions}

Write the complete story now:`;
```

### Step 2.4: Implement Story Splitting

**Location**: `lib/openai.ts` - `splitStoryIntoPages` method

**Current implementation**: Basic paragraph splitting

**Enhancement options:**
1. Use GPT-4 to intelligently split at natural story beats
2. Ensure each page has a complete thought/scene
3. Balance page lengths

**Alternative: Use GPT-4 for intelligent splitting**
```typescript
static async splitStoryIntelligently(story: string, targetPages: number): Promise<string[]> {
  const prompt = `Split this children's story into exactly ${targetPages} pages. 
Each page should be a complete scene or thought. Return ONLY a JSON array of page texts, no other text.

Story:
${story}

Return format: ["page 1 text", "page 2 text", ...]`;

  const response = await openai.chat.completions.create({
    model: "gpt-4",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  // Parse and return pages
  const pages = JSON.parse(response.choices[0]?.message?.content || '{}');
  return pages.pages || [];
}
```

## Phase 3: Character Image Analysis

### Step 3.1: Test Character Image Analysis

**Location**: `lib/openai.ts` - `analyzeCharacterImage` method

**Current implementation**: Uses GPT-4 Vision API

**Test flow:**
1. Upload a character image via `/api/characters/upload`
2. The endpoint should automatically call `analyzeCharacterImage`
3. Check the returned `visual_details` in the character object

**Verify the analysis includes:**
- Hair color
- Eye color
- Clothing style
- Skin tone
- Age range
- Distinctive features

### Step 3.2: Enhance Character Analysis Prompts

**Location**: `lib/openai.ts` - `analyzeCharacterImage` method

**Current prompt**: Basic analysis request

**Enhanced prompt:**
```typescript
const prompt = `Analyze this character image for a children's book. Extract ALL visual details needed to recreate this character consistently in illustrations.

Return a JSON object with these exact fields:
{
  "hair_color": "specific color and style",
  "eye_color": "color",
  "clothing_style": "description of outfit",
  "skin_tone": "description",
  "age_range": "estimated age",
  "distinctive_features": ["feature1", "feature2", ...],
  "facial_features": "description",
  "body_type": "description if visible"
}

Be extremely specific about colors, styles, and features. This will be used to generate consistent illustrations.`;
```

## Phase 4: Image Generation with DALL-E 3

### Step 4.1: Test Basic DALL-E 3 Generation

**Create test endpoint**: `app/api/test-dalle/route.ts`

```typescript
import OpenAI from 'openai';
import { NextResponse } from 'next/server';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  try {
    const { prompt } = await request.json();

    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: prompt || "A cute cartoon character reading a book, children's book illustration style, bright colors, friendly",
      n: 1,
      size: "1024x1024",
      quality: "hd",
      style: "natural"
    });

    return NextResponse.json({
      success: true,
      imageUrl: response.data[0]?.url,
    });
  } catch (error: any) {
    console.error('DALL-E Error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
```

**Test:**
```javascript
fetch('/api/test-dalle', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: 'A young girl with brown hair in a magical garden, children\'s book illustration'
  })
})
.then(r => r.json())
.then(console.log);
```

### Step 4.2: Implement Image Generation for Pages

**Location**: `app/api/books/[id]/generate-images/route.ts` (already exists)

**Current flow:**
1. Get book pages
2. Generate image prompt for each page
3. Call DALL-E 3
4. Store image URLs

**Enhancements needed:**

1. **Better prompt generation** - Include character details
2. **Error handling** - Retry failed generations
3. **Rate limiting** - DALL-E 3 has rate limits
4. **Progress tracking** - Update book status as images generate

**Enhanced prompt generation** (in `lib/openai.ts`):
```typescript
static async generateImagePrompt(
  pageText: string,
  characters: Character[],
  pageNumber: number,
  totalPages: number
): Promise<string> {
  // Build character descriptions
  const characterDescriptions = characters.map(char => {
    const details = char.visual_details ? 
      Object.entries(char.visual_details)
        .filter(([_, v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ') : '';
    return `${char.name} (${details})`;
  }).join(', ');

  const prompt = `Create a children's book illustration for page ${pageNumber} of ${totalPages}.

STORY TEXT: "${pageText}"

CHARACTERS TO INCLUDE: ${characterDescriptions}

STYLE REQUIREMENTS:
- Children's book illustration style (like Eric Carle, Dr. Seuss, or modern digital children's books)
- Bright, vibrant, playful colors
- Clean, simple composition suitable for children
- Age-appropriate imagery (no scary or complex elements)
- High quality, professional artwork
- Consistent character appearance matching these exact descriptions: ${characterDescriptions}
- Warm, friendly, inviting atmosphere
- Professional children's book illustration quality

Create an illustration that perfectly matches the story text and includes the specified characters with their exact visual details.`;

  return prompt;
}
```

### Step 4.3: Implement Image Storage

**Current**: Images are returned as URLs from DALL-E

**Enhancement**: Download and store images in S3/Cloudinary

**Add to `lib/storage.ts`:**
```typescript
static async downloadAndStoreImage(
  imageUrl: string,
  fileName: string,
  folder: string = 'book-images'
): Promise<string> {
  try {
    // Download image from DALL-E URL
    const response = await fetch(imageUrl);
    const buffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'image/png';

    // Upload to S3
    return await this.uploadImage(
      Buffer.from(buffer),
      fileName,
      contentType,
      folder
    );
  } catch (error) {
    console.error('Error downloading and storing image:', error);
    throw error;
  }
}
```

**Update `generate-images` route:**
```typescript
// After generating image with DALL-E
const dalleImageUrl = await OpenAIService.generateImage(imagePrompt);

// Download and store in S3
const storedImageUrl = await StorageService.downloadAndStoreImage(
  dalleImageUrl,
  `book-${bookId}-page-${page.page_number}.png`,
  'book-pages'
);

// Update page with stored URL
await DatabaseService.updatePage(page.id, {
  image_url: storedImageUrl,
  image_prompt: imagePrompt,
});
```

## Phase 5: Error Handling & Rate Limiting

### Step 5.1: Implement Rate Limiting

**Create**: `lib/rate-limit.ts`

```typescript
const rateLimitMap = new Map<string, number[]>();

export function checkRateLimit(
  identifier: string,
  maxRequests: number = 10,
  windowMs: number = 60000
): void {
  const now = Date.now();
  const requests = rateLimitMap.get(identifier) || [];
  
  // Remove old requests outside the window
  const recentRequests = requests.filter(
    (time: number) => now - time < windowMs
  );

  if (recentRequests.length >= maxRequests) {
    throw new Error(
      `Rate limit exceeded. Maximum ${maxRequests} requests per ${windowMs / 1000} seconds.`
    );
  }

  recentRequests.push(now);
  rateLimitMap.set(identifier, recentRequests);
}
```

**Use in API routes:**
```typescript
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const sessionId = request.headers.get('x-session-id') || 'anonymous';
  
  try {
    checkRateLimit(sessionId, 10, 60000); // 10 requests per minute
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 429 }
    );
  }
  
  // ... rest of handler
}
```

### Step 5.2: Implement Retry Logic

**Create**: `lib/retry.ts`

```typescript
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      if (attempt === maxRetries - 1) {
        throw error;
      }

      // Check if error is retryable
      if (error.status === 429 || error.status >= 500) {
        const delay = baseDelay * Math.pow(2, attempt);
        console.log(`Retry attempt ${attempt + 1} after ${delay}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error; // Don't retry non-retryable errors
      }
    }
  }
  throw new Error('Max retries exceeded');
}
```

**Use in OpenAI service:**
```typescript
import { retryWithBackoff } from '@/lib/retry';

static async generateStory(...): Promise<string> {
  return retryWithBackoff(async () => {
    const response = await openai.chat.completions.create({
      // ... config
    });
    return response.choices[0]?.message?.content || '';
  });
}
```

### Step 5.3: Add Comprehensive Error Handling

**Update API routes with proper error handling:**

```typescript
export async function POST(request: Request) {
  try {
    // ... handler logic
  } catch (error: any) {
    console.error('API Error:', error);

    // Handle specific OpenAI errors
    if (error.status === 429) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'OpenAI API rate limit exceeded. Please try again in a moment.' 
        },
        { status: 429 }
      );
    }

    if (error.status === 401) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid OpenAI API key. Please check your configuration.' 
        },
        { status: 500 }
      );
    }

    if (error.status === 402) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'OpenAI API quota exceeded. Please check your billing.' 
        },
        { status: 500 }
      );
    }

    // Generic error
    return NextResponse.json(
      { 
        success: false, 
        error: error.message || 'An unexpected error occurred' 
      },
      { status: 500 }
    );
  }
}
```

## Phase 6: Testing Strategy

### Step 6.1: Unit Testing

**Test individual functions:**

1. **Test story generation**
   ```typescript
   // Test with simple inputs
   const story = await OpenAIService.generateStory(
     'A cat goes on an adventure',
     [],
     '4-6',
     ['Adventure']
   );
   console.assert(story.length > 0, 'Story should not be empty');
   ```

2. **Test image prompt generation**
   ```typescript
   const prompt = await OpenAIService.generateImagePrompt(
     'The cat found a magical door',
     [{ name: 'Fluffy', visual_details: { hair_color: 'orange' } }],
     1,
     10
   );
   console.assert(prompt.includes('orange'), 'Prompt should include character details');
   ```

3. **Test character analysis**
   ```typescript
   // Upload test image first, then analyze
   const details = await OpenAIService.analyzeCharacterImage(imageUrl);
   console.assert(details.hair_color, 'Should extract hair color');
   ```

### Step 6.2: Integration Testing

**Test full flow:**

1. Create book → Generate story → Generate images
2. Test with 1 character
3. Test with 3 characters
4. Test error scenarios (invalid API key, rate limits, etc.)

### Step 6.3: Cost Monitoring

**Set up usage tracking:**

1. **Log API usage**
   ```typescript
   const usage = {
     model: 'gpt-4',
     prompt_tokens: response.usage?.prompt_tokens || 0,
     completion_tokens: response.usage?.completion_tokens || 0,
     total_tokens: response.usage?.total_tokens || 0,
   };
   console.log('API Usage:', usage);
   ```

2. **Set spending limits** in OpenAI dashboard
3. **Monitor costs** regularly
4. **Consider alternatives** for non-critical operations:
   - Use GPT-3.5-turbo for simple operations
   - Cache generated content
   - Batch operations when possible

## Phase 7: Production Optimizations

### Step 7.1: Implement Caching

**Cache generated stories:**
```typescript
// Simple in-memory cache (use Redis in production)
const storyCache = new Map<string, string>();

static async generateStory(...): Promise<string> {
  const cacheKey = `${plotDescription}-${ageRange}-${themes.join(',')}`;
  
  if (storyCache.has(cacheKey)) {
    return storyCache.get(cacheKey)!;
  }
  
  const story = await /* ... generate story ... */;
  storyCache.set(cacheKey, story);
  return story;
}
```

### Step 7.2: Implement Streaming (Optional)

**For long story generation, use streaming:**

```typescript
static async generateStoryStreaming(...): Promise<ReadableStream> {
  const stream = await openai.chat.completions.create({
    model: "gpt-4",
    messages: [...],
    stream: true,
  });

  // Convert to ReadableStream for Next.js
  return new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || '';
        controller.enqueue(new TextEncoder().encode(content));
      }
      controller.close();
    },
  });
}
```

### Step 7.3: Add Progress Tracking

**Update book status during generation:**

```typescript
// In generate-images route
for (let i = 0; i < pages.length; i++) {
  const page = pages[i];
  
  // Update progress
  await DatabaseService.updateBookStatus(bookId, 'generating');
  
  // Generate image
  const imageUrl = await OpenAIService.generateImage(prompt);
  
  // Update page
  await DatabaseService.updatePage(page.id, { image_url: imageUrl });
  
  // Emit progress (if using WebSockets or SSE)
  // emitProgress(bookId, { current: i + 1, total: pages.length });
}

await DatabaseService.updateBookStatus(bookId, 'completed');
```

## Phase 8: Content Moderation & Safety

### Step 8.1: Add Content Filtering

**Filter generated content:**

```typescript
static async moderateContent(text: string): Promise<boolean> {
  // Use OpenAI moderation API
  const response = await openai.moderations.create({
    input: text,
  });

  return !response.results[0].flagged;
}
```

**Use before saving:**
```typescript
const story = await OpenAIService.generateStory(...);
const isSafe = await OpenAIService.moderateContent(story);

if (!isSafe) {
  throw new Error('Generated content did not pass moderation');
}
```

### Step 8.2: Age-Appropriate Validation

**Add age-appropriate checks:**

```typescript
static async validateAgeAppropriate(
  content: string,
  ageRange: string
): Promise<boolean> {
  const prompt = `Is this content appropriate for children aged ${ageRange}? 
Return only "yes" or "no".

Content: ${content}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 10,
  });

  return response.choices[0]?.message?.content?.toLowerCase().includes('yes') || false;
}
```

## Implementation Checklist

- [ ] Phase 1: Environment setup & verification
- [ ] Phase 2: Story generation integration
- [ ] Phase 3: Character image analysis
- [ ] Phase 4: Image generation with DALL-E 3
- [ ] Phase 5: Error handling & rate limiting
- [ ] Phase 6: Testing strategy
- [ ] Phase 7: Production optimizations
- [ ] Phase 8: Content moderation & safety

## Cost Estimates

**Per Book Generation:**
- GPT-4 Story Generation: ~$0.10 - $0.30 (depending on length)
- Character Analysis (3 characters): ~$0.03 - $0.09
- DALL-E 3 Images (14 pages): ~$1.40 - $2.80
- **Total per book: ~$1.50 - $3.20**

**Recommendations:**
- Set spending limits in OpenAI dashboard
- Monitor usage daily during development
- Consider GPT-3.5-turbo for non-critical operations
- Cache frequently used prompts/responses

## Troubleshooting

### Common Issues

1. **"Invalid API Key"**
   - Check `.env.local` file exists
   - Verify key starts with `sk-`
   - Restart dev server after adding key

2. **"Rate Limit Exceeded"**
   - Implement rate limiting (see Phase 5)
   - Add retry logic with backoff
   - Consider upgrading OpenAI plan

3. **"Quota Exceeded"**
   - Check OpenAI dashboard for usage
   - Add payment method if needed
   - Set spending limits

4. **"Image Generation Failed"**
   - Check prompt length (DALL-E 3 has limits)
   - Verify image size parameter
   - Ensure quality parameter is valid

5. **"Story Generation Too Slow"**
   - Reduce `max_tokens` if possible
   - Consider using GPT-3.5-turbo for drafts
   - Implement streaming for better UX

## Next Steps

1. Start with Phase 1 (Environment Setup)
2. Test basic connection with test endpoints
3. Gradually integrate each phase
4. Monitor costs and usage throughout
5. Optimize based on real-world usage patterns

## Resources

- [OpenAI API Documentation](https://platform.openai.com/docs)
- [GPT-4 Guide](https://platform.openai.com/docs/guides/gpt)
- [DALL-E 3 Guide](https://platform.openai.com/docs/guides/images)
- [OpenAI Pricing](https://openai.com/pricing)
- [Rate Limits Guide](https://platform.openai.com/docs/guides/rate-limits)

