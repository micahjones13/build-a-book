/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Character } from '@/types/character';

interface CharacterUploadProps {
  onCharacterAdded: (character: Character) => void;
  onCharacterRemoved: (characterId: string) => void;
  characters: Character[];
  bookId: string;
  maxCharacters?: number;
}

export const CharacterUpload: React.FC<CharacterUploadProps> = ({
  onCharacterAdded,
  onCharacterRemoved,
  characters,
  bookId,
  maxCharacters = 3,
}) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (characters.length >= maxCharacters) {
      setError(`Maximum ${maxCharacters} characters allowed`);
      return;
    }

    const file = acceptedFiles[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('bookId', bookId);
      formData.append('name', `Character ${characters.length + 1}`);
      formData.append('description', 'A character in the story');

      const response = await fetch('/api/characters/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (result.success && result.character) {
        onCharacterAdded(result.character);
      } else {
        setError(result.error || 'Failed to upload character');
      }
    } catch (err) {
      setError('Failed to upload character. Please try again.');
      console.error('Failed to upload character:', err);
    } finally {
      setUploading(false);
    }
  }, [characters.length, maxCharacters, bookId, onCharacterAdded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp'],
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const updateCharacter = async (characterId: string, updates: { name?: string; description?: string }) => {
    try {
      const response = await fetch(`/api/characters/${characterId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      const result = await response.json();
      if (result.success && result.character) {
        onCharacterAdded(result.character);
      }
    } catch (err) {
      setError('Failed to update character');
      console.error('Failed to update character:', err);
    }
  };

  return (
    <div className="space-y-6">
      <h3 className="text-2xl font-bold text-gray-800">Add Characters</h3>
      <p className="text-gray-600">
        Upload photos of your child or family members to create custom characters for your story.
        You can add up to {maxCharacters} characters.
      </p>

      {/* Upload Area */}
      {characters.length < maxCharacters && (
        <Card
          {...getRootProps()}
          className={`border-2 border-dashed transition-colors cursor-pointer ${
            isDragActive
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
        >
          <input {...getInputProps()} />
          <div className="text-center py-8">
            <div className="text-6xl mb-4">📸</div>
            {isDragActive ? (
              <p className="text-lg text-blue-600">Drop the image here...</p>
            ) : (
              <div>
                <p className="text-lg text-gray-600 mb-2">
                  Drag & drop an image here, or click to select
                </p>
                <p className="text-sm text-gray-500">
                  Supports JPEG, PNG, WebP up to 10MB
                </p>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Character List */}
      {characters.length > 0 && (
        <div className="space-y-4">
          <h4 className="text-lg font-semibold text-gray-800">
            Your Characters ({characters.length}/{maxCharacters})
          </h4>
          <div className="grid gap-4">
            {characters.map((character) => (
              <Card key={character.id} className="flex items-center space-x-4">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100">
                  <img
                    src={character.image_url}
                    alt={character.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1">
                  <input
                    type="text"
                    value={character.name}
                    onChange={(e) => updateCharacter(character.id, { name: e.target.value })}
                    className="w-full font-semibold text-gray-800 bg-transparent border-none outline-none"
                    placeholder="Character name"
                  />
                  <textarea
                    value={character.description}
                    onChange={(e) => updateCharacter(character.id, { description: e.target.value })}
                    className="w-full text-sm text-gray-600 bg-transparent border-none outline-none resize-none"
                    placeholder="Character description"
                    rows={2}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onCharacterRemoved(character.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  Remove
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Upload Progress */}
      {uploading && (
        <div className="text-center py-4">
          <div className="spinner mx-auto mb-2"></div>
          <p className="text-gray-600">Uploading and analyzing character...</p>
        </div>
      )}
    </div>
  );
};
