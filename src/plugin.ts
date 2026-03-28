import { Plugin, Tool } from '@openclaw/core';
import { generatePaymentLinkTool } from './tools/generatePaymentLink';
import { checkSubscriptionStatusTool } from './tools/checkSubscriptionStatus';
import { issueRefundTool } from './tools/issueRefund';
import { authMiddleware } from './middleware/auth';
import { initDatabase } from './database/db';
import { loadEnv } from './config/env';

/**
 * Stripe Financial Management Plugin for ClawHub
 * Provides automated financial operations with Stripe integration
 * Features authentication, usage tracking, and multi-channel response formatting
 */
export class StripeFinancePlugin implements Plugin {
  private tools: Tool[] = [];
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    // Load environment configuration
    loadEnv();
    
    // Initialize database connection
    await initDatabase();
    
    // Register core tools with authentication middleware
    this.tools = [
      {
        ...generatePaymentLinkTool,
        middleware: [authMiddleware]
      },
      {
        ...checkSubscriptionStatusTool,
        middleware: [authMiddleware]
      },
      {
        ...issueRefundTool,
        middleware: [authMiddleware]
      }
    ];
    
    this.initialized = true;
    console.log('Stripe Finance Plugin initialized successfully');
  }

  getTools(): Tool[] {
    if (!this.initialized) {
      throw new Error('Plugin not initialized. Call initialize() first.');
    }
    return this.tools;
  }

  getName(): string {
    return 'stripe-finance';
  }

  getDescription(): string {
    return 'Automated Stripe financial management with payment links, subscription status, and refund capabilities';
  }
}

// Export plugin instance for OpenClaw registration
export const stripeFinancePlugin = new StripeFinancePlugin();