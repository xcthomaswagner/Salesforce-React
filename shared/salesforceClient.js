/**
 * Shared Salesforce REST API client
 * Used by both auth-framework and ecommerce-app
 */

import { createLogger } from './logger.js';

const defaultLogger = createLogger('SalesforceClient');

/**
 * Create a Salesforce API client
 * @param {string} accessToken - OAuth access token
 * @param {string} instanceUrl - Salesforce instance URL
 * @param {object} options - Configuration options
 * @returns {object} API client with CRUD methods
 */
export function createSalesforceClient(accessToken, instanceUrl, options = {}) {
  const apiVersion = options.apiVersion || 'v59.0';
  const apiBaseUrl = options.apiBaseUrl || 'http://localhost:3002';
  const appLogger = options.logger || defaultLogger;

  async function request(endpoint, requestOptions = {}) {
    const method = requestOptions.method || 'GET';
    const startTime = performance.now();

    try {
      appLogger.info(`${method} ${endpoint}`);

      // Route through backend proxy instead of direct to Salesforce
      const fullUrl = `${apiBaseUrl}/api/salesforce${endpoint}`;
      const response = await fetch(fullUrl, {
        ...requestOptions,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Instance-Url': instanceUrl,
          ...requestOptions.headers,
        },
      });

      const duration = performance.now() - startTime;
      appLogger.network(method, endpoint, response.status, duration);

      if (!response.ok) {
        const contentType = response.headers.get('content-type');
        let errorMessage = 'API request failed';
        let responseText = '';

        try {
          if (contentType?.includes('application/json')) {
            const errorData = await response.json();
            errorMessage = errorData[0]?.message || errorData.message || errorMessage;
          } else {
            responseText = await response.text();
            console.log('DEBUG: Non-JSON response:', responseText.substring(0, 500));
          }
        } catch (e) {
          console.log('DEBUG: Error parsing response:', e.message);
        }

        appLogger.error(`API Error (${response.status})`, {
          endpoint,
          message: errorMessage,
          status: response.status,
        });

        throw new Error(`${errorMessage} (${response.status})`);
      }

      const data = response.status === 204 ? null : await response.json();
      appLogger.success(`${method} ${endpoint} completed`);
      return data;
    } catch (err) {
      appLogger.error(`Request failed: ${method} ${endpoint}`, err);
      throw err;
    }
  }

  return {
    // SOQL Query
    query: (soql) => {
      appLogger.info(`Executing SOQL: ${soql}`);
      return request(`/query?q=${encodeURIComponent(soql)}`);
    },

    // Get record by ID
    getRecord: (sobject, id) => request(`/sobjects/${sobject}/${id}`),

    // Create record
    createRecord: (sobject, data) =>
      request(`/sobjects/${sobject}`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    // Update record
    updateRecord: (sobject, id, data) =>
      request(`/sobjects/${sobject}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),

    // Delete record
    deleteRecord: (sobject, id) =>
      request(`/sobjects/${sobject}/${id}`, {
        method: 'DELETE',
      }),

    // Describe SObject
    describe: (sobject) => request(`/sobjects/${sobject}/describe`),

    // Get user info
    getUserInfo: async () => {
      const startTime = performance.now();
      try {
        appLogger.info('Fetching user info');
        const response = await fetch(`${apiBaseUrl}/api/salesforce/userinfo`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'X-Instance-Url': instanceUrl,
          },
        });

        const duration = performance.now() - startTime;
        appLogger.network('GET', '/userinfo', response.status, duration);

        if (!response.ok) {
          throw new Error('Failed to fetch user info');
        }

        const data = await response.json();
        appLogger.success('User info fetched successfully');
        return data;
      } catch (err) {
        appLogger.error('Failed to fetch user info', err);
        throw err;
      }
    },

    // Generic request method for custom endpoints
    request,
  };
}
