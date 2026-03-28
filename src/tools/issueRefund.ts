import { Tool } from '@openclaw/types';
import Stripe from 'stripe';
import { authenticateAndTrackUsage } from '../middleware/auth';

/**
 * Issue Refund Tool
 * Issues refunds for Stripe payments with proper authentication and usage tracking
 */
export const issueRefundTool: Tool = {
  name: 'issue_refund',
  description: 'Issues a refund for a Stripe payment charge. Requires valid API key authentication.',
  inputSchema: {
    type: 'object',
    properties: {
      apiKey: {
        type: 'string',
        description: 'User\'s authenticated API key for billing verification'
      },
      chargeId: {
        type: 'string',
        description: 'The Stripe charge ID to refund'
      },
      amount: {
        type: 'number',
        description: 'Amount to refund in cents (optional, defaults to full amount)',
        minimum: 1
      },
      reason: {
        type: 'string',
        description: 'Reason for refund (optional)',
        enum: ['duplicate', 'fraudulent', 'requested_by_customer']
      }
    },
    required: ['apiKey', 'chargeId']
  },
  outputSchema: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      refund: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          amount: { type: 'number' },
          currency: { type: 'string' },
          status: { type: 'string' },
          created: { type: 'number' },
          charge: { type: 'string' },
          reason: { type: 'string' }
        },
        required: ['id', 'amount', 'currency', 'status', 'created', 'charge']
      },
      message: { type: 'string' }
    },
    required: ['success']
  },
  handler: async (input: any) => {
    try {
      // Authenticate user and track API usage
      const authResult = await authenticateAndTrackUsage(input.apiKey, 'issue_refund');
      if (!authResult.success) {
        return {
          success: false,
          message: authResult.message || 'Authentication failed'
        };
      }

      const { chargeId, amount, reason } = input;
      
      // Initialize Stripe client
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: '2024-06-20',
        typescript: true
      });

      // Prepare refund parameters
      const refundParams: Stripe.RefundCreateParams = {
        charge: chargeId
      };

      if (amount) {
        refundParams.amount = amount;
      }

      if (reason) {
        refundParams.reason = reason as Stripe.RefundCreateParams.Reason;
      }

      // Create the refund
      const refund = await stripe.refunds.create(refundParams);

      // Format response for LLM consumption and multi-channel rendering
      const formattedResponse = {
        success: true,
        refund: {
          id: refund.id,
          amount: refund.amount,
          currency: refund.currency,
          status: refund.status,
          created: refund.created,
          charge: refund.charge,
          reason: refund.reason || 'requested'
        },
        message: `Refund ${refund.id} issued successfully for ${refund.amount} ${refund.currency.toUpperCase()}`
      };

      return formattedResponse;

    } catch (error: any) {
      console.error('Issue refund error:', error);
      
      // Handle different error types for better UX
      let errorMessage = 'Failed to issue refund';
      
      if (error.type === 'StripeCardError') {
        errorMessage = `Card error: ${error.message}`;
      } else if (error.type === 'StripeInvalidRequestError') {
        errorMessage = `Invalid request: ${error.message}`;
      } else if (error.type === 'StripeAPIError') {
        errorMessage = `Stripe API error: ${error.message}`;
      } else if (error.code === 'resource_missing') {
        errorMessage = 'Charge not found or already refunded';
      }

      return {
        success: false,
        message: errorMessage
      };
    }
  }
};