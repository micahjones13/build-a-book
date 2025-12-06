/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Navigation } from '@/components/Navigation';
import { Book } from '@/types/book';
import { Page } from '@/types/page';
import { Character } from '@/types/character';

export default function BookPreviewPage() {
  const params = useParams();
  const bookId = params.id as string;
  
  const [book, setBook] = useState<Book | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    const fetchBookData = async () => {
      try {
        const [bookRes, pagesRes, charactersRes] = await Promise.all([
          fetch(`/api/books/${bookId}`),
          fetch(`/api/books/${bookId}/pages`),
          fetch(`/api/books/${bookId}/characters`),
        ]);

        const [bookData, pagesData, charactersData] = await Promise.all([
          bookRes.json(),
          pagesRes.json(),
          charactersRes.json(),
        ]);

        if (bookData.success) setBook(bookData.book);
        if (pagesData.success) setPages(pagesData.pages);
        if (charactersData.success) setCharacters(charactersData.characters);
      } catch (error) {
        console.error('Failed to fetch book data:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchBookData();
  }, [bookId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink flex items-center justify-center">
        <div className="text-center">
          <div className="spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your book...</p>
        </div>
      </div>
    );
  }

  if (!book || pages.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink flex items-center justify-center">
        <Card className="text-center py-12">
          <div className="text-6xl mb-4">📚</div>
          <h3 className="text-2xl font-bold text-gray-800 mb-4">Book Not Found</h3>
          <p className="text-gray-600 mb-6">
            The book you&apos;re looking for doesn&apos;t exist or hasn&apos;t been generated yet.
          </p>
          <Link href="/dashboard">
            <Button>Back to Dashboard</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const currentPageData = pages[currentPage];

  return (
    <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink">
      <Navigation showCreateButton={true} showDashboardButton={true} />

      <main className="px-6 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Book Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">{book.title}</h1>
            <p className="text-gray-600">A custom children&apos;s story</p>
          </div>

          {/* Book Preview */}
          <Card className="mb-8">
            <div className="aspect-[3/4] bg-white rounded-lg overflow-hidden shadow-lg">
              {currentPageData.image_url ? (
                <img
                  src={currentPageData.image_url}
                  alt={`Page ${currentPage + 1}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
                  <span className="text-6xl">📖</span>
                </div>
              )}
            </div>
            
            <div className="p-6">
              <p className="text-lg text-gray-800 leading-relaxed">
                {currentPageData.story_text}
              </p>
            </div>
          </Card>

          {/* Page Navigation */}
          <div className="flex items-center justify-between mb-8">
            <Button
              variant="outline"
              onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
              disabled={currentPage === 0}
            >
              Previous Page
            </Button>
            
            <span className="text-gray-600 font-medium">
              Page {currentPage + 1} of {pages.length}
            </span>
            
            <Button
              variant="outline"
              onClick={() => setCurrentPage(Math.min(pages.length - 1, currentPage + 1))}
              disabled={currentPage === pages.length - 1}
            >
              Next Page
            </Button>
          </div>

          {/* Characters */}
          {characters.length > 0 && (
            <Card className="mb-8">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Characters in this Story</h3>
              <div className="grid md:grid-cols-3 gap-4">
                {characters.map(character => (
                  <div key={character.id} className="flex items-center space-x-3">
                    <img
                      src={character.image_url}
                      alt={character.name}
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                    <div>
                      <div className="font-medium text-gray-800">{character.name}</div>
                      <div className="text-sm text-gray-600">{character.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Purchase CTA */}
          <Card className="text-center py-8">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">Love Your Book?</h3>
            <p className="text-gray-600 mb-6">
              Purchase your custom children&apos;s book and download a high-resolution PDF
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href={`/book/${bookId}/checkout`}>
                <Button size="lg" className="animate-pulse-glow">
                  Buy Now - $24.99
                </Button>
              </Link>
              <Link href="/create">
                <Button variant="outline" size="lg">
                  Create Another Book
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
