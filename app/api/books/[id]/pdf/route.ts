import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/db';
import { PDFGenerator } from '@/lib/pdf-generator';
import { renderToBuffer } from '@react-pdf/renderer';

export async function GET(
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

    // Check if book is purchased
    if (book.status !== 'purchased') {
      return NextResponse.json(
        { success: false, error: 'Book not purchased' },
        { status: 403 }
      );
    }

    // Get characters and pages
    const [characters, pages] = await Promise.all([
      DatabaseService.getCharactersByBook(bookId),
      DatabaseService.getPagesByBook(bookId),
    ]);

    if (pages.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No pages found' },
        { status: 404 }
      );
    }

    // Generate PDF
    const pdfDocument = PDFGenerator.generateBookPDF(book, pages, characters);
    
    // Convert to buffer
    const buffer = await renderToBuffer(pdfDocument);
    
    // Set headers for PDF download
    const headers = new Headers();
    headers.set('Content-Type', 'application/pdf');
    headers.set('Content-Disposition', `attachment; filename="${book.title}.pdf"`);
    headers.set('Cache-Control', 'no-cache');

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error('Error generating PDF:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to generate PDF' },
      { status: 500 }
    );
  }
}
