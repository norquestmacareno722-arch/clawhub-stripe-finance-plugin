-- ClawHub Stripe Finance Plugin - Database Schema
-- PostgreSQL tables for API key authentication and usage-based billing

-- Users table: Stores API keys, customer info, and billing plans
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    api_key VARCHAR(255) NOT NULL UNIQUE,
    -- NOTE: API keys should be stored as bcrypt hashes in production
    -- For development, plain text is acceptable but NEVER in production
    stripe_customer_id VARCHAR(255),
    plan_type VARCHAR(50) NOT NULL DEFAULT 'free',
    -- Plan types: free, basic, pro, enterprise
    max_daily_credits INTEGER NOT NULL DEFAULT 100,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true
);

-- Create index on api_key for fast lookups
CREATE INDEX IF NOT EXISTS idx_users_api_key ON users(api_key);
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);

-- API Usage table: Tracks all API calls for billing purposes
CREATE TABLE IF NOT EXISTS api_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint_called VARCHAR(100) NOT NULL,
    -- Examples: 'generate_payment_link', 'check_subscription_status', 'issue_refund'
    credits_used INTEGER NOT NULL DEFAULT 1,
    -- Credit costs: generate_payment_link=1, check_subscription_status=1, issue_refund=5
    request_payload JSONB,
    response_status VARCHAR(20),
    -- 'success', 'error', 'blocked', 'human_confirmation_required'
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create composite index for efficient usage queries
CREATE INDEX IF NOT EXISTS idx_api_usage_user_endpoint ON api_usage(user_id, endpoint_called);
CREATE INDEX IF NOT EXISTS idx_api_usage_timestamp ON api_usage(timestamp);
CREATE INDEX IF NOT EXISTS idx_api_usage_daily_stats ON api_usage(user_id, timestamp);

-- Function to update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at column
DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Add comments for documentation
COMMENT ON TABLE users IS 'Stores user accounts with API keys and billing information';
COMMENT ON COLUMN users.api_key IS 'Unique API key (stored as hash in production)';
COMMENT ON COLUMN users.plan_type IS 'Billing plan: free, basic, pro, enterprise';
COMMENT ON COLUMN users.max_daily_credits IS 'Maximum API credits allowed per day';

COMMENT ON TABLE api_usage IS 'Tracks all API usage for billing and analytics';
COMMENT ON COLUMN api_usage.credits_used IS 'Credits consumed by this API call';
COMMENT ON COLUMN api_usage.response_status IS 'Final status of the API call';

-- Insert default admin user for testing (remove in production)
INSERT INTO users (api_key, plan_type, max_daily_credits, is_active)
VALUES ('clawhub_stripe_test_key_12345', 'enterprise', 10000, true)
ON CONFLICT (api_key) DO NOTHING;