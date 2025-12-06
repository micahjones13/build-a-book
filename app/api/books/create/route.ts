import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/db';
import { CreateBookRequest } from '@/types/book';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate required fields
    if (!body.title || !body.plot_description || !body.age_range) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate session ID if not provided
    const sessionId = body.session_id || uuidv4();

    const bookData: CreateBookRequest = {
      title: body.title,
      plot_description: body.plot_description,
      age_range: body.age_range,
      themes: body.themes || [],
      session_id: sessionId,
      email: body.email,
      user_id: body.user_id,
    };

    // Create book in database
    const book = await DatabaseService.createBook(bookData);

    return NextResponse.json({
      success: true,
      book,
      session_id: sessionId,
    });
  } catch (error) {
    console.error('Error creating book:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create book' },
      { status: 500 }
    );
  }
}
