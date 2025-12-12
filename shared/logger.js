/**
 * Shared logging utility for frontend and backend
 */

export const createLogger = (context = 'App') => {
  const formatTimestamp = () => new Date().toISOString();

  return {
    info: (message, data) => {
      console.log(`[INFO] ${formatTimestamp()} [${context}] - ${message}`, data || '');
    },

    success: (message, data) => {
      console.log(
        `%c[SUCCESS] ${formatTimestamp()} [${context}] - ${message}`,
        'color: green; font-weight: bold;',
        data || ''
      );
    },

    error: (message, error) => {
      console.error(
        `%c[ERROR] ${formatTimestamp()} [${context}] - ${message}`,
        'color: red; font-weight: bold;',
        error || ''
      );
    },

    warn: (message, data) => {
      console.warn(
        `%c[WARN] ${formatTimestamp()} [${context}] - ${message}`,
        'color: orange; font-weight: bold;',
        data || ''
      );
    },

    network: (method, url, status, duration) => {
      const statusColor = status >= 400 ? 'red' : 'green';
      console.log(
        `%c[NETWORK] ${method.toUpperCase()} ${status}%c ${duration.toFixed(2)}ms`,
        `color: ${statusColor}; font-weight: bold;`,
        'color: gray;'
      );
    },
  };
};

// Export default instance for backward compatibility
export const logger = createLogger('Default');
