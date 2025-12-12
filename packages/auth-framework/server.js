// =============================================================================
// SALESFORCE OAUTH PROXY SERVER
// =============================================================================
// This Node.js server handles OAuth token exchanges with Salesforce
// Solves CORS issues and keeps client credentials secure

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Salesforce Configuration
const SF_CONFIG = {
  clientId: process.env.SALESFORCE_CLIENT_ID,
  clientSecret: process.env.SALESFORCE_CLIENT_SECRET,
  redirectUri: process.env.REDIRECT_URI || 'http://localhost:3001/callback',
  loginUrl: process.env.LOGIN_URL || 'https://test.salesforce.com', // Sandbox
  apiVersion: 'v59.0',
};

// Logging utility
const logger = {
  info: (message, data) => {
    console.log(`[INFO] ${new Date().toISOString()} - ${message}`, data || '');
  },
  success: (message, data) => {
    console.log(`\x1b[32m[SUCCESS]\x1b[0m ${new Date().toISOString()} - ${message}`, data || '');
  },
  error: (message, error) => {
    console.error(`\x1b[31m[ERROR]\x1b[0m ${new Date().toISOString()} - ${message}`, error || '');
  },
  warn: (message, data) => {
    console.warn(`\x1b[33m[WARN]\x1b[0m ${new Date().toISOString()} - ${message}`, data || '');
  },
};

// =============================================================================
// OAUTH TOKEN EXCHANGE ENDPOINT
// =============================================================================
app.post('/api/oauth/token', async (req, res) => {
  const { authCode, codeVerifier } = req.body;

  if (!authCode || !codeVerifier) {
    logger.error('Token exchange missing required parameters');
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing authCode or codeVerifier',
    });
  }

  try {
    logger.info('Starting token exchange', { authCode: authCode.substring(0, 20) + '...' });

    const startTime = performance.now();
    const tokenResponse = await fetch(`${SF_CONFIG.loginUrl}/services/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: SF_CONFIG.clientId,
        client_secret: SF_CONFIG.clientSecret,
        redirect_uri: SF_CONFIG.redirectUri,
        code: authCode,
        code_verifier: codeVerifier,
      }),
    });

    const duration = (performance.now() - startTime).toFixed(2);

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.json();
      logger.error(`Token exchange failed (${tokenResponse.status})`, errorData);
      return res.status(tokenResponse.status).json(errorData);
    }

    const tokens = await tokenResponse.json();

    logger.success('Token exchange successful', {
      instanceUrl: tokens.instance_url,
      userId: tokens.id,
      duration: `${duration}ms`,
    });

    res.json({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      instanceUrl: tokens.instance_url,
      issuedAt: tokens.issued_at,
      userId: tokens.id,
    });
  } catch (error) {
    logger.error('Token exchange error', error.message);
    res.status(500).json({
      error: 'server_error',
      error_description: 'Failed to exchange authorization code for token',
    });
  }
});

// =============================================================================
// TOKEN REFRESH ENDPOINT
// =============================================================================
app.post('/api/oauth/refresh', async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    logger.error('Token refresh missing refreshToken');
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing refreshToken',
    });
  }

  try {
    logger.info('Refreshing access token');

    const startTime = performance.now();
    const tokenResponse = await fetch(`${SF_CONFIG.loginUrl}/services/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: SF_CONFIG.clientId,
        client_secret: SF_CONFIG.clientSecret,
        refresh_token: refreshToken,
      }),
    });

    const duration = (performance.now() - startTime).toFixed(2);

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.json();
      logger.error(`Token refresh failed (${tokenResponse.status})`, errorData);
      return res.status(tokenResponse.status).json(errorData);
    }

    const tokens = await tokenResponse.json();

    logger.success('Token refreshed successfully', { duration: `${duration}ms` });

    res.json({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      instanceUrl: tokens.instance_url,
    });
  } catch (error) {
    logger.error('Token refresh error', error.message);
    res.status(500).json({
      error: 'server_error',
      error_description: 'Failed to refresh token',
    });
  }
});

// =============================================================================
// TOKEN REVOCATION ENDPOINT
// =============================================================================
app.post('/api/oauth/revoke', async (req, res) => {
  const { accessToken, instanceUrl } = req.body;

  if (!accessToken || !instanceUrl) {
    logger.error('Token revocation missing required parameters');
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing accessToken or instanceUrl',
    });
  }

  try {
    logger.info('Revoking access token');

    const revokeResponse = await fetch(`${instanceUrl}/services/oauth2/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: accessToken }),
    });

    if (!revokeResponse.ok) {
      logger.warn('Token revocation failed (non-blocking)', revokeResponse.status);
      // Don't fail the request, revocation is best-effort
    } else {
      logger.success('Token revoked successfully');
    }

    res.json({ success: true });
  } catch (error) {
    logger.warn('Token revocation error (non-blocking)', error.message);
    // Don't fail the request
    res.json({ success: true });
  }
});

// =============================================================================
// OAUTH AUTHORIZATION REDIRECT
// =============================================================================
app.get('/api/oauth/authorize', (req, res) => {
  const { codeChallenge } = req.query;

  if (!codeChallenge) {
    logger.error('Authorization redirect missing codeChallenge');
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing codeChallenge',
    });
  }

  try {
    logger.info('Generating authorization URL');

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: SF_CONFIG.clientId,
      redirect_uri: SF_CONFIG.redirectUri,
      scope: 'api web refresh_token',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    const authUrl = `${SF_CONFIG.loginUrl}/services/oauth2/authorize?${params}`;
    logger.success('Authorization URL generated');

    res.json({ authUrl });
  } catch (error) {
    logger.error('Authorization URL generation error', error.message);
    res.status(500).json({
      error: 'server_error',
      error_description: 'Failed to generate authorization URL',
    });
  }
});

// =============================================================================
// HEALTH CHECK ENDPOINT
// =============================================================================
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// =============================================================================
// SALESFORCE API PROXY ENDPOINTS (catch-all for all /api/salesforce/* paths)
// =============================================================================
app.use('/api/salesforce/', async (req, res) => {
  // Get full path including query string
  const fullPath = req.originalUrl.replace('/api/salesforce', '');
  const endpoint = req.path.replace('/api/salesforce', '');
  const accessToken = req.headers.authorization?.replace('Bearer ', '');
  const instanceUrl = req.headers['x-instance-url'];

  if (!accessToken || !instanceUrl) {
    logger.error('API proxy missing accessToken or instanceUrl');
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'Missing accessToken or instanceUrl',
    });
  }

  try {
    logger.info(`Proxying API request: ${req.method} ${endpoint}`);
    const startTime = performance.now();

    // Special handling for userinfo endpoint
    let apiUrl;
    if (endpoint === '/userinfo' || endpoint === 'userinfo') {
      apiUrl = `${instanceUrl}/services/oauth2/userinfo`;
    } else {
      apiUrl = `${instanceUrl}/services/data/${SF_CONFIG.apiVersion}${fullPath}`;
    }

    const apiResponse = await fetch(apiUrl, {
      method: req.method,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body),
    });

    const duration = (performance.now() - startTime).toFixed(2);

    const contentType = apiResponse.headers.get('content-type');
    let data;

    try {
      if (contentType?.includes('application/json')) {
        data = await apiResponse.json();
      } else {
        const text = await apiResponse.text();
        logger.error(`API proxy non-JSON response (${apiResponse.status})`, {
          endpoint,
          contentType,
          preview: text.substring(0, 200),
        });
        return res.status(apiResponse.status || 500).json({
          error: 'invalid_response',
          error_description: 'Salesforce returned non-JSON response. Token may be invalid or expired.',
        });
      }
    } catch (parseError) {
      logger.error(`API proxy parse error (${apiResponse.status})`, {
        endpoint,
        error: parseError.message,
      });
      return res.status(apiResponse.status || 500).json({
        error: 'parse_error',
        error_description: 'Failed to parse Salesforce response',
      });
    }

    if (!apiResponse.ok) {
      logger.error(`API proxy error (${apiResponse.status})`, {
        endpoint,
        error: data,
      });
      return res.status(apiResponse.status).json(data);
    }

    logger.success(`API proxy: ${req.method} ${endpoint} completed`);
    res.json(data);
  } catch (error) {
    logger.error('API proxy error', error.message);
    res.status(500).json({
      error: 'server_error',
      error_description: 'Failed to proxy API request',
    });
  }
});

// =============================================================================
// CONFIGURATION ENDPOINT (for development only)
// =============================================================================
app.get('/api/config', (req, res) => {
  // Return only non-sensitive config
  res.json({
    clientId: SF_CONFIG.clientId,
    redirectUri: SF_CONFIG.redirectUri,
    loginUrl: SF_CONFIG.loginUrl,
    apiVersion: SF_CONFIG.apiVersion,
  });
});

// =============================================================================
// ERROR HANDLING
// =============================================================================
app.use((err, req, res, next) => {
  logger.error('Unhandled error', err.message);
  res.status(500).json({
    error: 'internal_server_error',
    error_description: 'An unexpected error occurred',
  });
});

// =============================================================================
// START SERVER
// =============================================================================
app.listen(PORT, () => {
  logger.success(`Salesforce OAuth Proxy Server started`, {
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
    loginUrl: SF_CONFIG.loginUrl,
  });
  logger.info('API endpoints ready at http://localhost:' + PORT + '/api');
});
