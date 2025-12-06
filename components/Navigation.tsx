'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';

interface NavigationProps {
  showCreateButton?: boolean;
  showDashboardButton?: boolean;
}

export const Navigation: React.FC<NavigationProps> = ({
  showCreateButton = true,
  showDashboardButton = true,
}) => {
  return (
    <nav className="px-6 py-4 bg-gray-800 backdrop-blur-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <Link href="/" className="text-2xl font-bold text-white hover:text-yellow-300 transition-colors cursor-pointer">
          📚 Build-A-Book
        </Link>
        
        <div className="flex items-center space-x-4">
          {showDashboardButton && (
            <Link href="/dashboard" className="text-gray-200 hover:text-white font-medium transition-colors cursor-pointer">
              My Books
            </Link>
          )}
          <Link href="/about" className="text-gray-200 hover:text-white font-medium transition-colors cursor-pointer">
            About
          </Link>
          {showCreateButton && (
            <Link href="/create">
              <Button size="sm">Create New Book</Button>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
};
