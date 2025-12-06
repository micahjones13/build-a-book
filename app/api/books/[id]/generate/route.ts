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

    // Get characters for this book
    const characters = await DatabaseService.getCharactersByBook(bookId);
    if (characters.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No characters found for this book' },
        { status: 400 }
      );
    }

    // Update book status to generating
    await DatabaseService.updateBookStatus(bookId, 'generating');

    try {
      // Generate story using OpenAI
      const story = await OpenAIService.generateStory(
        book.plot_description,
        characters,
        book.age_range,
        book.themes
      );

      // Split story into pages
      const pageTexts = await OpenAIService.splitStoryIntoPages(story, 14);

      // Create pages in database
      const pages = [];
      for (let i = 0; i < pageTexts.length; i++) {
        const page = await DatabaseService.createPage({
          book_id: bookId,
          page_number: i + 1,
          story_text: pageTexts[i],
          image_prompt: '', // Will be generated when creating images
        });
        pages.push(page);
      }

      // Update book status to completed
      await DatabaseService.updateBookStatus(bookId, 'completed');

      return NextResponse.json({
        success: true,
        pages,
        story,
      });
    } catch (error) {
      // Update book status back to draft on error
      await DatabaseService.updateBookStatus(bookId, 'draft');
      throw error;
    }
  } catch (error) {
    console.error('Error generating story:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to generate story' },
      { status: 500 }
    );
  }
}
