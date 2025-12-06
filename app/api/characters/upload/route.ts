import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/db';
import { StorageService } from '@/lib/storage';
import { OpenAIService } from '@/lib/openai';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    
    const imageFile = formData.get('image') as File;
    const bookId = formData.get('bookId') as string;
    const name = formData.get('name') as string;
    const description = formData.get('description') as string;

    if (!imageFile || !bookId || !name || !description) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate image file
    const validation = StorageService.validateImageFile(imageFile);
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    // Upload image to storage
    const imageUrl = await StorageService.uploadFileFromFormData(
      formData,
      'image',
      'characters'
    );

    // Analyze character image with OpenAI Vision
    let visualDetails;
    try {
      visualDetails = await OpenAIService.analyzeCharacterImage(imageUrl);
    } catch (error) {
      console.warn('Failed to analyze character image:', error);
      // Continue without visual details
    }

    // Create character in database
    const character = await DatabaseService.createCharacter({
      book_id: bookId,
      name,
      description,
      image_url: imageUrl,
      visual_details: visualDetails,
    });

    return NextResponse.json({
      success: true,
      character,
    });
  } catch (error) {
    console.error('Error uploading character:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to upload character' },
      { status: 500 }
    );
  }
}
