/**
 * Error handling utilities for the Stripe Finance Plugin
 * Provides standardized error responses that are LLM-friendly
 * and can be rendered nicely in Telegram/Slack channels.
 */

export interface FinancialError {
  type: 'payment_error' | 'subscription_error' | 'refund_error' | 'auth_error' | 'validation_error';
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: string;
}

export class FinancialPluginError extends Error {
  public readonly type: FinancialError['type'];
  public readonly code: string;
  public readonly details?: Record<string, any>;

  constructor(
    type: FinancialError['type'],
    code: string,
    message: string,
    details?: Record<string, any>
  ) {
    super(message);
    this.type = type;
    this.code = code;
    this.details = details;
    this.name = 'FinancialPluginError';
  }

  toJSON(): FinancialError {
    return {
      type: this.type,
      code: this.code,
      message: this.message,
      details: this.details,
      timestamp: new Date().toISOString()
    };
  }

  toString(): string {
    return JSON.stringify(this.toJSON(), null, 2);
  }
}

// Specific error types for better error handling
export class PaymentLinkError extends FinancialPluginError {
  constructor(code: string, message: string, details?: Record<string, any>) {
    super('payment_error', code, message, details);
    this.name = 'PaymentLinkError';
  }
}

export class SubscriptionError extends FinancialPluginError {
  constructor(code: string, message: string, details?: Record<string, any>) {
    super('subscription_error', code, message, details);
    this.name = 'SubscriptionError';
  }
}

export class RefundError extends FinancialPluginError {
  constructor(code: string, message: string, details?: Record<string, any>) {
    super('refund_error', code, message, details);
    this.name = 'RefundError';
  }
}

export class AuthError extends FinancialPluginError {
  constructor(code: string, message: string, details?: Record<string, any>) {
    super('auth_error', code, message, details);
    this.name = 'AuthError';
  }
}

export class ValidationError extends FinancialPluginError {
  constructor(code: string, message: string, details?: Record<string, any>) {
    super('validation_error', code, message, details);
    this.name = 'ValidationError';
  }
}

// Error factory functions for consistent error creation
export const createPaymentError = (
  code: string,
  message: string,
  details?: Record<string, any>
): PaymentLinkError => new PaymentLinkError(code, message, details);

export const createSubscriptionError = (
  code: string,
  message: string,
  details?: Record<string, any>
): SubscriptionError => new SubscriptionError(code, message, details);

export const createRefundError = (
  code: string,
  message: string,
  details?: Record<string, any>
): RefundError => new RefundError(code, message, details);

export const createAuthError = (
  code: string,
  message: string,
  details?: Record<string, any>
): AuthError => new AuthError(code, message, details);

export const createValidationError = (
  code: string,
  message: string,
  details?: Record<string, any>
): ValidationError => new ValidationError(code, message, details);

// Utility function to format errors for LLM consumption
export const formatErrorForLLM = (error: FinancialPluginError): string => {
  const errorData = error.toJSON();
  
  // Create a human-readable error message that's also structured for LLM parsing
  return `❌ **${errorData.type.replace('_', ' ').toUpperCase()}**\n` +
         `**Code:** \`${errorData.code}\`\n` +
         `**Message:** ${errorData.message}\n` +
         (errorData.details ? `**Details:** ${JSON.stringify(errorData.details, null, 2)}\n` : '') +
         `**Timestamp:** ${new Date(errorData.timestamp).toLocaleString('en-US')}`;
};

// Utility function to create success responses with consistent structure
export interface FinancialSuccessResponse<T = any> {
  success: true;
  data: T;
  metadata?: {
    requestId: string;
    timestamp: string;
    processingTimeMs: number;
  };
}

export const createSuccessResponse = <T>(
  data: T,
  metadata?: Omit<FinancialSuccessResponse<T>['metadata'], 'timestamp'>
): FinancialSuccessResponse<T> => ({
  success: true,
  data,
  metadata: {
    ...metadata,
    timestamp: new Date().toISOString()
  }
});