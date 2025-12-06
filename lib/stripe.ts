import Stripe from 'stripe';
import { CheckoutRequest, CheckoutResponse } from '@/types/order';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-09-30.clover',
});

export class StripeService {
  /**
   * Create a checkout session for a book purchase
   */
  static async createCheckoutSession(request: CheckoutRequest): Promise<CheckoutResponse> {
    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: process.env.BOOK_CURRENCY || 'usd',
              product_data: {
                name: 'Custom Children\'s Book',
                description: 'AI-generated personalized children\'s book with custom characters',
                images: [], // Add book cover image if available
              },
              unit_amount: parseInt(process.env.BOOK_PRICE || '2499'), // $24.99
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: request.success_url,
        cancel_url: request.cancel_url,
        customer_email: request.email,
        metadata: {
          book_id: request.book_id,
        },
      });

      return {
        success: true,
        checkout_url: session.url || '',
      };
    } catch (error) {
      console.error('Error creating checkout session:', error);
      return {
        success: false,
        error: 'Failed to create checkout session',
      };
    }
  }

  /**
   * Retrieve a checkout session
   */
  static async getCheckoutSession(sessionId: string) {
    try {
      return await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      console.error('Error retrieving checkout session:', error);
      throw error;
    }
  }

  /**
   * Verify webhook signature
   */
  static verifyWebhookSignature(payload: string, signature: string) {
    try {
      return stripe.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET!
      );
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      throw error;
    }
  }

  /**
   * Create a payment intent (alternative to checkout sessions)
   */
  static async createPaymentIntent(amount: number, metadata: Record<string, string>) {
    try {
      return await stripe.paymentIntents.create({
        amount,
        currency: process.env.BOOK_CURRENCY || 'usd',
        metadata,
      });
    } catch (error) {
      console.error('Error creating payment intent:', error);
      throw error;
    }
  }
}
