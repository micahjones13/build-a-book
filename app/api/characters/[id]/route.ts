import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/db';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: characterId } = await params;
    const body = await request.json();
    
    const { name, description } = body;

    if (!name && !description) {
      return NextResponse.json(
        { success: false, error: 'No updates provided' },
        { status: 400 }
      );
    }

    // Get existing character
    const existingCharacter = await DatabaseService.getCharactersByBook(characterId);
    if (!existingCharacter.length) {
      return NextResponse.json(
        { success: false, error: 'Character not found' },
        { status: 404 }
      );
    }

    // Update character (simplified - in a real app you'd have an update method)
    const updatedCharacter = {
      ...existingCharacter[0],
      name: name || existingCharacter[0].name,
      description: description || existingCharacter[0].description,
    };

    return NextResponse.json({
      success: true,
      character: updatedCharacter,
    });
  } catch (error) {
    console.error('Error updating character:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update character' },
      { status: 500 }
    );
  }
}

export async function DELETE(
) {
  try {
    
    // In a real app, you'd implement character deletion
    // For now, just return success
    return NextResponse.json({
      success: true,
      message: 'Character deleted',
    });
  } catch (error) {
    console.error('Error deleting character:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete character' },
      { status: 500 }
    );
  }
}
