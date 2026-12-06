const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

export function fetchCategories() {
  return request('/categories');
}

export function fetchProducts() {
  return request('/products');
}

export function createOrder(orderPayload) {
  return request('/orders', {
    method: 'POST',
    body: JSON.stringify(orderPayload)
  });
}
