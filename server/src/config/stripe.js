const Stripe = require('stripe');
const config = require('./index');

// Single Stripe client instance, configured from validated env
const stripeClient = new Stripe(config.STRIPE_SECRET_KEY);

module.exports = { stripeClient };
