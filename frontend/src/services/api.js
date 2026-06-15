let activeEndpoint = 'local'; // 'local' or 'cloud'

export const getLocalBaseUrl = () => {
  const savedUrl = localStorage.getItem('localServerUrl');
  if (savedUrl) return savedUrl;

  const hostname = window.location.hostname;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `http://${hostname}:5001`;
  }
  
  return 'http://localhost:5001';
};

export const getCloudBaseUrl = () => {
  return localStorage.getItem('cloudServerUrl') || 'http://localhost:5000';
};

const getLocalUrl = () => `${getLocalBaseUrl()}/api/v1`;

export const getApiUrl = () => {
  if (activeEndpoint === 'cloud') {
    return `${getCloudBaseUrl()}/api/v1`;
  }
  return getLocalUrl();
};

export const getActiveEndpoint = () => activeEndpoint;

let endpointChangeCallback = null;
export const onEndpointChange = (cb) => { endpointChangeCallback = cb; };

const setEndpoint = (endpoint) => {
  if (activeEndpoint !== endpoint) {
    activeEndpoint = endpoint;
    if (endpointChangeCallback) endpointChangeCallback(endpoint);
  }
};

export const fetchApi = async (endpoint, options = {}, isRetry = false) => {
  const token = activeEndpoint === 'cloud' 
    ? localStorage.getItem('cloudToken') || localStorage.getItem('token')
    : localStorage.getItem('token');

  const headers = {
    'Content-Type': 'application/json',
    'X-Cloud-URL': getCloudBaseUrl(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(`${getApiUrl()}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (response.status === 401) {
      window.dispatchEvent(new Event('auth_error'));
    }

    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong');
    }

    return data;
  } catch (error) {
    if (!isRetry && activeEndpoint === 'local' && (error instanceof TypeError || error.message === 'Failed to fetch')) {
      console.warn('Local server unreachable, falling back to Cloud API');
      setEndpoint('cloud');
      return fetchApi(endpoint, options, true);
    }
    throw error;
  }
};

// Health check to restore local connection
setInterval(async () => {
  if (activeEndpoint === 'cloud') {
    try {
      // Prefer the local token for local server auth
      const token = localStorage.getItem('token');
      if (!token) return;
      // Ping local server
      const res = await fetch(`${getLocalUrl()}/auth/me`, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'X-Cloud-URL': getCloudBaseUrl()
        }
      });
      if (res.ok) {
        console.log('Local server restored, switching back');
        setEndpoint('local');
      } else if (res.status === 401) {
        // If the local token is somehow invalid, but the server is clearly online!
        // We should switch back to local anyway so the user can re-login locally
        console.log('Local server is online but token is invalid. Switching back to force local login.');
        setEndpoint('local');
      }
    } catch (e) {
      // Local server still offline
    }
  }
}, 10000);
