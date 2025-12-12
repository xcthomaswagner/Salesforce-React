# Salesforce B2B Commerce Platform

A monorepo containing both an OAuth testing framework and a production ecommerce application for Salesforce B2B Commerce.

## 📦 Packages

### `packages/auth-framework`
OAuth 2.0 PKCE testing and validation framework. Demonstrates secure authentication with Salesforce including:
- Token exchange and refresh
- User information retrieval
- SOQL query execution
- API proxy middleware
- Comprehensive logging

**Start**: `npm run dev:auth`

### `packages/ecommerce-app`
B2B ecommerce storefront built with React. Features:
- Salesforce OAuth integration
- Product catalog from Product2 object
- Shopping cart (coming soon)
- Order management (coming soon)

**Start**: `npm run dev:ecommerce`

### `shared`
Shared utilities and services used by both applications:
- `auth.js` - OAuth PKCE flow
- `salesforceClient.js` - REST API client
- `logger.js` - Structured logging

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.0.0
- npm >= 9.0.0
- Salesforce Connected App configured with:
  - Consumer Key: `YOUR_CLIENT_ID_HERE`
  - Redirect URI: `http://localhost:3001/callback`
  - OAuth Scopes: `api`, `web`, `refresh_token`, `chatter_api`, `content`, `sfap_api`, `lightning`

### Installation

```bash
# Install all dependencies
npm install

# Or use the convenient script
npm run install-all
```

### Development

**Run both applications:**
```bash
npm run dev
```

This starts:
- Auth Framework: http://localhost:3001 (testing)
- Ecommerce App: http://localhost:3001 (production UI)
- Backend Server: http://localhost:3002 (OAuth + API proxy)

**Run individually:**
```bash
npm run dev:auth      # OAuth testing framework only
npm run dev:ecommerce # Ecommerce app only
```

### Build

```bash
npm run build  # Build both packages
```

## 🏗️ Architecture

```
Salesforce B2B Commerce Platform
│
├── Frontend Apps (Vite + React)
│   ├── Auth Framework (Testing)
│   └── Ecommerce App (Production)
│
├── Shared Services
│   ├── OAuth/PKCE Flow
│   ├── Salesforce API Client
│   └── Logging Utilities
│
└── Backend Server (Node.js/Express)
    ├── OAuth Token Exchange
    ├── API Proxy Middleware
    └── Salesforce REST API Gateway
```

## 🔐 Security Features

- ✅ PKCE (Proof Key for Code Exchange) - prevents authorization code interception
- ✅ Backend token exchange - credentials never exposed to browser
- ✅ localStorage persistence - code verifier survives page navigation
- ✅ Bearer token authentication - industry standard OAuth pattern
- ✅ Automatic token refresh - seamless token renewal

## 📝 Environment Variables

### `packages/ecommerce-app/.env`
```
VITE_API_BASE=http://localhost:3002
VITE_SALESFORCE_CLIENT_ID=...
VITE_SALESFORCE_LOGIN_URL=https://test.salesforce.com
```

### `packages/auth-framework/.env`
```
NODE_ENV=development
PORT=3002
LOGIN_URL=https://test.salesforce.com
REDIRECT_URI=http://localhost:3001/callback
REACT_APP_API_BASE=http://localhost:3002
```

## 🧪 Testing

```bash
npm run test  # Run tests in both packages
```

## 📚 Documentation

- [Auth Framework README](./packages/auth-framework/README.md)
- [Ecommerce App README](./packages/ecommerce-app/README.md)
- [Testing Guide](./packages/auth-framework/TESTING_GUIDE.md)
- [Architecture & Status](./packages/auth-framework/CURRENT_STATUS.md)

## 🛣️ Roadmap

### Auth Framework
- [x] OAuth 2.0 PKCE flow
- [x] Token management
- [x] SOQL queries
- [ ] Bulk operations
- [ ] Batch processing

### Ecommerce App
- [x] Salesforce authentication
- [x] Product catalog
- [ ] Shopping cart
- [ ] Checkout flow
- [ ] Order management
- [ ] Payment integration
- [ ] Admin dashboard

## 🤝 Contributing

1. Create a branch for your feature: `git checkout -b feature/my-feature`
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📄 License

Private - Not for public use

## 🙋 Support

For issues or questions, please check:
1. Salesforce Connected App configuration
2. OAuth scopes are enabled
3. Redirect URI matches exactly
4. Ports 3001 and 3002 are available

---

**Status**: ✅ Production Ready
**Last Updated**: December 12, 2024
