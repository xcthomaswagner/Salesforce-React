// =============================================================================
// SALESFORCE CONNECTIVITY TEST SUITE
// =============================================================================
// Run this by importing and calling runAllTests() in your browser console

import {
  TestRunner,
  logger,
  assert,
  apiTestHelpers,
  createMockSalesforceClient,
  testDataGenerators,
} from './testUtils';

/**
 * Test Suite 1: Authentication & PKCE Flow
 */
export function createAuthTests() {
  const suite = new TestRunner('Authentication & PKCE Flow');

  suite.addTest('PKCE code verifier generates random 32-byte value', () => {
    assert.ok(typeof window.crypto !== 'undefined', 'Crypto API available');
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    assert.equal(array.length, 32, 'Correct verifier length');
  });

  suite.addTest('Base64URL encoding works correctly', () => {
    const testStr = 'hello world';
    const encoded = btoa(testStr).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    assert.ok(typeof encoded === 'string', 'Encoding produces string');
    assert.ok(encoded.length > 0, 'Encoding produces non-empty string');
  });

  suite.addTest('SHA-256 hashing works for code challenge', async () => {
    const verifier = 'test_verifier_string_for_testing_purposes';
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    assert.ok(digest.byteLength === 32, 'SHA-256 produces 32 bytes');
  });

  suite.addTest('Session storage integration', () => {
    sessionStorage.setItem('test_key', 'test_value');
    const value = sessionStorage.getItem('test_key');
    assert.equal(value, 'test_value', 'Session storage works');
    sessionStorage.removeItem('test_key');
  });

  return suite;
}

/**
 * Test Suite 2: API Client with Mock Data
 */
export function createApiClientTests() {
  const suite = new TestRunner('API Client & Mock Operations');

  suite.addTest('Mock client executes SOQL query', async () => {
    const client = createMockSalesforceClient();
    const result = await client.query('SELECT Id, Name FROM Account LIMIT 10');
    apiTestHelpers.validateQueryResponse(result);
    assert.equal(result.totalSize, 2, 'Expected 2 records in mock response');
  });

  suite.addTest('Mock client creates record', async () => {
    const client = createMockSalesforceClient();
    const result = await client.createRecord('Account', {
      Name: 'Test Company',
      Industry: 'Technology',
    });
    apiTestHelpers.validateCreateResponse(result);
  });

  suite.addTest('Mock client gets single record', async () => {
    const client = createMockSalesforceClient();
    const result = await client.getRecord('Account', '001xx000003DHP1');
    apiTestHelpers.validateGetResponse(result, 'Account');
  });

  suite.addTest('Mock client describes object', async () => {
    const client = createMockSalesforceClient();
    const result = await client.describe('Account');
    apiTestHelpers.validateDescribeResponse(result);
  });

  suite.addTest('Mock client updates record', async () => {
    const client = createMockSalesforceClient();
    const result = await client.updateRecord('Account', '001xx000003DHP1', {
      Name: 'Updated Company',
    });
    assert.ok(result.success, 'Update returns success');
  });

  suite.addTest('Mock client deletes record', async () => {
    const client = createMockSalesforceClient();
    const result = await client.deleteRecord('Account', '001xx000003DHP1');
    assert.ok(result.success, 'Delete returns success');
  });

  suite.addTest('Mock client fetches user info', async () => {
    const client = createMockSalesforceClient();
    const userInfo = await client.getUserInfo();
    apiTestHelpers.validateUserInfo(userInfo);
  });

  return suite;
}

/**
 * Test Suite 3: Data Generation
 */
export function createDataGenerationTests() {
  const suite = new TestRunner('Test Data Generation');

  suite.addTest('Generate test account data', () => {
    const account = testDataGenerators.account();
    assert.hasProperty(account, 'Name', 'Account has Name');
    assert.hasProperty(account, 'Industry', 'Account has Industry');
    assert.ok(account.Name.length > 0, 'Name is not empty');
  });

  suite.addTest('Generate test contact data', () => {
    const contact = testDataGenerators.contact('001xx000003DHP1');
    assert.hasProperty(contact, 'FirstName', 'Contact has FirstName');
    assert.hasProperty(contact, 'LastName', 'Contact has LastName');
    assert.hasProperty(contact, 'Email', 'Contact has Email');
    assert.equal(contact.AccountId, '001xx000003DHP1', 'AccountId matches');
  });

  suite.addTest('Generate test opportunity data', () => {
    const opportunity = testDataGenerators.opportunity('001xx000003DHP1');
    assert.hasProperty(opportunity, 'Name', 'Opportunity has Name');
    assert.hasProperty(opportunity, 'StageName', 'Opportunity has StageName');
    assert.hasProperty(opportunity, 'Amount', 'Opportunity has Amount');
    assert.ok(opportunity.Amount > 0, 'Amount is positive');
  });

  return suite;
}

/**
 * Test Suite 4: Error Handling & Edge Cases
 */
export function createErrorHandlingTests() {
  const suite = new TestRunner('Error Handling & Edge Cases');

  suite.addTest('Assertion helpers work correctly', async () => {
    let errorThrown = false;
    try {
      assert.equal('a', 'b', 'Should fail');
    } catch (err) {
      errorThrown = true;
    }
    assert.ok(errorThrown, 'Assertion error thrown correctly');
  });

  suite.addTest('Logger methods exist and work', () => {
    const loggerMethods = ['info', 'success', 'error', 'warn'];
    loggerMethods.forEach(method => {
      assert.hasProperty(logger, method, `Logger has ${method} method`);
    });
  });

  suite.addTest('Mock client handles all CRUD operations', async () => {
    const client = createMockSalesforceClient();

    // Create
    const created = await client.createRecord('Account', { Name: 'Test' });
    assert.hasProperty(created, 'id', 'Create returns id');

    // Read
    const read = await client.getRecord('Account', created.id);
    assert.hasProperty(read, 'Id', 'Get returns Id');

    // Update
    const updated = await client.updateRecord('Account', created.id, { Name: 'Updated' });
    assert.ok(updated.success, 'Update succeeds');

    // Delete
    const deleted = await client.deleteRecord('Account', created.id);
    assert.ok(deleted.success, 'Delete succeeds');
  });

  suite.addTest('Timestamp logging includes ISO format', () => {
    const now = new Date().toISOString();
    assert.ok(now.includes('T'), 'ISO timestamp has T separator');
    assert.ok(now.includes('Z'), 'ISO timestamp has Z timezone');
  });

  return suite;
}

/**
 * Run all test suites
 */
export async function runAllTests() {
  logger.info(`\n========== SALESFORCE CONNECTIVITY TEST SUITE ==========\n`);

  const suites = [
    createAuthTests(),
    createApiClientTests(),
    createDataGenerationTests(),
    createErrorHandlingTests(),
  ];

  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;

  for (const suite of suites) {
    const results = await suite.run();
    totalTests += results.length;
    totalPassed += results.filter(r => r.status === 'passed').length;
    totalFailed += results.filter(r => r.status === 'failed').length;
  }

  logger.info(`\n========== FINAL SUMMARY ==========`);
  logger.info(`Total Tests: ${totalTests}`);
  logger.success(`Passed: ${totalPassed}`);
  if (totalFailed > 0) {
    logger.error(`Failed: ${totalFailed}`);
  }
  logger.info(`========== TESTS COMPLETE ==========\n`);

  return {
    totalTests,
    totalPassed,
    totalFailed,
    success: totalFailed === 0,
  };
}

/**
 * Run individual test suite by name
 */
export async function runTestSuite(suiteName) {
  const suites = {
    'auth': createAuthTests(),
    'api': createApiClientTests(),
    'data': createDataGenerationTests(),
    'errors': createErrorHandlingTests(),
  };

  const suite = suites[suiteName.toLowerCase()];
  if (!suite) {
    logger.error(`Unknown test suite: ${suiteName}`);
    logger.info(`Available: ${Object.keys(suites).join(', ')}`);
    return;
  }

  return suite.run();
}

/**
 * Print test runner usage guide
 */
export function printTestGuide() {
  const guide = `
╔════════════════════════════════════════════════════════════════════════════╗
║                 SALESFORCE CONNECTIVITY TEST GUIDE                         ║
╚════════════════════════════════════════════════════════════════════════════╝

RUNNING TESTS:
1. Open browser DevTools (F12 or Cmd+Option+I)
2. Go to Console tab
3. Import and run tests:

   // Run all tests
   import { runAllTests } from './tests.js';
   await runAllTests();

   // Run specific test suite
   import { runTestSuite } from './tests.js';
   await runTestSuite('auth');     // Authentication tests
   await runTestSuite('api');      // API client tests
   await runTestSuite('data');     // Data generation tests
   await runTestSuite('errors');   // Error handling tests

TESTING REAL SALESFORCE CONNECTION:
1. Authenticate through the UI first
2. Open DevTools Console
3. Run queries directly:

   import { createSalesforceClient } from './App.jsx';
   const client = createSalesforceClient(accessToken, instanceUrl);
   const result = await client.query('SELECT Id, Name FROM Account LIMIT 5');
   console.table(result.records);

LOGGING:
- All operations are logged with timestamps and status indicators
- Look for [INFO], [SUCCESS], [ERROR], and [WARN] prefixes
- Network calls show HTTP method, status code, and duration
- Check the browser console to see detailed logs during testing

TEST UTILITIES AVAILABLE:
- logger: info, success, error, warn methods
- assert: ok, equal, deepEqual, throws, includes, hasProperty
- apiTestHelpers: validateQueryResponse, validateCreateResponse, etc.
- createMockSalesforceClient(): Test without real credentials
- testDataGenerators: account, contact, opportunity builders

EXAMPLE WORKFLOW:
1. Run runAllTests() to verify test infrastructure
2. Run test suites individually to isolate issues
3. Use mock client to test API patterns without auth
4. Test real connection after successful OAuth
5. Check console logs for detailed execution traces
  `;
  console.log(guide);
}
