'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Navigation } from '@/components/Navigation';
import { Book } from '@/types/book';

export default function CheckoutPage() {
  const params = useParams();
  const bookId = params.id as string;
  
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchBook = async () => {
      try {
        const response = await fetch(`/api/books/${bookId}`);
        const result = await response.json();
        if (result.success) {
          setBook(result.book);
        }
      } catch (error) {
        console.error('Failed to fetch book:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchBook();
  }, [bookId]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Please enter your email address');
      return;
    }

    setCheckoutLoading(true);
    setError('');

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_id: bookId, email }),
      });

      const result = await response.json();
      if (result.success) {
        // Redirect to Stripe checkout
        window.location.href = result.checkout_url;
      } else {
        setError(result.error || 'Failed to create checkout session');
      }
    } catch {
      setError('Failed to process checkout. Please try again.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink flex items-center justify-center">
        <div className="text-center">
          <div className="spinner mx-auto mb-4"></div>
          <p className="text-gray-600">Loading checkout...</p>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink flex items-center justify-center">
        <Card className="text-center py-12">
          <div className="text-6xl mb-4">📚</div>
          <h3 className="text-2xl font-bold text-gray-800 mb-4">Book Not Found</h3>
          <p className="text-gray-600 mb-6">
            The book you&apos;re looking for doesn&apos;t exist.
          </p>
          <Link href="/dashboard">
            <Button>Back to Dashboard</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink">
      <Navigation showCreateButton={true} showDashboardButton={true} />

      <main className="px-6 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-800 mb-4">Complete Your Purchase</h1>
            <p className="text-gray-600">Get your custom children&apos;s book delivered as a high-resolution PDF</p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Book Summary */}
            <Card>
              <h3 className="text-xl font-bold text-gray-800 mb-4">Your Book</h3>
              <div className="space-y-4">
                <div className="aspect-[3/4] bg-gradient-to-br from-blue-200 to-purple-300 rounded-lg flex items-center justify-center">
                  <span className="text-6xl">📖</span>
                </div>
                <div>
                  <h4 className="font-bold text-gray-800 text-lg">{book.title}</h4>
                  <p className="text-gray-600 text-sm mt-1">{book.plot_description}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {book.themes.map(theme => (
                    <span
                      key={theme}
                      className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full"
                    >
                      {theme}
                    </span>
                  ))}
                </div>
              </div>
            </Card>

            {/* Checkout Form */}
            <Card>
              <h3 className="text-xl font-bold text-gray-800 mb-4">Purchase Details</h3>
              
              <div className="space-y-6">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium">Custom Children&apos;s Book</span>
                    <span className="font-bold text-lg">$24.99</span>
                  </div>
                  <div className="text-sm text-gray-600">
                    High-resolution PDF download
                  </div>
                </div>

                <form onSubmit={handleCheckout} className="space-y-4">
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  
                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                      <p className="text-red-600 text-sm">{error}</p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    loading={checkoutLoading}
                    size="lg"
                    className="w-full animate-pulse-glow"
                  >
                    Proceed to Payment
                  </Button>
                </form>

                <div className="text-center">
                  <p className="text-sm text-gray-500">
                    Secure payment powered by Stripe
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Features */}
          <Card className="mt-8">
            <h3 className="text-xl font-bold text-gray-800 mb-4 text-center">What You Get</h3>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-4xl mb-3">📱</div>
                <h4 className="font-bold text-gray-800 mb-2">Instant Download</h4>
                <p className="text-sm text-gray-600">Get your PDF immediately after purchase</p>
              </div>
              <div className="text-center">
                <div className="text-4xl mb-3">🖨️</div>
                <h4 className="font-bold text-gray-800 mb-2">Print Ready</h4>
                <p className="text-sm text-gray-600">High-resolution format perfect for printing</p>
              </div>
              <div className="text-center">
                <div className="text-4xl mb-3">♻️</div>
                <h4 className="font-bold text-gray-800 mb-2">Re-download Anytime</h4>
                <p className="text-sm text-gray-600">Access your book from your dashboard</p>
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
