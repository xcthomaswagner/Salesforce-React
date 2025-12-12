// =============================================================================
// TEST UTILITIES FOR SALESFORCE CONNECTIVITY
// =============================================================================
// This module provides utilities to test various Salesforce API operations

/**
 * Logger for test execution - provides structured logging with timestamps
 */
export const logger = {
  info: (message, data) => {
    console.log(`[INFO] ${new Date().toISOString()} - ${message}`, data || '');
  },
  success: (message, data) => {
    console.log(`%c[SUCCESS] ${new Date().toISOString()} - ${message}`, 'color: green; font-weight: bold;', data || '');
  },
  error: (message, error) => {
    console.error(`%c[ERROR] ${new Date().toISOString()} - ${message}`, 'color: red; font-weight: bold;', error || '');
  },
  warn: (message, data) => {
    console.warn(`%c[WARN] ${new Date().toISOString()} - ${message}`, 'color: orange; font-weight: bold;', data || '');
  },
};

/**
 * Test suite runner for executing test cases
 */
export class TestRunner {
  constructor(name) {
    this.name = name;
    this.tests = [];
    this.results = [];
  }

  addTest(testName, testFn) {
    this.tests.push({ name: testName, fn: testFn });
    return this;
  }

  async run() {
    logger.info(`\n========== Running Test Suite: ${this.name} ==========`);

    for (const test of this.tests) {
      try {
        logger.info(`Running: ${test.name}`);
        const startTime = performance.now();

        await test.fn();

        const duration = (performance.now() - startTime).toFixed(2);
        logger.success(`✓ ${test.name} (${duration}ms)`);
        this.results.push({ name: test.name, status: 'passed', duration });
      } catch (error) {
        logger.error(`✗ ${test.name}`, error);
        this.results.push({ name: test.name, status: 'failed', error: error.message });
      }
    }

    this.printSummary();
    return this.results;
  }

  printSummary() {
    const passed = this.results.filter(r => r.status === 'passed').length;
    const failed = this.results.filter(r => r.status === 'failed').length;
    const total = this.results.length;

    console.log(`\n========== Test Summary ==========`);
    console.log(`Total: ${total} | Passed: ${passed} | Failed: ${failed}`);
    console.log(`==================================\n`);
  }
}

/**
 * Assertion helpers for tests
 */
export const assert = {
  ok: (value, message) => {
    if (!value) throw new Error(`Assertion failed: ${message}`);
  },

  equal: (actual, expected, message) => {
    if (actual !== expected) {
      throw new Error(`Assertion failed: ${message} - Expected ${expected} but got ${actual}`);
    }
  },

  deepEqual: (actual, expected, message) => {
    const actualStr = JSON.stringify(actual);
    const expectedStr = JSON.stringify(expected);
    if (actualStr !== expectedStr) {
      throw new Error(`Assertion failed: ${message} - Expected ${expectedStr} but got ${actualStr}`);
    }
  },

  throws: async (fn, message) => {
    try {
      await fn();
      throw new Error(`Assertion failed: ${message} - Expected function to throw`);
    } catch (error) {
      if (error.message.includes('Assertion failed')) throw error;
      // Expected to throw
    }
  },

  includes: (array, value, message) => {
    if (!array.includes(value)) {
      throw new Error(`Assertion failed: ${message} - Array does not include ${value}`);
    }
  },

  hasProperty: (obj, prop, message) => {
    if (!(prop in obj)) {
      throw new Error(`Assertion failed: ${message} - Object does not have property ${prop}`);
    }
  },
};

/**
 * API test helpers for validating Salesforce API responses
 */
export const apiTestHelpers = {
  /**
   * Validate SOQL query response structure
   */
  validateQueryResponse: (response) => {
    assert.hasProperty(response, 'records', 'Response should have records');
    assert.hasProperty(response, 'totalSize', 'Response should have totalSize');
    assert.ok(Array.isArray(response.records), 'Records should be an array');
    logger.info(`Query returned ${response.totalSize} records`);
  },

  /**
   * Validate record creation response
   */
  validateCreateResponse: (response) => {
    assert.hasProperty(response, 'id', 'Created record should have id');
    assert.hasProperty(response, 'success', 'Response should have success flag');
    assert.ok(response.success, 'Create should succeed');
    logger.info(`Created record with id: ${response.id}`);
  },

  /**
   * Validate get record response
   */
  validateGetResponse: (response, sobjectType) => {
    assert.hasProperty(response, 'Id', 'Record should have Id');
    assert.hasProperty(response, 'attributes', 'Record should have attributes');
    assert.ok(response.attributes.type === sobjectType, `Record should be type ${sobjectType}`);
    logger.info(`Retrieved ${sobjectType} record: ${response.Id}`);
  },

  /**
   * Validate describe response
   */
  validateDescribeResponse: (response) => {
    assert.hasProperty(response, 'fields', 'Describe response should have fields');
    assert.ok(Array.isArray(response.fields), 'Fields should be an array');
    logger.info(`Object has ${response.fields.length} fields`);
  },

  /**
   * Validate user info response
   */
  validateUserInfo: (userInfo) => {
    assert.hasProperty(userInfo, 'user_id', 'User info should have user_id');
    assert.hasProperty(userInfo, 'email', 'User info should have email');
    assert.hasProperty(userInfo, 'name', 'User info should have name');
    logger.info(`User: ${userInfo.name} (${userInfo.email})`);
  },
};

/**
 * Create a mock Salesforce client for testing without real auth
 */
export function createMockSalesforceClient() {
  return {
    query: async (soql) => {
      logger.info(`[MOCK] Executing SOQL: ${soql}`);
      return {
        records: [
          { Id: '001xx000003DHP1', Name: 'Test Account 1', Industry: 'Technology' },
          { Id: '001xx000003DHQ1', Name: 'Test Account 2', Industry: 'Finance' },
        ],
        totalSize: 2,
        done: true,
      };
    },

    getRecord: async (sobject, id) => {
      logger.info(`[MOCK] Getting ${sobject} record: ${id}`);
      return {
        Id: id,
        Name: 'Test Record',
        attributes: { type: sobject },
      };
    },

    createRecord: async (sobject, data) => {
      logger.info(`[MOCK] Creating ${sobject} record:`, data);
      return {
        id: '001xx000003DHP2',
        success: true,
      };
    },

    updateRecord: async (sobject, id, data) => {
      logger.info(`[MOCK] Updating ${sobject} record: ${id}`, data);
      return { success: true };
    },

    deleteRecord: async (sobject, id) => {
      logger.info(`[MOCK] Deleting ${sobject} record: ${id}`);
      return { success: true };
    },

    describe: async (sobject) => {
      logger.info(`[MOCK] Describing ${sobject}`);
      return {
        fields: [
          { name: 'Id', label: 'Record ID', type: 'id' },
          { name: 'Name', label: 'Name', type: 'string' },
          { name: 'Industry', label: 'Industry', type: 'picklist' },
        ],
      };
    },

    getUserInfo: async () => {
      logger.info(`[MOCK] Getting user info`);
      return {
        user_id: '00500000000IZ3AAAW',
        email: 'test@salesforce.com',
        name: 'Test User',
        organization_id: '00D50000000IZ3AAAW',
      };
    },
  };
}

/**
 * Create test data generators
 */
export const testDataGenerators = {
  /**
   * Generate a random account object
   */
  account: () => ({
    Name: `Test Account ${Math.random().toString(36).substring(7)}`,
    Industry: ['Technology', 'Finance', 'Healthcare', 'Retail'][Math.floor(Math.random() * 4)],
    BillingCity: 'San Francisco',
    BillingCountry: 'USA',
  }),

  /**
   * Generate a random contact object
   */
  contact: (accountId) => ({
    FirstName: 'Test',
    LastName: `Contact${Date.now()}`,
    Email: `test${Date.now()}@example.com`,
    Phone: '555-0100',
    AccountId: accountId,
  }),

  /**
   * Generate a random opportunity object
   */
  opportunity: (accountId) => ({
    Name: `Test Opportunity ${Date.now()}`,
    StageName: 'Prospecting',
    CloseDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    Amount: Math.floor(Math.random() * 100000) + 10000,
    AccountId: accountId,
  }),
};
