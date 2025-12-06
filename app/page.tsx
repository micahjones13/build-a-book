import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Navigation } from "@/components/Navigation";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-pastel-blue via-pastel-purple to-pastel-pink">
      <Navigation showCreateButton={true} showDashboardButton={true} />

      {/* Hero Section */}
      <main className="px-6 py-16">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h1 className="text-6xl md:text-7xl font-bold text-gray-800 mb-6 animate-float">
            ✨ Create Magic ✨
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto">
              Turn your child&apos;s imagination into a personalized storybook with AI-powered illustrations and custom characters
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/create">
                <Button size="lg" className="animate-pulse-glow">
                  Start Creating Your Book
                </Button>
              </Link>
              <Button variant="outline" size="lg">
                Watch Demo
              </Button>
            </div>
          </div>

          {/* How It Works */}
          <div className="mb-16">
            <h2 className="text-4xl font-bold text-center text-gray-800 mb-12">
              How It Works
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              <Card className="text-center">
                <div className="text-6xl mb-4">📝</div>
                <h3 className="text-xl font-bold text-gray-800 mb-3">Tell Your Story</h3>
                <p className="text-gray-600">
                  Describe your story idea, choose themes, and set the age range for your perfect children&apos;s book.
                </p>
              </Card>
              <Card className="text-center">
                <div className="text-6xl mb-4">👥</div>
                <h3 className="text-xl font-bold text-gray-800 mb-3">Add Characters</h3>
                <p className="text-gray-600">
                  Upload photos of your child or family members to create custom characters that star in the story.
                </p>
              </Card>
              <Card className="text-center">
                <div className="text-6xl mb-4">🎨</div>
                <h3 className="text-xl font-bold text-gray-800 mb-3">AI Creates Magic</h3>
                <p className="text-gray-600">
                  Our AI writes your story and creates beautiful, consistent illustrations featuring your custom characters.
                </p>
              </Card>
            </div>
          </div>

          {/* Features */}
          <div className="mb-16">
            <h2 className="text-4xl font-bold text-center text-gray-800 mb-12">
              Why Choose Build-A-Book?
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="text-center bg-gradient-to-br from-blue-100 to-blue-200 border-blue-300">
                <div className="text-4xl mb-3">🤖</div>
                <h3 className="font-bold text-gray-800 mb-2">AI-Powered</h3>
                <p className="text-sm text-gray-600">Advanced AI creates engaging, age-appropriate stories</p>
              </Card>
              <Card className="text-center bg-gradient-to-br from-pink-100 to-pink-200 border-pink-300">
                <div className="text-4xl mb-3">🎭</div>
                <h3 className="font-bold text-gray-800 mb-2">Custom Characters</h3>
                <p className="text-sm text-gray-600">Your child becomes the star of their own story</p>
              </Card>
              <Card className="text-center bg-gradient-to-br from-green-100 to-green-200 border-green-300">
                <div className="text-4xl mb-3">📖</div>
                <h3 className="font-bold text-gray-800 mb-2">Professional Quality</h3>
                <p className="text-sm text-gray-600">High-resolution PDFs perfect for printing</p>
              </Card>
              <Card className="text-center bg-gradient-to-br from-yellow-100 to-yellow-200 border-yellow-300">
                <div className="text-4xl mb-3">⚡</div>
                <h3 className="font-bold text-gray-800 mb-2">Fast & Easy</h3>
                <p className="text-sm text-gray-600">Create your book in minutes, not hours</p>
              </Card>
            </div>
          </div>

          {/* Pricing */}
          <div className="mb-16">
            <h2 className="text-4xl font-bold text-center text-gray-800 mb-12">
              Simple, Transparent Pricing
            </h2>
            <div className="max-w-md mx-auto">
              <Card className="text-center">
                <div className="text-5xl mb-4">📖</div>
                <h3 className="text-2xl font-bold text-gray-800 mb-2">One Book</h3>
                <div className="text-4xl font-bold text-blue-600 mb-4">$24.99</div>
                <ul className="text-left space-y-2 mb-6">
                  <li className="flex items-center">
                    <span className="text-green-500 mr-2">✓</span>
                    Custom story with your plot
                  </li>
                  <li className="flex items-center">
                    <span className="text-green-500 mr-2">✓</span>
                    Up to 3 custom characters
                  </li>
                  <li className="flex items-center">
                    <span className="text-green-500 mr-2">✓</span>
                    AI-generated illustrations
                  </li>
                  <li className="flex items-center">
                    <span className="text-green-500 mr-2">✓</span>
                    High-resolution PDF download
                  </li>
                  <li className="flex items-center">
                    <span className="text-green-500 mr-2">✓</span>
                    Edit and regenerate content
                  </li>
                </ul>
                <Link href="/create">
                  <Button size="lg" className="w-full">
                    Start Creating
                  </Button>
                </Link>
              </Card>
            </div>
          </div>

          {/* CTA Section */}
          <div className="text-center bg-white rounded-3xl p-12 shadow-strong">
            <h2 className="text-4xl font-bold text-gray-800 mb-4">
              Ready to Create Magic?
            </h2>
            <p className="text-xl text-gray-600 mb-8">
              Join thousands of families who&apos;ve created unforgettable memories with custom books
            </p>
            <Link href="/create">
              <Button size="lg" className="animate-bounce">
                Create Your Book Now
              </Button>
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-800 text-white py-12 mt-16">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <div className="text-2xl font-bold mb-4">📚 Build-A-Book</div>
          <p className="text-gray-400 mb-6">
            Creating magical stories for children everywhere
          </p>
          <div className="flex justify-center space-x-6 text-sm text-gray-400">
            <a href="#" className="hover:text-white cursor-pointer">Privacy Policy</a>
            <a href="#" className="hover:text-white cursor-pointer">Terms of Service</a>
            <a href="#" className="hover:text-white cursor-pointer">Contact Us</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
