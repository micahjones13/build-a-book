import { createClient } from '@vercel/postgres';
import { Book, CreateBookRequest } from '@/types/book';
import { Character } from '@/types/character';
import { Page } from '@/types/page';
import { Order } from '@/types/order';
import { v4 as uuidv4 } from 'uuid';

// Create database client
// Automatically reads from POSTGRES_URL or POSTGRES_URL_NON_POOLING env vars
const db = createClient({
  connectionString: process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING,
});

export class DatabaseService {
  /**
   * Initialize database tables
   */
  static async initializeTables() {
    try {
      // Create users table
      await db.sql`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email VARCHAR(255) UNIQUE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `;

      // Create books table
      await db.sql`
        CREATE TABLE IF NOT EXISTS books (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          session_id VARCHAR(255),
          email VARCHAR(255),
          title VARCHAR(255) NOT NULL,
          plot_description TEXT NOT NULL,
          age_range VARCHAR(50) NOT NULL,
          themes TEXT[] DEFAULT '{}',
          status VARCHAR(50) DEFAULT 'draft',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `;

      // Create characters table
      await db.sql`
        CREATE TABLE IF NOT EXISTS characters (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          book_id UUID REFERENCES books(id) ON DELETE CASCADE,
          name VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          image_url TEXT NOT NULL,
          visual_details JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `;

      // Create pages table
      await db.sql`
        CREATE TABLE IF NOT EXISTS pages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          book_id UUID REFERENCES books(id) ON DELETE CASCADE,
          page_number INTEGER NOT NULL,
          story_text TEXT NOT NULL,
          image_url TEXT,
          image_prompt TEXT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `;

      // Create orders table
      await db.sql`
        CREATE TABLE IF NOT EXISTS orders (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          book_id UUID REFERENCES books(id) ON DELETE CASCADE,
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          email VARCHAR(255) NOT NULL,
          stripe_payment_id VARCHAR(255) UNIQUE NOT NULL,
          amount INTEGER NOT NULL,
          currency VARCHAR(10) NOT NULL,
          status VARCHAR(50) DEFAULT 'pending',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `;

      // Create indexes
      await db.sql`CREATE INDEX IF NOT EXISTS idx_books_session_id ON books(session_id)`;
      await db.sql`CREATE INDEX IF NOT EXISTS idx_books_user_id ON books(user_id)`;
      await db.sql`CREATE INDEX IF NOT EXISTS idx_characters_book_id ON characters(book_id)`;
      await db.sql`CREATE INDEX IF NOT EXISTS idx_pages_book_id ON pages(book_id)`;
      await db.sql`CREATE INDEX IF NOT EXISTS idx_orders_book_id ON orders(book_id)`;

      console.log('Database tables initialized successfully');
    } catch (error) {
      console.error('Error initializing database tables:', error);
      throw error;
    }
  }

  /**
   * Create a new book
   */
  static async createBook(request: CreateBookRequest): Promise<Book> {
    try {
      const bookId = uuidv4();
      const themes = request.themes || [];
      
      const result = await db.sql`
        INSERT INTO books (id, user_id, session_id, email, title, plot_description, age_range, themes)
        VALUES (${bookId}, ${request.user_id || null}, ${request.session_id || null}, ${request.email || null}, ${request.title}, ${request.plot_description}, ${request.age_range}, ${themes as unknown as string})
        RETURNING *
      `;

      return result.rows[0] as Book;
    } catch (error) {
      console.error('Error creating book:', error);
      throw error;
    }
  }

  /**
   * Get book by ID
   */
  static async getBook(bookId: string): Promise<Book | null> {
    try {
      const result = await db.sql`
        SELECT * FROM books WHERE id = ${bookId}
      `;

      return result.rows[0] as Book || null;
    } catch (error) {
      console.error('Error getting book:', error);
      throw error;
    }
  }

  /**
   * Get books by session ID
   */
  static async getBooksBySession(sessionId: string): Promise<Book[]> {
    try {
      const result = await db.sql`
        SELECT * FROM books WHERE session_id = ${sessionId} ORDER BY created_at DESC
      `;

      return result.rows as Book[];
    } catch (error) {
      console.error('Error getting books by session:', error);
      throw error;
    }
  }

  /**
   * Get books by user ID
   */
  static async getBooksByUser(userId: string): Promise<Book[]> {
    try {
      const result = await db.sql`
        SELECT * FROM books WHERE user_id = ${userId} ORDER BY created_at DESC
      `;

      return result.rows as Book[];
    } catch (error) {
      console.error('Error getting books by user:', error);
      throw error;
    }
  }

  /**
   * Update book status
   */
  static async updateBookStatus(bookId: string, status: string): Promise<void> {
    try {
      await db.sql`
        UPDATE books 
        SET status = ${status}, updated_at = NOW()
        WHERE id = ${bookId}
      `;
    } catch (error) {
      console.error('Error updating book status:', error);
      throw error;
    }
  }

  /**
   * Create a character
   */
  static async createCharacter(character: Omit<Character, 'id' | 'created_at'>): Promise<Character> {
    try {
      const characterId = uuidv4();
      
      const result = await db.sql`
        INSERT INTO characters (id, book_id, name, description, image_url, visual_details)
        VALUES (${characterId}, ${character.book_id}, ${character.name}, ${character.description}, ${character.image_url}, ${character.visual_details ? JSON.stringify(character.visual_details) : null})
        RETURNING *
      `;

      return result.rows[0] as Character;
    } catch (error) {
      console.error('Error creating character:', error);
      throw error;
    }
  }

  /**
   * Get characters by book ID
   */
  static async getCharactersByBook(bookId: string): Promise<Character[]> {
    try {
      const result = await db.sql`
        SELECT * FROM characters WHERE book_id = ${bookId} ORDER BY created_at
      `;

      return result.rows as Character[];
    } catch (error) {
      console.error('Error getting characters:', error);
      throw error;
    }
  }

  /**
   * Create a page
   */
  static async createPage(page: Omit<Page, 'id' | 'created_at' | 'updated_at'>): Promise<Page> {
    try {
      const pageId = uuidv4();
      
      const result = await db.sql`
        INSERT INTO pages (id, book_id, page_number, story_text, image_url, image_prompt)
        VALUES (${pageId}, ${page.book_id}, ${page.page_number}, ${page.story_text}, ${page.image_url || null}, ${page.image_prompt})
        RETURNING *
      `;

      return result.rows[0] as Page;
    } catch (error) {
      console.error('Error creating page:', error);
      throw error;
    }
  }

  /**
   * Get pages by book ID
   */
  static async getPagesByBook(bookId: string): Promise<Page[]> {
    try {
      const result = await db.sql`
        SELECT * FROM pages WHERE book_id = ${bookId} ORDER BY page_number
      `;

      return result.rows as Page[];
    } catch (error) {
      console.error('Error getting pages:', error);
      throw error;
    }
  }

  /**
   * Update page
   */
  static async updatePage(pageId: string, updates: Partial<Page>): Promise<Page> {
    try {
      const result = await db.sql`
        UPDATE pages 
        SET story_text = ${updates.story_text || ''}, 
            image_url = ${updates.image_url || null}, 
            image_prompt = ${updates.image_prompt || ''},
            updated_at = NOW()
        WHERE id = ${pageId}
        RETURNING *
      `;

      return result.rows[0] as Page;
    } catch (error) {
      console.error('Error updating page:', error);
      throw error;
    }
  }

  /**
   * Create an order
   */
  static async createOrder(order: Omit<Order, 'id' | 'created_at'>): Promise<Order> {
    try {
      const orderId = uuidv4();
      
      const result = await db.sql`
        INSERT INTO orders (id, book_id, user_id, email, stripe_payment_id, amount, currency, status)
        VALUES (${orderId}, ${order.book_id}, ${order.user_id || null}, ${order.email}, ${order.stripe_payment_id}, ${order.amount}, ${order.currency}, ${order.status})
        RETURNING *
      `;

      return result.rows[0] as Order;
    } catch (error) {
      console.error('Error creating order:', error);
      throw error;
    }
  }

  /**
   * Update order status
   */
  static async updateOrderStatus(stripePaymentId: string, status: string): Promise<void> {
    try {
      await db.sql`
        UPDATE orders 
        SET status = ${status}
        WHERE stripe_payment_id = ${stripePaymentId}
      `;
    } catch (error) {
      console.error('Error updating order status:', error);
      throw error;
    }
  }
}
