# Salesforce React OAuth PKCE Example

A React application demonstrating secure Salesforce API access using OAuth 2.0 Authorization Code Flow with PKCE (Proof Key for Code Exchange).

## Features

- **PKCE Authentication**: Secure browser-based auth without exposing client secrets
- **SOQL Query Explorer**: Execute queries against your Salesforce org
- **Token Management**: Automatic handling of access tokens and refresh
- **User Info Display**: Shows authenticated user details and org instance

## Prerequisites

1. A Salesforce org (Developer, Sandbox, or Production)
2. A Connected App configured for PKCE (see below)
3. Node.js 18+ installed

## Connected App Configuration

Your Salesforce Connected App must have these settings:

| Setting | Value |
|---------|-------|
| **Enable OAuth Settings** | ✅ Checked |
| **Callback URL** | `http://localhost:3000/callback` |
| **Selected OAuth Scopes** | `api`, `web`, `refresh_token` (minimum) |
| **Require PKCE** | ✅ Checked |
| **Require Secret for Web Server Flow** | ❌ Unchecked |
| **Require Secret for Refresh Token Flow** | ❌ Unchecked |
| **Use digital signatures** | ❌ Unchecked |

## Setup

1. **Clone/copy this project**

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure your Consumer Key**
   
   Open `src/App.jsx` and update the configuration:
   ```javascript
   const SF_CONFIG = {
     clientId: 'YOUR_CONSUMER_KEY_HERE', // From Connected App
     redirectUri: 'http://localhost:3000/callback',
     loginUrl: 'https://login.salesforce.com', // or test.salesforce.com for sandbox
     scopes: ['api', 'web', 'refresh_token'],
   };
   ```

   To get your Consumer Key:
   - Go to Setup → App Manager → Find your Connected App → Click dropdown → **View**
   - Click **Manage Consumer Details**
   - Verify your identity
   - Copy the **Consumer Key**

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open http://localhost:3000** and click "Connect to Salesforce"

## How It Works

### PKCE Flow

1. **Authorization Request**: App generates a random `code_verifier` and its SHA-256 hash (`code_challenge`)
2. **User Login**: Redirects to Salesforce login with the `code_challenge`
3. **Authorization Code**: Salesforce redirects back with an auth code
4. **Token Exchange**: App exchanges the code + original `code_verifier` for tokens
5. **API Access**: Access token used for subsequent API calls

### Security Benefits

- No client secret stored in browser code
- Code verifier proves the same client that started auth is completing it
- Prevents authorization code interception attacks

## API Client Methods

The `createSalesforceClient()` function provides:

```javascript
const client = createSalesforceClient(accessToken, instanceUrl);

// Query records
const accounts = await client.query('SELECT Id, Name FROM Account LIMIT 10');

// Get single record
const account = await client.getRecord('Account', '001xxx');

// Create record
const result = await client.createRecord('Account', { Name: 'New Account' });

// Update record
await client.updateRecord('Account', '001xxx', { Name: 'Updated Name' });

// Delete record
await client.deleteRecord('Account', '001xxx');

// Describe object
const metadata = await client.describe('Account');

// Get user info
const user = await client.getUserInfo();
```

## Production Deployment

1. Add your production URL to the Connected App's Callback URLs
2. Update `SF_CONFIG.redirectUri` for production
3. Build the app: `npm run build`
4. Deploy the `dist/` folder to your hosting provider

## Troubleshooting

### "invalid_grant" Error
- Ensure PKCE is enabled on the Connected App
- Verify the callback URL matches exactly
- Check that "Require Secret" options are unchecked

### CORS Errors
- Salesforce's token endpoint supports CORS for PKCE flows
- Ensure you're using the correct `loginUrl`

### "client_secret required" Error
- Uncheck "Require Secret for Web Server Flow" in Connected App
- Wait up to 10 minutes for changes to propagate

## License

MIT
