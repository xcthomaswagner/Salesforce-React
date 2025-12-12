/**
 * Shared Salesforce OAuth 2.0 PKCE authentication utilities
 * Used by both auth-framework and ecommerce-app
 */

import { createLogger } from './logger.js';

const logger = createLogger('Auth');

/**
 * Generate PKCE code verifier (random 32 bytes)
 */
export function generateCodeVerifier() {
  try {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    const verifier = base64UrlEncode(array);
    logger.info('Generated PKCE code verifier');
    return verifier;
  } catch (err) {
    logger.error('Failed to generate code verifier', err);
    throw err;
  }
}

/**
 * Generate PKCE code challenge from verifier
 */
export async function generateCodeChallenge(verifier) {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await crypto.subtle.digest('SHA-256', data);
    logger.info('Generated PKCE code challenge');
    return base64UrlEncode(new Uint8Array(digest));
  } catch (err) {
    logger.error('Failed to generate code challenge', err);
    throw err;
  }
}

/**
 * Base64 URL encode for PKCE
 */
export function base64UrlEncode(buffer) {
  const base64 = btoa(String.fromCharCode(...buffer));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Create Salesforce Auth service
 */
export function createSalesforceAuth(config) {
  const {
    clientId,
    redirectUri,
    loginUrl = 'https://test.salesforce.com',
    apiBaseUrl = 'http://localhost:3002',
    appLogger = logger,
  } = config;

  return {
    async initiateLogin() {
      try {
        appLogger.info('Initiating login flow');
        const codeVerifier = generateCodeVerifier();
        const codeChallenge = await generateCodeChallenge(codeVerifier);

        localStorage.setItem('sf_code_verifier', codeVerifier);
        appLogger.info('PKCE parameters stored in localStorage');

        // Get authorization URL from backend
        const startTime = performance.now();
        const configResponse = await fetch(
          `${apiBaseUrl}/api/oauth/authorize?codeChallenge=${encodeURIComponent(codeChallenge)}`
        );
        const duration = performance.now() - startTime;
        appLogger.network('GET', '/api/oauth/authorize', configResponse.status, duration);

        if (!configResponse.ok) {
          throw new Error('Failed to get authorization URL from backend');
        }

        const { authUrl } = await configResponse.json();
        appLogger.info('Redirecting to Salesforce authorization');
        window.location.href = authUrl;
      } catch (err) {
        appLogger.error('Login initiation failed', err);
        throw err;
      }
    },

    async handleCallback(authCode) {
      try {
        appLogger.info('Handling OAuth callback');
        const codeVerifier = localStorage.getItem('sf_code_verifier');

        if (!codeVerifier) {
          throw new Error('Code verifier not found. Please restart login.');
        }

        // Exchange auth code for tokens
        const startTime = performance.now();
        const response = await fetch(`${apiBaseUrl}/api/oauth/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            authCode,
            codeVerifier,
          }),
        });

        const duration = performance.now() - startTime;
        appLogger.network('POST', '/api/oauth/token', response.status, duration);

        if (!response.ok) {
          const error = await response.json();
          appLogger.error('Token exchange failed', error);
          throw new Error(error.error_description || 'Token exchange failed');
        }

        const tokens = await response.json();
        localStorage.removeItem('sf_code_verifier');

        appLogger.success('Successfully obtained tokens', {
          instanceUrl: tokens.instanceUrl,
          userId: tokens.userId,
        });

        return {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          instanceUrl: tokens.instanceUrl,
          issuedAt: tokens.issuedAt,
          userId: tokens.userId,
        };
      } catch (err) {
        appLogger.error('Callback handling failed', err);
        throw err;
      }
    },

    async refreshAccessToken(refreshToken) {
      try {
        appLogger.info('Refreshing access token');
        const startTime = performance.now();
        const response = await fetch(`${apiBaseUrl}/api/oauth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        const duration = performance.now() - startTime;
        appLogger.network('POST', '/api/oauth/refresh', response.status, duration);

        if (!response.ok) {
          const error = await response.json();
          appLogger.error('Token refresh failed', error);
          throw new Error(error.error_description || 'Token refresh failed');
        }

        const tokens = await response.json();
        appLogger.success('Token refreshed successfully');

        return {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          instanceUrl: tokens.instanceUrl,
        };
      } catch (err) {
        appLogger.error('Token refresh failed', err);
        throw err;
      }
    },

    async logout(instanceUrl, accessToken) {
      try {
        appLogger.info('Initiating logout');
        await fetch(`${apiBaseUrl}/api/oauth/revoke`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken,
            instanceUrl,
          }),
        });
        appLogger.success('Logged out successfully');
      } catch (err) {
        appLogger.warn('Logout error (non-blocking)', err);
      }
    },
  };
}
