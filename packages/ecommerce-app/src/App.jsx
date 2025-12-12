import { useState, useEffect, useRef } from 'react';
import { createSalesforceAuth } from '@salesforce-b2b/shared/auth';
import { createSalesforceClient } from '@salesforce-b2b/shared/salesforceClient';
import { createLogger } from '@salesforce-b2b/shared/logger';

const appLogger = createLogger('EcommerceApp');

const SF_CONFIG = {
  clientId: 'YOUR_CLIENT_ID_HERE',
  redirectUri: 'http://localhost:3001/callback',
  loginUrl: 'https://test.salesforce.com',
  apiBaseUrl: 'http://localhost:3002',
};

const callbackProcessedRef = useRef(false);

export default function App() {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [products, setProducts] = useState([]);

  const SalesforceAuth = createSalesforceAuth({
    ...SF_CONFIG,
    appLogger,
  });

  // Handle OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const errorParam = params.get('error');

    if (!code && !errorParam) {
      setLoading(false);
      return;
    }

    if (callbackProcessedRef.current) {
      appLogger.warn('Callback already processed, skipping duplicate');
      setLoading(false);
      return;
    }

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
          setAuth(tokens);
          appLogger.success('Authentication successful');
          window.history.replaceState({}, '', window.location.pathname);
        } catch (err) {
          appLogger.error('Authentication failed', err);
          setError(err.message);
        }
      }

      setLoading(false);
    }

    processCallback();
  }, []);

  // Fetch user info and products when authenticated
  useEffect(() => {
    if (auth?.accessToken) {
      const client = createSalesforceClient(auth.accessToken, auth.instanceUrl, {
        apiBaseUrl: SF_CONFIG.apiBaseUrl,
        logger: appLogger,
      });

      // Fetch user info
      client.getUserInfo()
        .then(info => {
          appLogger.success('User info loaded', info.name);
          setUserInfo(info);
        })
        .catch(err => {
          appLogger.warn('Failed to fetch user info (non-blocking)', err);
          setUserInfo({
            name: 'User',
            email: 'unknown@salesforce.com',
          });
        });

      // Fetch products
      client.query('SELECT Id, Name, ProductCode FROM Product2 LIMIT 10')
        .then(result => {
          appLogger.success('Products loaded', { count: result.records?.length });
          setProducts(result.records || []);
        })
        .catch(err => {
          appLogger.warn('Failed to fetch products (non-blocking)', err);
          setProducts([]);
        });
    }
  }, [auth]);

  const handleLogin = () => {
    setLoading(true);
    SalesforceAuth.initiateLogin();
  };

  const handleLogout = () => {
    try {
      if (auth) {
        appLogger.info('Initiating logout');
        SalesforceAuth.logout(auth.instanceUrl, auth.accessToken);
      }
      setAuth(null);
      setUserInfo(null);
      setProducts([]);
      setError(null);
    } catch (err) {
      appLogger.error('Logout error', err);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>Loading...</h2>
      </div>
    );
  }

  if (!auth) {
    return (
      <div style={{ padding: '2rem', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
        <h1>Salesforce B2B Ecommerce</h1>
        <p>Connect to your Salesforce organization to browse products.</p>
        <button
          onClick={handleLogin}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#0070f3',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
          }}
        >
          Connect to Salesforce
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      {error && (
        <div style={{
          padding: '1rem',
          backgroundColor: '#f8d7da',
          color: '#721c24',
          borderRadius: '5px',
          marginBottom: '1rem'
        }}>
          <strong>Error:</strong> {error}
          <button
            onClick={() => setError(null)}
            style={{ marginLeft: '1rem', cursor: 'pointer' }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1>Salesforce B2B Ecommerce</h1>
          <p>Welcome, {userInfo?.name}!</p>
        </div>
        <button
          onClick={handleLogout}
          style={{
            padding: '10px 20px',
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
          }}
        >
          Disconnect
        </button>
      </div>

      <h2>Products ({products.length})</h2>
      {products.length === 0 ? (
        <p>No products found. Check your Salesforce instance.</p>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
          gap: '1.5rem',
        }}>
          {products.map(product => (
            <div
              key={product.Id}
              style={{
                border: '1px solid #ddd',
                padding: '1rem',
                borderRadius: '5px',
                backgroundColor: '#f9f9f9',
              }}
            >
              <h3>{product.Name}</h3>
              <p style={{ color: '#666', fontSize: '0.9rem' }}>
                Code: {product.ProductCode}
              </p>
              <button
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#28a745',
                  color: 'white',
                  border: 'none',
                  borderRadius: '3px',
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                Add to Cart
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
