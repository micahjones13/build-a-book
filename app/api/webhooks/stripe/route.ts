import { NextRequest, NextResponse } from 'next/server';
import { StripeService } from '@/lib/stripe';
import { DatabaseService } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get('stripe-signature');

    if (!signature) {
      return NextResponse.json(
        { error: 'Missing stripe signature' },
        { status: 400 }
      );
    }

    // Verify webhook signature
    const event = StripeService.verifyWebhookSignature(body, signature);

    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed':
        const session = event.data.object;
        
        if (!session.metadata?.book_id) {
          console.error('Missing book_id in session metadata');
          return NextResponse.json(
            { error: 'Missing book_id in session metadata' },
            { status: 400 }
          );
        }
        
        // Create order record
        await DatabaseService.createOrder({
          book_id: session.metadata.book_id,
          email: session.customer_email || '',
          stripe_payment_id: session.id,
          amount: session.amount_total || 0,
          currency: session.currency || 'usd',
          status: 'completed',
        });

        // Update book status to purchased
        await DatabaseService.updateBookStatus(session.metadata.book_id, 'purchased');
        
        console.log('Payment succeeded:', session.id);
        break;

      case 'payment_intent.payment_failed':
        const paymentIntent = event.data.object;
        console.log('Payment failed:', paymentIntent.id);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 400 }
    );
  }
}
