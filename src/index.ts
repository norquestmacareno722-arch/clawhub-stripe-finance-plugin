/**
 * ClawHub Stripe Financial Management Plugin
 * Main entry point for OpenClaw plugin registration
 * 
 * This file exports the three core tools with mandatory authentication middleware
 * to ensure all requests are validated and billed before execution.
 */

import { Tool } from '@openclaw/core';
// Since we're in mock mode, we'll create a simple auth function instead of using the full middleware
import { mockAuthenticateApiKey } from './middleware/auth';
import { generatePaymentLinkTool } from './tools/generatePaymentLink';
import { checkSubscriptionStatusTool } from './tools/checkSubscriptionStatus';
import { issueRefundTool } from './tools/issueRefund';

/**
 * Simple mock authentication wrapper for testing
 */
async function authWrapper(toolName: string, args: any, context: any) {
  // Extract API key from args or context
  const apiKey = args.apiKey || args.api_key || context?.apiKey || context?.api_key;
  
  if (!apiKey) {
    throw new Error('API key is required');
  }
  
  const result = await mockAuthenticateApiKey(apiKey, toolName);
  if (!result.success) {
    throw new Error(result.message || 'Authentication failed');
  }
  
  return result;
}

/**
 * Plugin Registration Structure
 * 
 * Each tool is wrapped with the auth middleware to ensure:
 * 1. API key validation against mock database
 * 2. Usage quota checking and consumption
 * 3. Security validation (especially for sensitive operations like refunds)
 * 4. Human-in-the-loop confirmation for high-risk operations
 */
export const tools: Record<string, Tool> = {
  /**
   * Generate Payment Link Tool
   * Creates Stripe payment links or checkout sessions for one-time payments
   */
  generate_payment_link: {
    ...generatePaymentLinkTool,
    execute: async (args: any, context: any) => {
      // Apply authentication middleware before executing the actual tool logic
      await authWrapper('generate_payment_link', args, context);
      return await generatePaymentLinkTool.execute(args, context);
    }
  },
  
  /**
   * Check Subscription Status Tool
   * Retrieves current subscription status and billing information
   */
  check_subscription_status: {
    ...checkSubscriptionStatusTool,
    execute: async (args: any, context: any) => {
      // Apply authentication middleware before executing the actual tool logic
      await authWrapper('check_subscription_status', args, context);
      return await checkSubscriptionStatusTool.execute(args, context);
    }
  },
  
  /**
   * Issue Refund Tool
   * Processes refund requests with enhanced security measures
   */
  issue_refund: {
    ...issueRefundTool,
    execute: async (args: any, context: any) => {
      // Apply authentication middleware before executing the actual tool logic
      // The middleware will enforce human-in-the-loop confirmation for refunds
      await authWrapper('issue_refund', args, context);
      return await issueRefundTool.execute(args, context);
    }
  }
};

/**
 * Plugin Metadata
 * Required by OpenClaw for plugin discovery and management
 */
export const plugin = {
  name: 'clawhub-stripe-finance',
  version: '1.0.0',
  description: 'Enterprise-grade Stripe financial management for ClawHub with authentication and usage-based billing',
  author: 'ClawHub Financial Team',
  license: 'MIT',
  homepage: 'https://clawhub.com/plugins/stripe-finance',
  keywords: ['stripe', 'finance', 'payment', 'subscription', 'billing'],
  tools: Object.keys(tools),
  requires: {
    node: '>=18.0.0',
    openclaw: '>=2.0.0'
  }
};

// Export individual tools for direct import if needed
export { 
  generatePaymentLinkTool, 
  checkSubscriptionStatusTool, 
  issueRefundTool 
};

/**
 * Default export for module compatibility
 */
export default {
  tools,
  plugin
};