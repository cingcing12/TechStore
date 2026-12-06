import express from 'express';
import cors from 'cors';
import { categories, products } from './data/mockData.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

let orderCounter = 1;
const orders = [];

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/categories', (_req, res) => {
  res.json(categories);
});

app.get('/api/products', (req, res) => {
  const { category } = req.query;
  if (category && category !== 'all') {
    const filtered = products.filter((p) => p.category === category);
    return res.json(filtered);
  }
  return res.json(products);
});

app.get('/api/products/:id', (req, res) => {
  const product = products.find((p) => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ message: 'Product not found' });
  }
  return res.json(product);
});

app.post('/api/orders', (req, res) => {
  const { items, customer, shippingMethod, paymentMethod, totals } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Order must contain at least one item' });
  }

  // Validate stock for all items before mutating any product
  const validatedLines = [];
  for (const line of items) {
    const qty = Number(line.quantity);
    if (!line.id || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: 'Invalid item or quantity in order' });
    }

    const product = products.find((p) => p.id === line.id);
    if (!product) {
      return res.status(404).json({ message: `Product "${line.id}" not found` });
    }

    if (product.stockCount < qty) {
      return res.status(400).json({
        message: `Insufficient stock for "${product.name}". Only ${product.stockCount} left.`
      });
    }

    validatedLines.push({ product, qty });
  }

  // Decrease stock for each purchased item
  const purchasedItems = validatedLines.map(({ product, qty }) => {
    product.stockCount -= qty;
    product.inStock = product.stockCount > 0;
    return {
      ...product,
      quantity: qty
    };
  });

  const orderId = `ORD-${String(orderCounter).padStart(4, '0')}`;
  orderCounter += 1;

  const order = {
    orderId,
    customer,
    orderDate: new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }),
    items: purchasedItems,
    shippingMethod,
    paymentMethod,
    totals,
    orderStatus: 'Pending'
  };

  orders.push(order);

  return res.status(201).json({
    message: 'Order placed successfully',
    order,
    products
  });
});

app.listen(PORT, () => {
  console.log(`TechStore backend running on http://localhost:${PORT}`);
});
