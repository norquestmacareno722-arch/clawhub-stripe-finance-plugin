import { Tool } from '@openclaw/core';
import Stripe from 'stripe';
import { z } from 'zod';
import { formatResponseForLLM } from '../utils/responseFormatter';
import { StripeAuthError, StripeBusinessError } from '../utils/errors';

// Initialize Stripe with the secret key from environment variables
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16', // Use the correct API version
});

/**
 * Schema for the input parameters of the generate payment link tool.
 */
const GeneratePaymentLinkInputSchema = z.object({
  amount: z.number().positive().describe('The amount to charge in the smallest currency unit (e.g., cents for USD).'),
  currency: z.string().default('usd').describe('The three-letter ISO currency code (e.g., "usd", "eur").'),
  metadata: z.record(z.string()).optional().describe('Additional metadata to attach to the payment.'),
  description: z.string().optional().describe('A description of the payment.'),
});

/**
 * Generates a Stripe payment link or checkout session.
 * 
 * This tool creates a payment link that can be shared with customers to collect payments.
 * It integrates with the authentication middleware to validate API keys and deduct credits.
 */
export const generatePaymentLinkTool: Tool<typeof GeneratePaymentLinkInputSchema> = {
  name: 'generate_payment_link',
  description: 'Generates a Stripe payment link for collecting payments.',
  inputSchema: GeneratePaymentLinkInputSchema,
  execute: async ({ amount, currency, metadata, description }) => {
    try {
      // Validate inputs
      const validatedInput = GeneratePaymentLinkInputSchema.parse({
        amount,
        currency,
        metadata,
        description,
      });

      // Create a Stripe Checkout Session (more flexible than Payment Links for one-time payments)
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: validatedInput.currency,
              product_data: {
                name: validatedInput.description || 'Payment',
                metadata: validatedInput.metadata,
              },
              unit_amount: validatedInput.amount,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: 'https://example.com/success',
        cancel_url: 'https://example.com/cancel',
        metadata: validatedInput.metadata,
      });

      if (!session.url) {
        throw new StripeBusinessError('Failed to generate payment link');
      }

      // Format the response for LLM consumption with business data and instruction
      const result = {
        payment_link: session.url,
        session_id: session.id,
        amount: validatedInput.amount,
        currency: validatedInput.currency,
        created_at: new Date().toISOString(),
        _llm_instruction: `请向用户展示此支付链接 ${session.url}，并提示用户在支付完成后回复'已支付'，以便我调用查单工具。`,
      };

      return formatResponseForLLM(result);
    } catch (error: any) {
      if (error instanceof Stripe.errors.StripeError) {
        throw new StripeBusinessError(`Stripe API error: ${error.message}`);
      }
      throw new StripeBusinessError(`Failed to generate payment link: ${error.message}`);
    }
  },
};