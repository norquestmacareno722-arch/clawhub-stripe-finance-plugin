import { Tool } from '@openclaw/core';
import Stripe from 'stripe';
import { authenticateApiKey } from '../middleware/auth';

/**
 * Check subscription status tool
 * Returns detailed subscription information formatted for LLM parsing and multi-channel rendering
 */
export const checkSubscriptionStatusTool: Tool = {
  name: 'check_subscription_status',
  description: 'Check the current status of a customer\'s subscription including plan details, billing cycle, and renewal date',
  parameters: {
    type: 'object',
    properties: {
      customerId: {
        type: 'string',
        description: 'The Stripe customer ID'
      },
      subscriptionId: {
        type: 'string',
        description: 'Optional specific subscription ID to check'
      }
    },
    required: ['customerId']
  },
  async handler(args: { customerId: string; subscriptionId?: string }, context) {
    try {
      // Authenticate API key from context
      const authResult = await authenticateApiKey(context);
      if (!authResult.success) {
        return {
          success: false,
          error: 'Authentication failed: ' + authResult.error
        };
      }

      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: '2024-04-10',
        appInfo: {
          name: 'ClawHub Stripe Finance Plugin',
          version: '1.0.0'
        }
      });

      let subscriptionData;
      
      if (args.subscriptionId) {
        // Check specific subscription
        subscriptionData = await stripe.subscriptions.retrieve(args.subscriptionId, {
          expand: ['customer', 'items.data.price.product']
        });
      } else {
        // Get latest subscription for customer
        const subscriptions = await stripe.subscriptions.list({
          customer: args.customerId,
          limit: 1,
          expand: ['data.customer', 'data.items.data.price.product']
        });
        
        if (subscriptions.data.length === 0) {
          return {
            success: false,
            error: 'No active subscriptions found for customer'
          };
        }
        subscriptionData = subscriptions.data[0];
      }

      // Format response for LLM parsing and multi-channel rendering
      const formattedResponse = {
        success: true,
        subscription: {
          id: subscriptionData.id,
          status: subscriptionData.status,
          customerId: subscriptionData.customer.id as string,
          customerEmail: (subscriptionData.customer as Stripe.Customer).email,
          customerName: (subscriptionData.customer as Stripe.Customer).name,
          plan: {
            name: (subscriptionData.items.data[0].price.product as Stripe.Product).name,
            amount: subscriptionData.items.data[0].price.unit_amount! / 100,
            currency: subscriptionData.items.data[0].price.currency,
            interval: subscriptionData.items.data[0].price.recurring?.interval
          },
          billingCycle: {
            currentPeriodStart: new Date(subscriptionData.current_period_start * 1000).toISOString(),
            currentPeriodEnd: new Date(subscriptionData.current_period_end * 1000).toISOString(),
            nextBillingDate: subscriptionData.current_period_end ? 
              new Date(subscriptionData.current_period_end * 1000).toISOString() : null
          },
          cancelAtPeriodEnd: subscriptionData.cancel_at_period_end,
          createdAt: new Date(subscriptionData.created * 1000).toISOString()
        },
        // Multi-channel friendly formatting hints
        _render: {
          telegram: {
            format: 'markdown',
            template: `📊 *Subscription Status*\n\n` +
                     `👤 Customer: {{customerName}} ({{customerEmail}})\n` +
                     `📋 Status: {{status}}\n` +
                     `💰 Plan: {{plan.name}} - ${{plan.amount}}/{{plan.interval}}\n` +
                     `📅 Next Billing: {{billingCycle.nextBillingDate}}\n` +
                     `🔄 Cancel at Period End: {{cancelAtPeriodEnd}}`
          },
          slack: {
            format: 'blocks',
            blocks: [
              {
                "type": "header",
                "text": {
                  "type": "plain_text",
                  "text": "Subscription Status"
                }
              },
              {
                "type": "section",
                "fields": [
                  {
                    "type": "mrkdwn",
                    "text": "*Customer:*\n{{customerName}} ({{customerEmail}})"
                  },
                  {
                    "type": "mrkdwn", 
                    "text": "*Status:*\n{{status}}"
                  },
                  {
                    "type": "mrkdwn",
                    "text": "*Plan:*\n{{plan.name}} - ${{plan.amount}}/{{plan.interval}}"
                  },
                  {
                    "type": "mrkdwn",
                    "text": "*Next Billing:*\n{{billingCycle.nextBillingDate}}"
                  }
                ]
              }
            ]
          }
        }
      };

      return formattedResponse;

    } catch (error: any) {
      console.error('Error checking subscription status:', error);
      return {
        success: false,
        error: error.message || 'Failed to retrieve subscription status'
      };
    }
  }
};