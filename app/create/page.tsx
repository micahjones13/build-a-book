/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { CharacterUpload } from '@/components/CharacterUpload';
import { Navigation } from '@/components/Navigation';
import { Book } from '@/types/book';
import { Character } from '@/types/character';
import { Page } from '@/types/page';

const THEMES = [
  'Adventure', 'Fantasy', 'Friendship', 'Family', 'Animals', 
  'Space', 'Magic', 'Learning', 'Courage', 'Kindness'
];

const AGE_RANGES = [
  { value: '2-4', label: '2-4 years (Toddler)' },
  { value: '4-6', label: '4-6 years (Preschool)' },
  { value: '6-8', label: '6-8 years (Early Elementary)' },
  { value: '8-10', label: '8-10 years (Elementary)' },
];

export default function CreateBookPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [book, setBook] = useState<Book | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [sessionId, setSessionId] = useState<string>('');

  // Form data
  const [formData, setFormData] = useState({
    title: '',
    plot_description: '',
    age_range: '4-6',
    themes: [] as string[],
  });

  // Initialize session ID
  useEffect(() => {
    const storedSessionId = localStorage.getItem('book_session_id');
    if (storedSessionId) {
      setSessionId(storedSessionId);
    } else {
      const newSessionId = Math.random().toString(36).substring(2, 15);
      setSessionId(newSessionId);
      localStorage.setItem('book_session_id', newSessionId);
    }
  }, []);

  const handleInputChange = (field: string, value: string | string[]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleThemeToggle = (theme: string) => {
    setFormData(prev => ({
      ...prev,
      themes: prev.themes.includes(theme)
        ? prev.themes.filter(t => t !== theme)
        : [...prev.themes, theme]
    }));
  };

  const createBook = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/books/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          session_id: sessionId,
        }),
      });

      const result = await response.json();
      if (result.success) {
        setBook(result.book);
        setCurrentStep(2);
      } else {
        alert('Failed to create book: ' + result.error);
      }
    } catch {
      alert('Failed to create book');
    } finally {
      setLoading(false);
    }
  };

  const generateStory = async () => {
    if (!book) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/books/${book.id}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characters }),
      });

      const result = await response.json();
      if (result.success) {
        setPages(result.pages);
        setCurrentStep(4);
      } else {
        alert('Failed to generate story: ' + result.error);
      }
    } catch (err) {
      alert('Failed to generate story');
      console.error('Failed to generate story:', err);
    } finally {
      setLoading(false);
    }
  };

  const generateImages = async () => {
    if (!book) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/books/${book.id}/generate-images`, {
        method: 'POST',
      });

      const result = await response.json();
      if (result.success) {
        setPages(result.pages);
        setCurrentStep(5);
      } else {
        alert('Failed to generate images: ' + result.error);
      }
    } catch (err) {
      alert('Failed to generate images');
      console.error('Failed to generate images:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCharacterAdded = (character: Character) => {
    setCharacters(prev => [...prev, character]);
  };

  const handleCharacterRemoved = (characterId: string) => {
    setCharacters(prev => prev.filter(c => c.id !== characterId));
  };

  const renderStep1 = () => (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Tell Your Story</h1>
        <p className="text-gray-600">Let&apos;s start by creating the foundation of your custom children&apos;s book</p>
      </div>

      <Card>
        <div className="space-y-6">
          <Input
            label="Book Title"
            placeholder="e.g., Emma's Magical Adventure"
            value={formData.title}
            onChange={(e) => handleInputChange('title', e.target.value)}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Age Range
            </label>
            <select
              value={formData.age_range}
              onChange={(e) => handleInputChange('age_range', e.target.value)}
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 font-medium"
            >
              {AGE_RANGES.map(range => (
                <option key={range.value} value={range.value}>
                  {range.label}
                </option>
              ))}
            </select>
          </div>

          <Textarea
            label="Story Plot"
            placeholder="Describe your story idea... (e.g., A young girl discovers a magical garden where she can talk to animals and learns about friendship and courage)"
            value={formData.plot_description}
            onChange={(e) => handleInputChange('plot_description', e.target.value)}
            rows={6}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Themes (select all that apply)
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {THEMES.map(theme => (
                <button
                  key={theme}
                  onClick={() => handleThemeToggle(theme)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer ${
                    formData.themes.includes(theme)
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {theme}
                </button>
              ))}
            </div>
          </div>

          <Button
            onClick={createBook}
            loading={loading}
            disabled={!formData.title || !formData.plot_description}
            size="lg"
            className="w-full"
          >
            Create Book
          </Button>
        </div>
      </Card>
    </div>
  );

  const renderStep2 = () => (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Add Characters</h1>
        <p className="text-gray-600">Upload photos to create custom characters for your story</p>
      </div>

      {book && (
        <CharacterUpload
          bookId={book.id}
          characters={characters}
          onCharacterAdded={handleCharacterAdded}
          onCharacterRemoved={handleCharacterRemoved}
          maxCharacters={3}
        />
      )}

      <div className="flex justify-between mt-8">
        <Button
          variant="outline"
          onClick={() => setCurrentStep(1)}
        >
          Back
        </Button>
        <Button
          onClick={() => setCurrentStep(3)}
          disabled={characters.length === 0}
        >
          Review & Generate
        </Button>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Review & Generate</h1>
        <p className="text-gray-600">Review your book details and generate your story</p>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <Card>
          <h3 className="text-xl font-bold text-gray-800 mb-4">Book Details</h3>
          <div className="space-y-3">
            <div>
              <span className="font-medium">Title:</span> {formData.title}
            </div>
            <div>
              <span className="font-medium">Age Range:</span> {formData.age_range}
            </div>
            <div>
              <span className="font-medium">Themes:</span> {formData.themes.join(', ')}
            </div>
            <div>
              <span className="font-medium">Plot:</span>
              <p className="text-sm text-gray-600 mt-1">{formData.plot_description}</p>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="text-xl font-bold text-gray-800 mb-4">Characters ({characters.length})</h3>
          <div className="space-y-3">
            {characters.map(character => (
              <div key={character.id} className="flex items-center space-x-3">
                <img
                  src={character.image_url}
                  alt={character.name}
                  className="w-12 h-12 rounded-lg object-cover"
                />
                <div>
                  <div className="font-medium">{character.name}</div>
                  <div className="text-sm text-gray-600">{character.description}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="text-center mt-8">
        <Button
          onClick={generateStory}
          loading={loading}
          size="lg"
          className="animate-pulse-glow"
        >
          Generate My Story
        </Button>
      </div>

      <div className="flex justify-between mt-8">
        <Button
          variant="outline"
          onClick={() => setCurrentStep(2)}
        >
          Back
        </Button>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Story Generated!</h1>
        <p className="text-gray-600">Now let&apos;s create beautiful illustrations for your story</p>
      </div>

      <Card className="text-center py-12">
        <div className="text-6xl mb-4">🎨</div>
        <h3 className="text-2xl font-bold text-gray-800 mb-4">Ready to Create Illustrations</h3>
        <p className="text-gray-600 mb-6">
          Our AI will now create beautiful, consistent illustrations for each page of your story
        </p>
        <Button
          onClick={generateImages}
          loading={loading}
          size="lg"
          className="animate-pulse-glow"
        >
          Generate Illustrations
        </Button>
      </Card>
    </div>
  );

  const renderStep5 = () => (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-4">Your Book is Ready!</h1>
        <p className="text-gray-600">Preview your book and proceed to checkout</p>
      </div>

      <Card className="text-center py-12">
        <div className="text-6xl mb-4">🎉</div>
        <h3 className="text-2xl font-bold text-gray-800 mb-4">Congratulations!</h3>
        <p className="text-gray-600 mb-6">
          Your custom children&apos;s book has been created with {pages.length} pages and beautiful illustrations
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            onClick={() => router.push(`/book/${book?.id}/preview`)}
            size="lg"
          >
            Preview Book
          </Button>
          <Button
            onClick={() => router.push(`/book/${book?.id}/checkout`)}
            variant="secondary"
            size="lg"
          >
            Buy Now - $24.99
          </Button>
        </div>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink">
      <Navigation showCreateButton={false} showDashboardButton={true} />
      <div className="py-8">
        <div className="max-w-7xl mx-auto px-6">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-center space-x-4">
            {[1, 2, 3, 4, 5].map(step => (
              <div key={step} className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  step <= currentStep
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-300 text-gray-600'
                }`}>
                  {step}
                </div>
                {step < 5 && (
                  <div className={`w-8 h-1 mx-2 ${
                    step < currentStep ? 'bg-blue-500' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>
        

        {/* Step Content */}
        {currentStep === 1 && renderStep1()}
        {currentStep === 2 && renderStep2()}
        {currentStep === 3 && renderStep3()}
        {currentStep === 4 && renderStep4()}
        {currentStep === 5 && renderStep5()}
        </div>
      </div>
    </div>
  );
}
