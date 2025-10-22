const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const paymentService = require('../services/paymentService');

// Create payment intent for purchasing music
router.post('/create-payment-intent', auth, async (req, res) => {
  try {
    const { musicId, amount, currency } = req.body;
    const userId = req.user.id;

    if (!musicId) {
      return res.status(400).json({
        success: false,
        error: 'musicId is required'
      });
    }

    const result = await paymentService.createPaymentIntent(userId, musicId, amount, currency);
    
    res.status(200).json({
      success: true,
      data: {
        clientSecret: result.clientSecret,
        paymentIntentId: result.paymentIntentId,
        purchaseId: result.purchaseId
      }
    });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create payment intent',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Handle Stripe webhook
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  
  try {
    await paymentService.handleWebhook(sig, req.body);
    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get user's purchased music
router.get('/my-purchases', auth, async (req, res) => {
  try {
    const purchases = await paymentService.getUserPurchases(req.user.id);
    
    res.status(200).json({
      success: true,
      data: purchases
    });
  } catch (error) {
    console.error('Error fetching purchases:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch purchases',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Check if user has purchased a specific music
router.get('/check-purchase/:musicId', auth, async (req, res) => {
  try {
    const { musicId } = req.params;
    const hasPurchased = await paymentService.hasPurchasedMusic(req.user.id, musicId);
    
    res.status(200).json({
      success: true,
      data: { hasPurchased }
    });
  } catch (error) {
    console.error('Error checking purchase status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check purchase status',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

module.exports = router;
