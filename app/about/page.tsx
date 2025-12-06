import { Navigation } from '@/components/Navigation';
import { Card } from '@/components/ui/Card';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink">
      <Navigation showCreateButton={true} showDashboardButton={true} />
      
      <main className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-16">
            <h1 className="text-5xl font-bold text-gray-800 mb-6 animate-float">
              About Build-A-Book 📚
            </h1>
            <p className="text-xl text-gray-600">
              Learn more about our mission to create magical stories for children everywhere
            </p>
          </div>

          {/* Main Content */}
          <div className="space-y-8">
            <Card className="bg-gradient-to-br from-blue-100 to-blue-200 border-blue-300">
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Our Story</h2>
              <div className="prose prose-lg max-w-none">
                <p className="text-gray-700 leading-relaxed">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
                </p>
                <p className="text-gray-700 leading-relaxed">
                  Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis.
                </p>
              </div>
            </Card>

            <Card className="bg-gradient-to-br from-pink-100 to-pink-200 border-pink-300">
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Our Mission</h2>
              <div className="prose prose-lg max-w-none">
                <p className="text-gray-700 leading-relaxed">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
                </p>
                <p className="text-gray-700 leading-relaxed">
                  Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.
                </p>
              </div>
            </Card>

            <Card className="bg-gradient-to-br from-green-100 to-green-200 border-green-300">
              <h2 className="text-3xl font-bold text-gray-800 mb-6">How We Work</h2>
              <div className="prose prose-lg max-w-none">
                <p className="text-gray-700 leading-relaxed">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
                </p>
                <p className="text-gray-700 leading-relaxed">
                  Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis.
                </p>
              </div>
            </Card>

            <Card className="bg-gradient-to-br from-yellow-100 to-yellow-200 border-yellow-300">
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Our Team</h2>
              <div className="prose prose-lg max-w-none">
                <p className="text-gray-700 leading-relaxed">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
                </p>
                <p className="text-gray-700 leading-relaxed">
                  Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis.
                </p>
              </div>
            </Card>
          </div>

          {/* CTA Section */}
          <Card className="text-center py-12 mt-16 bg-gradient-to-br from-purple-100 to-purple-200 border-purple-300">
            <h2 className="text-3xl font-bold text-gray-800 mb-4">
              Ready to Create Your Story?
            </h2>
            <p className="text-gray-600 mb-6">
              Join thousands of families who&apos;ve created magical memories with custom books
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href="/create" className="btn-primary">
                Start Creating
              </a>
              <a href="/dashboard" className="btn-outline">
                View My Books
              </a>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
