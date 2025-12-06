export interface Order {
  id: string;
  book_id: string;
  user_id?: string | null;
  email: string;
  stripe_payment_id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  created_at: string;
}

export interface CheckoutRequest {
  book_id: string;
  email: string;
  success_url: string;
  cancel_url: string;
}

export interface CheckoutResponse {
  success: boolean;
  checkout_url?: string;
  error?: string;
}

export interface StripeWebhookEvent {
  type: string;
  data: {
    object: {
      id: string;
      payment_status: string;
      amount_total: number;
      customer_email?: string;
    };
  };
}
