import { NextRequest, NextResponse } from 'next/server';
import { StripeService } from '@/lib/stripe';
import { CheckoutRequest } from '@/types/order';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    const { book_id, email } = body;

    if (!book_id || !email) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const checkoutRequest: CheckoutRequest = {
      book_id,
      email,
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/book/${book_id}/success`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/book/${book_id}/preview`,
    };

    const result = await StripeService.createCheckoutSession(checkoutRequest);

    if (result.success) {
      return NextResponse.json(result);
    } else {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Error creating checkout session:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}
