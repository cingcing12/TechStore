import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import ProductList from './components/ProductList';
import CartPage from './components/CartPage';
import CheckoutPage from './components/CheckoutPage';
import OrderConfirmationPage from './components/OrderConfirmationPage';
import ProductQuickViewModal from './components/ProductQuickViewModal';
import Toast from './components/Toast';
import { fetchCategories, fetchProducts, createOrder } from './api/storeApi';
import { triggerConfetti } from './utils/confetti';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export default function App() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [backendError, setBackendError] = useState(null);

  const loadStoreData = async () => {
    setIsLoading(true);
    setBackendError(null);
    try {
      const [categoriesData, productsData] = await Promise.all([
        fetchCategories(),
        fetchProducts()
      ]);
      setCategories(categoriesData);
      setProducts(productsData);
    } catch (err) {
      setCategories([]);
      setProducts([]);
      const message = err.message || 'Could not connect to backend API';
      setBackendError(message);
      addToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch categories & products from Express backend
  useEffect(() => {
    loadStoreData();
  }, []);

  // Cart state
  const [cart, setCart] = useState([]);

  // Views: 'products' | 'cart' | 'checkout' | 'confirmation'
  const [currentView, setCurrentView] = useState('products');
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  // Promo code
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);

  // Orders
  const [orderCounter, setOrderCounter] = useState(1);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  // UI helpers
  const [recentlyAddedId, setRecentlyAddedId] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    // Keep at most 2 active toasts to prevent alert stacking
    setToasts(prev => [...prev.slice(-1), { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 2800);
  };

  const dismissToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Calculations
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const discountAmount = appliedPromo ? (cartSubtotal * appliedPromo.discountPercent) / 100 : 0;
  const cartTotal = Math.max(0, cartSubtotal - discountAmount);

  const handleAddToCart = (product, quantityToAdd = 1) => {
    const qty = Math.max(1, Number(quantityToAdd) || 1);
    const liveProduct = products.find(p => p.id === product.id) || product;
    const availableStock = liveProduct.stockCount ?? 0;

    if (availableStock <= 0 || !liveProduct.inStock) {
      addToast(`"${liveProduct.shortName || liveProduct.name}" is out of stock`, 'error');
      return;
    }

    const existing = cart.find(item => item.id === product.id);
    const currentInCart = existing ? existing.quantity : 0;

    if (currentInCart + qty > availableStock) {
      addToast(`Only ${availableStock} "${liveProduct.shortName || liveProduct.name}" available in stock`, 'error');
      return;
    }

    setCart(prev => {
      const existingItem = prev.find(item => item.id === product.id);
      if (existingItem) {
        return prev.map(item =>
          item.id === product.id ? { ...item, quantity: item.quantity + qty } : item
        );
      } else {
        return [...prev, { ...liveProduct, quantity: qty }];
      }
    });

    setRecentlyAddedId(product.id);
    setTimeout(() => setRecentlyAddedId(null), 1200);

    const label = liveProduct.shortName || liveProduct.name;
    const msg = qty > 1 ? `Added ${qty} × "${label}" to cart` : `Added "${label}" to cart`;
    addToast(msg, 'success');
  };

  const handleUpdateQty = (productId, newQty) => {
    // When qty = 1, can't decrease below 1 (use remove button/trash to delete)
    if (newQty < 1) return;

    const liveProduct = products.find(p => p.id === productId);
    if (liveProduct && newQty > liveProduct.stockCount) {
      addToast(`Only ${liveProduct.stockCount} "${liveProduct.shortName || liveProduct.name}" in stock`, 'error');
      return;
    }

    setCart(prev =>
      prev.map(item =>
        item.id === productId ? { ...item, quantity: newQty } : item
      )
    );
  };

  const handleRemoveItem = (productId) => {
    const itemToRemove = cart.find(i => i.id === productId);
    setCart(prev => prev.filter(item => item.id !== productId));
    if (itemToRemove) {
      addToast(`Removed "${itemToRemove.shortName || itemToRemove.name}" from cart`, 'info');
    }
  };

  const handleClearCart = () => {
    setCart([]);
    addToast('Cart cleared', 'info');
  };

  const handlePlaceOrder = async ({ customer, shippingMethod, paymentMethod, totals }) => {
    setIsPlacingOrder(true);

    try {
      const response = await createOrder({
        items: cart.map(item => ({ id: item.id, quantity: item.quantity })),
        customer,
        shippingMethod,
        paymentMethod,
        totals
      });

      if (Array.isArray(response.products)) {
        setProducts(response.products);
      }

      setCurrentOrder(response.order);
      setCart([]);
      setCurrentView('confirmation');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      triggerConfetti();
      addToast(`Order placed successfully: ${response.order.orderId}`, 'success');
    } catch (err) {
      addToast(err.message || 'Failed to place order', 'error');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 font-sans selection:bg-neutral-900 selection:text-white">
      {/* Navbar */}
      <Navbar
        currentView={currentView}
        setCurrentView={setCurrentView}
        cartCount={cartCount}
        cartTotal={cartTotal}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 print:p-0 print:m-0 print:max-w-none">
        {currentView === 'products' && (
          <ProductList
            products={products}
            categories={categories}
            onAddToCart={handleAddToCart}
            onQuickView={(p) => setQuickViewProduct(p)}
            recentlyAddedId={recentlyAddedId}
            isLoading={isLoading}
            backendError={backendError}
            onRetry={loadStoreData}
          />
        )}

        {currentView === 'cart' && (
          <CartPage
            cart={cart}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onProceedToCheckout={() => {
              setCurrentView('checkout');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onContinueShopping={() => setCurrentView('products')}
            promoCode={promoCode}
            setPromoCode={setPromoCode}
            appliedPromo={appliedPromo}
            setAppliedPromo={setAppliedPromo}
          />
        )}

        {currentView === 'checkout' && (
          <CheckoutPage
            cart={cart}
            onBackToCart={() => setCurrentView('cart')}
            onPlaceOrder={handlePlaceOrder}
            appliedPromo={appliedPromo}
            isPlacingOrder={isPlacingOrder}
          />
        )}

        {currentView === 'confirmation' && (
          <OrderConfirmationPage
            order={currentOrder}
            onContinueShopping={() => {
              setCurrentView('products');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </main>

      {/* Quick View Modal */}
      <ProductQuickViewModal
        product={quickViewProduct}
        isOpen={!!quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Toast Notifications */}
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {/* Footer */}
      <footer className="mt-16 bg-white border-t border-neutral-200/80 py-10 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-2.5">
              <div className="w-6 h-6 rounded-lg bg-neutral-900 flex items-center justify-center text-white">
                <ShoppingBag className="w-3.5 h-3.5" />
              </div>
              <span className="text-sm font-black text-neutral-900">TechStore</span>
              <span className="text-xs text-neutral-400">• Modern Hardware Commerce</span>
            </div>

            <div className="flex items-center space-x-5 text-xs text-neutral-500 font-medium">
              <button
                onClick={() => setCurrentView('products')}
                className="hover:text-neutral-900 cursor-pointer"
              >
                Products
              </button>
              <button
                onClick={() => setCurrentView('cart')}
                className="hover:text-neutral-900 cursor-pointer"
              >
                Cart
              </button>
              <button
                onClick={() => {
                  setIsLoading(true);
                  setTimeout(() => setIsLoading(false), 600);
                }}
                className="hover:text-neutral-900 cursor-pointer text-neutral-400"
              >
                Reload Skeleton
              </button>
            </div>
          </div>
          <div className="mt-6 pt-5 border-t border-neutral-100 text-center text-xs text-neutral-400">
            Copyright 2026 TechStore. Clean architecture designed with React & Tailwind CSS.
          </div>
        </div>
      </footer>
    </div>
  );
}
