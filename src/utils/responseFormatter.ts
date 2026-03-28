import { ToolResponse } from '../types';

/**
 * Response formatter utilities for multi-channel compatibility
 * Ensures LLM-friendly data structures that render well in Telegram/Slack
 */
export class ResponseFormatter {
  /**
   * Format payment link response for LLM parsing and channel rendering
   */
  static formatPaymentLink(paymentLink: any, customerId?: string): ToolResponse {
    const formatted = {
      success: true,
      type: 'payment_link',
      data: {
        payment_url: paymentLink.url,
        client_secret: paymentLink.client_secret,
        amount: paymentLink.amount ? (paymentLink.amount / 100).toFixed(2) : null,
        currency: paymentLink.currency?.toUpperCase() || 'USD',
        description: paymentLink.description || 'Payment Request',
        expires_at: paymentLink.expires_at ? new Date(paymentLink.expires_at * 1000).toISOString() : null,
        customer_id: customerId || null,
        metadata: paymentLink.metadata || {}
      },
      display: {
        title: '💳 Payment Link Generated',
        summary: `Amount: ${paymentLink.amount ? (paymentLink.amount / 100).toFixed(2) : 'Variable'} ${paymentLink.currency?.toUpperCase() || 'USD'}`,
        url: paymentLink.url,
        expires: paymentLink.expires_at ? new Date(paymentLink.expires_at * 1000).toLocaleString() : 'No expiration'
      }
    };
    
    return formatted;
  }

  /**
   * Format subscription status response
   */
  static formatSubscriptionStatus(subscription: any, customer?: any): ToolResponse {
    const statusEmojis: Record<string, string> = {
      active: '✅',
      trialing: '🧪',
      past_due: '⚠️',
      unpaid: '❌',
      canceled: '🗑️',
      incomplete: '🔄',
      incomplete_expired: '⏰'
    };

    const formatted = {
      success: true,
      type: 'subscription_status',
      data: {
        subscription_id: subscription.id,
        customer_id: subscription.customer,
        customer_email: customer?.email || null,
        customer_name: customer?.name || null,
        status: subscription.status,
        current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
        current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
        cancel_at_period_end: subscription.cancel_at_period_end,
        items: subscription.items?.data?.map((item: any) => ({
          price_id: item.price.id,
          product_name: item.price.product?.name || 'Unknown Product',
          unit_amount: item.price.unit_amount ? (item.price.unit_amount / 100).toFixed(2) : null,
          currency: item.price.currency?.toUpperCase() || 'USD',
          quantity: item.quantity
        })) || [],
        metadata: subscription.metadata || {}
      },
      display: {
        title: `${statusEmojis[subscription.status] || '📊'} Subscription Status`,
        customer: customer?.email || subscription.customer,
        status: subscription.status.replace('_', ' '),
        period: `${new Date(subscription.current_period_start * 1000).toLocaleDateString()} - ${new Date(subscription.current_period_end * 1000).toLocaleDateString()}`,
        items_summary: subscription.items?.data?.map((item: any) => 
          `${item.price.product?.name || 'Product'}: ${(item.price.unit_amount / 100).toFixed(2)} ${item.price.currency?.toUpperCase() || 'USD'} x ${item.quantity}`
        ).join('\n') || 'No items'
      }
    };

    return formatted;
  }

  /**
   * Format refund response
   */
  static formatRefund(refund: any, charge?: any): ToolResponse {
    const formatted = {
      success: true,
      type: 'refund',
      data: {
        refund_id: refund.id,
        charge_id: refund.charge,
        amount: (refund.amount / 100).toFixed(2),
        currency: refund.currency?.toUpperCase() || 'USD',
        reason: refund.reason || 'requested_by_customer',
        status: refund.status,
        created: new Date(refund.created * 1000).toISOString(),
        payment_intent: refund.payment_intent || null,
        metadata: refund.metadata || {},
        charge_details: {
          amount: charge ? (charge.amount / 100).toFixed(2) : null,
          currency: charge?.currency?.toUpperCase() || null,
          customer_email: charge?.billing_details?.email || null,
          description: charge?.description || null
        }
      },
      display: {
        title: '💰 Refund Issued',
        amount: `${(refund.amount / 100).toFixed(2)} ${refund.currency?.toUpperCase() || 'USD'}`,
        reason: refund.reason?.replace('_', ' ') || 'Customer Request',
        status: refund.status,
        date: new Date(refund.created * 1000).toLocaleString()
      }
    };

    return formatted;
  }

  /**
   * Format error response
   */
  static formatError(error: any, context: string): ToolResponse {
    const formatted = {
      success: false,
      type: 'error',
      error: {
        message: error.message || 'Unknown error occurred',
        code: error.code || 'unknown_error',
        context: context,
        timestamp: new Date().toISOString()
      },
      display: {
        title: '❌ Operation Failed',
        message: error.message || 'An error occurred during the operation',
        context: context
      }
    };

    return formatted;
  }
}