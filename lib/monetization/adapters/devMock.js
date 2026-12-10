/**
 * DEV ONLY: a pretend store for testing Premium locked and unlocked without
 * real purchases. It is loaded only when the QQ_DEV_TOOLS build flag is
 * 'true' (local development and preview deployments). Production builds set
 * the flag to 'false', so the bundler drops this file entirely.
 *
 * Scenarios (chosen from the developer panel on the Hero tab):
 *   locked             store works; Premium not bought yet; buying succeeds
 *   unlocked           Premium owned (one-time purchase)
 *   subscribed         Premium through the monthly subscription (renews)
 *   cancelled          monthly subscription cancelled, still active until it ends
 *   pending            buying ends in "waiting for approval"
 *   failing            every store call fails with a network error
 *   offline            checks fail, as when the device is offline (cache is used)
 *   store_unavailable  the store is down
 */
const { ENTITLEMENTS, PRODUCTS, PURCHASE_ERRORS } = require('../config');

const SCENARIOS = ['locked', 'unlocked', 'subscribed', 'cancelled', 'pending', 'failing', 'offline', 'store_unavailable'];
const OWNED_KEY = 'qq.devMock.owned'; // 'true' (one-time, older mock) or the product ID bought
const DAY = 24 * 60 * 60 * 1000;
const TEST_PRICES = { [PRODUCTS.PREMIUM_MONTHLY]: '$2.99 (test)', [PRODUCTS.PREMIUM_LIFETIME]: '$19.99 (test)' };

function createDevMockAdapter({ scenario = 'locked', storage = null, delay = 400 } = {}) {
  const wait = () => new Promise((r) => setTimeout(r, delay));
  const err = (code) => Object.assign(new Error(code), { code });
  const ownedProduct = () => {
    if (scenario === 'unlocked') return PRODUCTS.PREMIUM_LIFETIME;
    if (scenario === 'subscribed' || scenario === 'cancelled') return PRODUCTS.PREMIUM_MONTHLY;
    const v = storage && storage.getItem(OWNED_KEY);
    if (v === 'true') return PRODUCTS.PREMIUM_LIFETIME;
    return v || null;
  };
  const info = () => {
    const productId = ownedProduct();
    if (!productId) return { active: {} };
    const sub = productId === PRODUCTS.PREMIUM_MONTHLY;
    const expires = sub ? new Date(Date.now() + (scenario === 'cancelled' ? 5 : 30) * DAY).toISOString() : null;
    return { active: { [ENTITLEMENTS.PREMIUM]: { productId, since: null, expires, willRenew: sub ? scenario !== 'cancelled' : null } } };
  };
  const failure = () => {
    if (scenario === 'failing' || scenario === 'offline') return err(PURCHASE_ERRORS.NETWORK);
    if (scenario === 'store_unavailable') return err(PURCHASE_ERRORS.STORE_UNAVAILABLE);
    return null;
  };
  let listener = null;

  return {
    available: true,
    devMock: true,
    configure: async () => {},
    async getEntitlements() {
      await wait();
      const f = failure();
      if (f) throw f;
      return info();
    },
    async getProducts(ids) {
      await wait();
      if (scenario === 'failing' || scenario === 'store_unavailable') throw failure();
      return ids.map((id) => ({ id, priceString: TEST_PRICES[id] || '$0.99 (test)', title: 'Quit Quest Premium (test)', period: id === PRODUCTS.PREMIUM_MONTHLY ? 'P1M' : null }));
    },
    async purchase(productId = PRODUCTS.PREMIUM_LIFETIME) {
      await wait();
      const f = failure();
      if (f) throw f;
      if (scenario === 'pending') {
        // Approve it a few seconds later, the way Ask to Buy would.
        setTimeout(() => {
          if (storage) storage.setItem(OWNED_KEY, productId);
          if (listener) listener(info());
        }, 4000);
        throw err(PURCHASE_ERRORS.PENDING);
      }
      if (storage) storage.setItem(OWNED_KEY, productId);
      return info();
    },
    async restore() {
      await wait();
      const f = failure();
      if (f) throw f;
      return info();
    },
    onUpdate(fn) {
      listener = fn;
    },
  };
}

/** Forget a mock purchase (the developer panel's "reset"). */
const resetDevMock = (storage) => storage && storage.removeItem(OWNED_KEY);

module.exports = { createDevMockAdapter, resetDevMock, SCENARIOS };
