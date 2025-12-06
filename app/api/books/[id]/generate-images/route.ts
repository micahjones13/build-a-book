import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/db';
import { OpenAIService } from '@/lib/openai';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: bookId } = await params;
    
    // Get book details
    const book = await DatabaseService.getBook(bookId);
    if (!book) {
      return NextResponse.json(
        { success: false, error: 'Book not found' },
        { status: 404 }
      );
    }

    // Get characters and pages for this book
    const [characters, pages] = await Promise.all([
      DatabaseService.getCharactersByBook(bookId),
      DatabaseService.getPagesByBook(bookId),
    ]);

    if (pages.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No pages found for this book' },
        { status: 400 }
      );
    }

    try {
      // Generate images for each page
      const updatedPages = [];
      
      for (const page of pages) {
        // Generate image prompt for this page
        const imagePrompt = await OpenAIService.generateImagePrompt(
          page.story_text,
          characters,
          page.page_number,
          pages.length
        );

        // Generate image using DALL-E
        const imageUrl = await OpenAIService.generateImage(imagePrompt);

        // Update page with image URL and prompt
        const updatedPage = await DatabaseService.updatePage(page.id, {
          image_url: imageUrl,
          image_prompt: imagePrompt,
        });

        updatedPages.push(updatedPage);
      }

      return NextResponse.json({
        success: true,
        pages: updatedPages,
      });
    } catch (error) {
      console.error('Error generating images:', error);
      return NextResponse.json(
        { success: false, error: 'Failed to generate images' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Error in generate-images endpoint:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to generate images' },
      { status: 500 }
    );
  }
}
