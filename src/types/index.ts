// src/types/index.ts
export interface User {
  id: string;
  apiKey: string;
  apiKeyHash: string;
  usageLimit: number;
  currentUsage: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiUsage {
  id: string;
  userId: string;
  toolName: string;
  requestId: string;
  timestamp: Date;
  success: boolean;
  responseSize: number;
}

export interface PaymentLinkRequest {
  amount: number;
  currency: string;
  description: string;
  customerId?: string;
  metadata?: Record<string, string>;
}

export interface PaymentLinkResponse {
  paymentUrl: string;
  paymentId: string;
  expiresAt: Date;
  status: 'pending' | 'completed' | 'expired';
}

export interface SubscriptionStatusRequest {
  customerId: string;
  subscriptionId?: string;
}

export interface SubscriptionStatusResponse {
  customerId: string;
  subscriptionId: string;
  status: 'active' | 'canceled' | 'incomplete' | 'incomplete_expired' | 'past_due' | 'unpaid' | 'paused';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  items: Array<{
    id: string;
    priceId: string;
    quantity: number;
    unitAmount: number;
    currency: string;
  }>;
  totalMonthlyAmount: number;
}

export interface RefundRequest {
  paymentIntentId: string;
  amount?: number;
  reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer' | 'expired_uncaptured_charge';
  metadata?: Record<string, string>;
}

export interface RefundResponse {
  refundId: string;
  paymentIntentId: string;
  amount: number;
  currency: string;
  status: 'succeeded' | 'failed' | 'pending';
  createdAt: Date;
  reason?: string;
}

export interface AuthContext {
  userId: string;
  apiKey: string;
  usageLimit: number;
  currentUsage: number;
}

export interface ToolResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata?: {
    requestId: string;
    timestamp: string;
    processingTimeMs: number;
  };
}