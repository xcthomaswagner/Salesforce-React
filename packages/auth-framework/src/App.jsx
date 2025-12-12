import React, { useState, useEffect } from 'react';
import { logger } from './testUtils';

// Debug: Verify App.jsx loaded
console.log('App.jsx loaded');

// =============================================================================
// LOGGING UTILITY
// =============================================================================
const appLogger = {
  ...logger,
  network: (method, url, status, duration) => {
    const statusColor = status >= 400 ? 'red' : 'green';
    console.log(
      `%c[NETWORK] ${method.toUpperCase()} ${status}%c ${duration.toFixed(2)}ms`,
      `color: ${statusColor}; font-weight: bold;`,
      'color: gray;'
    );
  },
};

// =============================================================================
// CONFIGURATION - Update these values for your Salesforce org
// =============================================================================
const SF_CONFIG = {
  clientId: 'YOUR_CLIENT_ID_HERE',
  redirectUri: 'http://localhost:3001/callback',
  loginUrl: 'https://test.salesforce.com', // Sandbox
  scopes: ['api', 'web', 'refresh_token'],
  apiBaseUrl: 'http://localhost:3002', // Backend server
};

// =============================================================================
// PKCE UTILITIES
// =============================================================================
function generateCodeVerifier() {
  try {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    const verifier = base64UrlEncode(array);
    appLogger.info('Generated PKCE code verifier');
    return verifier;
  } catch (err) {
    appLogger.error('Failed to generate code verifier', err);
    throw err;
  }
}

async function generateCodeChallenge(verifier) {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await crypto.subtle.digest('SHA-256', data);
    appLogger.info('Generated PKCE code challenge');
    return base64UrlEncode(new Uint8Array(digest));
  } catch (err) {
    appLogger.error('Failed to generate code challenge', err);
    throw err;
  }
}

function base64UrlEncode(buffer) {
  const base64 = btoa(String.fromCharCode(...buffer));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// =============================================================================
// AUTH SERVICE
// =============================================================================
const SalesforceAuth = {
  async initiateLogin() {
    try {
      console.log('DEBUG: initiateLogin called');
      appLogger.info('Initiating login flow');
      const codeVerifier = generateCodeVerifier();
      const codeChallenge = await generateCodeChallenge(codeVerifier);

      localStorage.setItem('sf_code_verifier', codeVerifier);
      appLogger.info('PKCE parameters stored in localStorage');
      console.log('DEBUG: Code verifier stored:', codeVerifier.substring(0, 20) + '...');
      console.log('DEBUG: Verifying storage:', localStorage.getItem('sf_code_verifier')?.substring(0, 20) + '...');

      // Use backend to generate authorization URL
      const startTime = performance.now();
      const configResponse = await fetch(`${SF_CONFIG.apiBaseUrl}/api/oauth/authorize?codeChallenge=${encodeURIComponent(codeChallenge)}`);
      const duration = performance.now() - startTime;
      appLogger.network('GET', '/api/oauth/authorize', configResponse.status, duration);

      if (!configResponse.ok) {
        throw new Error('Failed to get authorization URL from backend');
      }

      const { authUrl } = await configResponse.json();
      appLogger.info(`Redirecting to Salesforce authorization`);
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

      // Use backend to exchange auth code for tokens
      const startTime = performance.now();
      const response = await fetch(`${SF_CONFIG.apiBaseUrl}/api/oauth/token`, {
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
      const response = await fetch(`${SF_CONFIG.apiBaseUrl}/api/oauth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refreshToken,
        }),
      });

      const duration = performance.now() - startTime;
      appLogger.network('POST', '/api/oauth/refresh', response.status, duration);

      if (!response.ok) {
        appLogger.error('Token refresh failed', response.status);
        throw new Error('Token refresh failed');
      }

      appLogger.success('Token refreshed successfully');
      const data = await response.json();
      return {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        instanceUrl: data.instanceUrl,
      };
    } catch (err) {
      appLogger.error('Token refresh error', err);
      throw err;
    }
  },

  logout(instanceUrl, accessToken) {
    try {
      appLogger.info('Logging out');
      fetch(`${SF_CONFIG.apiBaseUrl}/api/oauth/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken,
          instanceUrl,
        }),
      }).then(() => {
        appLogger.success('Token revoked successfully');
      }).catch(err => {
        appLogger.warn('Token revocation failed (non-blocking)', err);
      });
      sessionStorage.clear();
      appLogger.info('Session storage cleared');
    } catch (err) {
      appLogger.error('Logout error', err);
    }
  },
};

// =============================================================================
// SALESFORCE API CLIENT
// =============================================================================
function createSalesforceClient(accessToken, instanceUrl) {
  const apiVersion = 'v59.0';

  async function request(endpoint, options = {}) {
    const method = options.method || 'GET';
    const startTime = performance.now();

    try {
      appLogger.info(`${method} ${endpoint}`);

      // Route through backend proxy instead of direct to Salesforce
      const fullUrl = `${SF_CONFIG.apiBaseUrl}/api/salesforce${endpoint}`;
      console.log('DEBUG: Full request URL:', fullUrl);
      const response = await fetch(fullUrl, {
        ...options,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Instance-Url': instanceUrl,
          ...options.headers,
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
    query: (soql) => {
      appLogger.info(`Executing SOQL: ${soql}`);
      return request(`/query?q=${encodeURIComponent(soql)}`);
    },

    getRecord: (sobject, id) => request(`/sobjects/${sobject}/${id}`),

    createRecord: (sobject, data) => request(`/sobjects/${sobject}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

    updateRecord: (sobject, id, data) => request(`/sobjects/${sobject}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

    deleteRecord: (sobject, id) => request(`/sobjects/${sobject}/${id}`, {
      method: 'DELETE',
    }),

    describe: (sobject) => request(`/sobjects/${sobject}/describe`),

    getUserInfo: async () => {
      const startTime = performance.now();
      try {
        appLogger.info('Fetching user info');
        const response = await fetch(`${SF_CONFIG.apiBaseUrl}/api/salesforce/userinfo`, {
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
  };
}

// =============================================================================
// STYLES
// =============================================================================
const styles = {
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    padding: '2rem',
    fontFamily: "'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  card: {
    maxWidth: '900px',
    margin: '0 auto',
    background: 'rgba(255, 255, 255, 0.95)',
    borderRadius: '16px',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
    overflow: 'hidden',
  },
  header: {
    background: 'linear-gradient(135deg, #00a1e0 0%, #1798c1 100%)',
    padding: '2rem',
    textAlign: 'center',
    color: 'white',
  },
  logo: {
    width: '60px',
    height: '60px',
    margin: '0 auto 1rem',
    background: 'rgba(255,255,255,0.2)',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cloudIcon: {
    width: '36px',
    height: '36px',
  },
  title: {
    margin: '0 0 0.5rem',
    fontSize: '1.75rem',
    fontWeight: '600',
  },
  subtitle: {
    margin: 0,
    opacity: 0.9,
    fontSize: '0.95rem',
  },
  body: {
    padding: '2rem',
  },
  errorBanner: {
    background: '#fee2e2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    padding: '1rem 1.5rem',
    margin: '0 2rem 1rem',
    borderRadius: '8px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dismissBtn: {
    background: 'none',
    border: 'none',
    fontSize: '1.5rem',
    cursor: 'pointer',
    color: '#dc2626',
    padding: '0 0.5rem',
  },
  description: {
    color: '#64748b',
    textAlign: 'center',
    marginBottom: '2rem',
    lineHeight: '1.6',
  },
  loginBtn: {
    display: 'block',
    width: '100%',
    maxWidth: '300px',
    margin: '0 auto',
    padding: '1rem 2rem',
    background: 'linear-gradient(135deg, #00a1e0 0%, #1798c1 100%)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'transform 0.2s, box-shadow 0.2s',
  },
  userCard: {
    background: '#f8fafc',
    borderRadius: '12px',
    padding: '1.5rem',
    marginBottom: '1.5rem',
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  avatar: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #00a1e0 0%, #1798c1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
    fontSize: '1.5rem',
    fontWeight: '600',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    margin: '0 0 0.25rem',
    fontSize: '1.1rem',
    fontWeight: '600',
    color: '#1e293b',
  },
  userEmail: {
    margin: 0,
    color: '#64748b',
    fontSize: '0.9rem',
  },
  logoutBtn: {
    padding: '0.5rem 1rem',
    background: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.875rem',
    fontWeight: '500',
  },
  section: {
    marginBottom: '1.5rem',
  },
  sectionTitle: {
    fontSize: '0.875rem',
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.75rem',
  },
  queryInput: {
    width: '100%',
    padding: '0.875rem 1rem',
    border: '2px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '0.95rem',
    fontFamily: "'SF Mono', 'Fira Code', monospace",
    marginBottom: '0.75rem',
    transition: 'border-color 0.2s',
    boxSizing: 'border-box',
  },
  executeBtn: {
    padding: '0.75rem 1.5rem',
    background: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: '600',
  },
  results: {
    background: '#1e293b',
    borderRadius: '8px',
    padding: '1rem',
    maxHeight: '400px',
    overflow: 'auto',
  },
  pre: {
    margin: 0,
    color: '#e2e8f0',
    fontSize: '0.85rem',
    fontFamily: "'SF Mono', 'Fira Code', monospace",
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
  spinner: {
    width: '40px',
    height: '40px',
    border: '3px solid #e2e8f0',
    borderTopColor: '#00a1e0',
    borderRadius: '50%',
    margin: '2rem auto',
    animation: 'spin 1s linear infinite',
  },
  instanceBadge: {
    display: 'inline-block',
    background: '#dbeafe',
    color: '#1d4ed8',
    padding: '0.25rem 0.75rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: '500',
    marginTop: '0.5rem',
  },
};

// Add keyframes for spinner
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  button:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }
  input:focus {
    outline: none;
    border-color: #00a1e0;
  }
`;
document.head.appendChild(styleSheet);

// =============================================================================
// MAIN APP COMPONENT
// =============================================================================
const callbackProcessedRef = React.createRef();

export default function App() {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [queryResult, setQueryResult] = useState(null);
  const [soqlQuery, setSoqlQuery] = useState('SELECT Id, Name, Industry FROM Account LIMIT 10');
  const [executing, setExecuting] = useState(false);

  // Handle OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const errorParam = params.get('error');

    console.log('Callback effect running', { code: code ? 'present' : 'none', errorParam });

    // Only process if we have a code or error AND haven't processed yet
    if (!code && !errorParam) {
      console.log('No code or error, setting loading to false');
      setLoading(false);
      return;
    }

    // Prevent double processing - use ref to persist across renders
    if (callbackProcessedRef.current) {
      console.log('Callback already processing or processed');
      return;
    }

    // Mark as processing immediately to prevent re-entry
    callbackProcessedRef.current = true;

    async function processCallback() {
      if (errorParam) {
        const errorMsg = params.get('error_description') || errorParam;
        appLogger.error('OAuth error', errorMsg);
        setError(errorMsg);
        setLoading(false);
        return;
      }

      if (code) {
        try {
          appLogger.info('Processing OAuth callback');
          const tokens = await SalesforceAuth.handleCallback(code);
          console.log('DEBUG: Tokens received:', tokens);
          console.log('DEBUG: Setting auth state with tokens:', tokens);
          setAuth(tokens);
          appLogger.success('Authentication successful');
          console.log('DEBUG: Auth state set');
          window.history.replaceState({}, '', window.location.pathname);
        } catch (err) {
          console.log('DEBUG: Caught error in callback processing:', err);
          appLogger.error('Authentication failed', err);
          setError(err.message);
        }
      }

      setLoading(false);
    }

    processCallback();
  }, []);

  // Fetch user info when authenticated
  useEffect(() => {
    console.log('DEBUG: User info effect running, auth:', auth?.accessToken ? 'present' : 'none');
    if (auth?.accessToken) {
      console.log('DEBUG: Fetching user info...');
      const client = createSalesforceClient(auth.accessToken, auth.instanceUrl);
      client.getUserInfo()
        .then(info => {
          appLogger.success('User info loaded', info.name);
          setUserInfo(info);
        })
        .catch(err => {
          appLogger.warn('Failed to fetch user info (non-blocking)', err);
          // Don't set error - user info is optional
          // Set a default user object so the app can still function
          setUserInfo({
            name: 'User',
            email: 'unknown@salesforce.com',
          });
        });
    }
  }, [auth]);

  const handleLogin = () => {
    console.log('DEBUG: handleLogin clicked');
    setLoading(true);
    SalesforceAuth.initiateLogin();
  };

  const handleLogout = () => {
    try {
      if (auth) {
        appLogger.info('Initiating logout');
        SalesforceAuth.logout(auth.instanceUrl, auth.accessToken);
        appLogger.success('Logged out successfully');
      }
      setAuth(null);
      setUserInfo(null);
      setQueryResult(null);
    } catch (err) {
      appLogger.error('Logout error', err);
      setError(`Logout failed: ${err.message}`);
    }
  };

  const executeQuery = async () => {
    if (!auth) {
      appLogger.warn('Query execution attempted without authentication');
      return;
    }

    setError(null);
    setExecuting(true);

    try {
      appLogger.info('Starting query execution');
      const client = createSalesforceClient(auth.accessToken, auth.instanceUrl);
      const result = await client.query(soqlQuery);
      appLogger.success('Query executed successfully', {
        totalSize: result.totalSize,
        recordCount: result.records?.length || 0,
      });
      setQueryResult(result);
    } catch (err) {
      appLogger.error('Query execution failed', err);
      setError(`Query failed: ${err.message}`);
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.body}>
            <div style={styles.spinner} />
            <p style={{ ...styles.description, marginBottom: 0 }}>Connecting to Salesforce...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <header style={styles.header}>
          <div style={styles.logo}>
            <svg viewBox="0 0 24 24" style={styles.cloudIcon}>
              <path fill="currentColor" d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/>
            </svg>
          </div>
          <h1 style={styles.title}>Salesforce API Explorer</h1>
          <p style={styles.subtitle}>React + OAuth 2.0 PKCE Authentication</p>
        </header>

        {error && (
          <div style={styles.errorBanner}>
            <span><strong>Error:</strong> {error}</span>
            <button onClick={() => setError(null)} style={styles.dismissBtn}>×</button>
          </div>
        )}

        <div style={styles.body}>
          {!auth ? (
            <>
              <p style={styles.description}>
                Connect to your Salesforce org using secure OAuth 2.0 with PKCE.<br />
                No client secret required—perfect for browser-based applications.
              </p>
              <button onClick={handleLogin} style={styles.loginBtn}>
                Connect to Salesforce
              </button>
            </>
          ) : (
            <>
              {/* User Info Card */}
              <div style={styles.userCard}>
                <div style={styles.avatar}>
                  {userInfo?.name?.charAt(0) || '?'}
                </div>
                <div style={styles.userInfo}>
                  <h3 style={styles.userName}>{userInfo?.name || 'Loading...'}</h3>
                  <p style={styles.userEmail}>{userInfo?.email || ''}</p>
                  <span style={styles.instanceBadge}>
                    {auth.instanceUrl.replace('https://', '')}
                  </span>
                </div>
                <button onClick={handleLogout} style={styles.logoutBtn}>
                  Disconnect
                </button>
              </div>

              {/* SOQL Query Section */}
              <div style={styles.section}>
                <h4 style={styles.sectionTitle}>SOQL Query</h4>
                <input
                  type="text"
                  value={soqlQuery}
                  onChange={(e) => setSoqlQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && executeQuery()}
                  style={styles.queryInput}
                  placeholder="Enter SOQL query..."
                />
                <button 
                  onClick={executeQuery} 
                  style={{ ...styles.executeBtn, opacity: executing ? 0.7 : 1 }}
                  disabled={executing}
                >
                  {executing ? 'Executing...' : 'Execute Query'}
                </button>
              </div>

              {/* Results */}
              {queryResult && (
                <div style={styles.section}>
                  <h4 style={styles.sectionTitle}>
                    Results ({queryResult.totalSize} record{queryResult.totalSize !== 1 ? 's' : ''})
                  </h4>
                  <div style={styles.results}>
                    <pre style={styles.pre}>
                      {JSON.stringify(queryResult.records, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
