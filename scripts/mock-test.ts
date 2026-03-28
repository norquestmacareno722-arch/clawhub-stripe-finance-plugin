import 'dotenv/config';
import { generatePaymentLinkTool } from '../src/tools/generatePaymentLink';

// Mock context object that simulates OpenClaw's request context
const mockContext = {
  auth: {
    apiKey: 'test_key_123'
  },
  headers: {
    'x-api-key': 'test_key_123'
  }
};

async function runTest() {
  console.log('🚀 Starting Stripe Plugin Full Integration Test...');
  console.log('Using API Key: test_key_123');
  console.log('Generating $50.00 USD payment link...\n');

  try {
    // Call the tool with test parameters
    const result = await generatePaymentLinkTool.execute({
      amount: 5000, // $50.00 in cents
      currency: 'usd',
      customer_email: 'test@example.com',
      metadata: {
        test_run: 'true',
        plugin_version: '1.0.0'
      }
    }, mockContext);

    console.log('✅ SUCCESS! Payment link generated:');
    console.log('----------------------------------------');
    console.log(`🔗 Payment Link: ${result.payment_link}`);
    console.log(`💰 Amount: $${result.amount / 100} ${result.currency}`);
    console.log('----------------------------------------');
    console.log('🤖 LLM Instruction:');
    console.log(`   ${result._llm_instruction}`);
    console.log('----------------------------------------');
    console.log('🎉 Full integration test completed successfully!');
  } catch (error: any) {
    console.error('❌ FAILED! Error:', error.message);
    console.error('Error details:', error);
    process.exit(1);
  }
}

// Run the test
runTest().catch(console.error);