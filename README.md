# ClawHub Stripe Financial Management Plugin

A comprehensive OpenClaw plugin for Stripe automation with built-in authentication, usage tracking, and multi-channel financial reporting.

## Features

- **Three Core Tools**: `generate_payment_link`, `check_subscription_status`, `issue_refund`
- **OAuth-like Authentication**: PostgreSQL-backed API key management with rotation support
- **Usage-based Billing**: Automatic API call tracking and quota enforcement
- **Multi-channel Ready**: Optimized response formatting for Telegram, Slack, and other platforms
- **Enterprise Security**: JWT token validation, rate limiting, and audit logging

## Installation

```bash
npm install clawhub-stripe-finance-plugin
```

## Configuration

1. Create a `.env` file based on `.env.example`
2. Set up your PostgreSQL database using the provided schema
3. Run migrations: `npm run migrate`
4. Configure your Stripe API keys

## Usage

The plugin automatically registers three tools that can be used in any OpenClaw session:

### generate_payment_link
Creates payment links for products or subscriptions with customizable parameters.

### check_subscription_status  
Retrieves detailed subscription information including billing cycle, status, and upcoming charges.

### issue_refund
Processes refunds for charges with proper validation and audit trails.

## Authentication

All API calls require a valid API key passed via the `X-API-Key` header. Keys are validated against your PostgreSQL database and usage is tracked automatically.

## Multi-channel Support

Response data is structured to be easily parsed by LLMs and rendered as beautiful financial reports in:
- Telegram (with inline keyboards and formatted messages)
- Slack (with blocks and interactive components)  
- Discord (with embeds and buttons)
- Web interfaces (with JSON responses)

## Database Schema

The plugin uses two main tables:
- `users`: Stores API keys, quotas, and user metadata
- `api_usage`: Tracks all API calls with timestamps, endpoints, and success/failure status

## Commercial Licensing

This plugin includes built-in support for commercial deployment with usage-based billing. Contact the author for enterprise licensing options.

## Development

```bash
npm run build    # Build TypeScript
npm run migrate  # Apply database migrations  
npm run test     # Run tests
```

## Dependencies

- OpenClaw SDK
- Stripe Node.js Library
- PostgreSQL
- JWT for authentication
- Zod for validation