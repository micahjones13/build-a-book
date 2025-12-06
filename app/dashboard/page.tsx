'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Navigation } from '@/components/Navigation';
import { Book } from '@/types/book';

export default function DashboardPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState<string>('');

  useEffect(() => {
    const storedSessionId = localStorage.getItem('book_session_id');
    if (storedSessionId) {
      setSessionId(storedSessionId);
      fetchBooks(storedSessionId);
    } else {
      setLoading(false);
    }
  }, []);

  const fetchBooks = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/books?session_id=${sessionId}`);
      const result = await response.json();
      if (result.success) {
        setBooks(result.books);
      }
    } catch (error) {
      console.error('Failed to fetch books:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'generating': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'purchased': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'draft': return 'Draft';
      case 'generating': return 'Generating...';
      case 'completed': return 'Ready to Buy';
      case 'purchased': return 'Purchased';
      default: return status;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink flex items-center justify-center">
        <div className="text-center">
          <div className="spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your books...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink">
      <Navigation showCreateButton={true} showDashboardButton={false} />
      <main className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-800 mb-4">My Books</h1>
            <p className="text-gray-600">Manage and view your custom children&apos;s books</p>
          </div>

          {books.length === 0 ? (
            <Card className="text-center py-12">
              <div className="text-6xl mb-4">📚</div>
              <h3 className="text-2xl font-bold text-gray-800 mb-4">No Books Yet</h3>
              <p className="text-gray-600 mb-6">
                Start creating your first custom children&apos;s book today!
              </p>
              <Link href="/create">
                <Button size="lg">Create Your First Book</Button>
              </Link>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {books.map((book) => (
                <Card key={book.id} className="overflow-hidden">
                  <div className="aspect-[3/4] bg-gradient-to-br from-blue-200 to-purple-300 rounded-lg mb-4 flex items-center justify-center">
                    <span className="text-6xl">📖</span>
                  </div>
                  
                  <div className="space-y-3">
                    <h3 className="font-bold text-gray-800 text-lg line-clamp-2">
                      {book.title}
                    </h3>
                    
                    <div className="flex items-center justify-between">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(book.status)}`}>
                        {getStatusText(book.status)}
                      </span>
                      <span className="text-sm text-gray-500">
                        {new Date(book.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <p className="text-sm text-gray-600 line-clamp-2">
                      {book.plot_description}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {book.themes.slice(0, 3).map(theme => (
                        <span
                          key={theme}
                          className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full"
                        >
                          {theme}
                        </span>
                      ))}
                      {book.themes.length > 3 && (
                        <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                          +{book.themes.length - 3} more
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2 pt-2">
                      {book.status === 'completed' && (
                        <Link href={`/book/${book.id}/preview`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full">
                            Preview
                          </Button>
                        </Link>
                      )}
                      
                      {book.status === 'completed' && (
                        <Link href={`/book/${book.id}/checkout`} className="flex-1">
                          <Button size="sm" className="w-full">
                            Buy - $24.99
                          </Button>
                        </Link>
                      )}
                      
                      {book.status === 'purchased' && (
                        <Link href={`/book/${book.id}/download`} className="flex-1">
                          <Button size="sm" className="w-full">
                            Download PDF
                          </Button>
                        </Link>
                      )}
                      
                      {book.status === 'draft' && (
                        <Link href={`/create?book=${book.id}`} className="flex-1">
                          <Button size="sm" className="w-full">
                            Continue
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
