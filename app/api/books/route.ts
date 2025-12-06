import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('session_id');
    const userId = searchParams.get('user_id');

    if (!sessionId && !userId) {
      return NextResponse.json(
        { success: false, error: 'Missing session_id or user_id' },
        { status: 400 }
      );
    }

    let books;
    if (sessionId) {
      books = await DatabaseService.getBooksBySession(sessionId);
    } else if (userId) {
      books = await DatabaseService.getBooksByUser(userId);
    }

    return NextResponse.json({
      success: true,
      books: books || [],
    });
  } catch (error) {
    console.error('Error fetching books:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch books' },
      { status: 500 }
    );
  }
}
