const Stripe = require('stripe');
const { supabase } = require('../config/supabase');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Create a payment intent for purchasing music
const createPaymentIntent = async (userId, musicId, amount, currency = 'usd') => {
  try {
    // Check if music exists and is purchasable
    const { data: music, error: musicError } = await supabase
      .from('generated_music')
      .select('id, user_id, is_purchasable, price, currency')
      .eq('id', musicId)
      .single();

    if (musicError || !music) {
      throw new Error('Music not found');
    }

    if (!music.is_purchasable) {
      throw new Error('This music is not available for purchase');
    }

    // Check if user already purchased this music
    const { data: existingPurchase, error: purchaseError } = await supabase
      .from('purchases')
      .select('id')
      .eq('user_id', userId)
      .eq('music_id', musicId)
      .eq('status', 'succeeded')
      .single();

    if (purchaseError && purchaseError.code !== 'PGRST116') {
      throw purchaseError;
    }

    if (existingPurchase) {
      throw new Error('You have already purchased this music');
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount || music.price,
      currency: currency.toLowerCase() || music.currency,
      metadata: {
        userId,
        musicId,
        type: 'music_purchase'
      },
      description: `Purchase of music ${musicId} by user ${userId}`
    });

    // Save to database
    const { data: purchase, error: dbError } = await supabase
      .from('purchases')
      .insert([
        {
          user_id: userId,
          music_id: musicId,
          amount: paymentIntent.amount,
          currency: paymentIntent.currency,
          payment_intent_id: paymentIntent.id,
          status: paymentIntent.status
        }
      ])
      .select()
      .single();

    if (dbError) throw dbError;

    return {
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      purchaseId: purchase.id
    };
  } catch (error) {
    console.error('Error creating payment intent:', error);
    throw error;
  }
};

// Handle Stripe webhook events
const handleWebhook = async (signature, payload) => {
  try {
    const event = stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        await handlePaymentIntentSucceeded(paymentIntent);
        break;
      case 'payment_intent.payment_failed':
        const failedPaymentIntent = event.data.object;
        await handlePaymentIntentFailed(failedPaymentIntent);
        break;
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return { success: true };
  } catch (error) {
    console.error('Webhook error:', error);
    throw error;
  }
};

// Handle successful payment
const handlePaymentIntentSucceeded = async (paymentIntent) => {
  const { id: paymentIntentId, metadata } = paymentIntent;
  
  // Update purchase status in database
  const { data: purchase, error } = await supabase
    .from('purchases')
    .update({
      status: 'succeeded',
      updated_at: new Date().toISOString()
    })
    .eq('payment_intent_id', paymentIntentId)
    .select()
    .single();

  if (error) throw error;
  return purchase;
};

// Handle failed payment
const handlePaymentIntentFailed = async (paymentIntent) => {
  const { id: paymentIntentId } = paymentIntent;
  
  // Update purchase status in database
  const { data: purchase, error } = await supabase
    .from('purchases')
    .update({
      status: 'failed',
      updated_at: new Date().toISOString()
    })
    .eq('payment_intent_id', paymentIntentId)
    .select()
    .single();

  if (error) throw error;
  return purchase;
};

// Check if user has purchased a music
const hasPurchasedMusic = async (userId, musicId) => {
  const { data, error } = await supabase
    .from('purchases')
    .select('id')
    .eq('user_id', userId)
    .eq('music_id', musicId)
    .eq('status', 'succeeded')
    .single();

  if (error && error.code !== 'PGRST116') {
    throw error;
  }

  return !!data;
};

// Get user's purchased music
const getUserPurchases = async (userId) => {
  const { data, error } = await supabase
    .from('purchases')
    .select(`
      id,
      amount,
      currency,
      status,
      created_at,
      music:music_id (
        id,
        prompt,
        duration,
        audio_url,
        created_at
      )
    `)
    .eq('user_id', userId)
    .eq('status', 'succeeded')
    .order('created_at', { ascending: false });

  if (error) throw error;
  
  return data.map(purchase => ({
    id: purchase.id,
    amount: purchase.amount,
    currency: purchase.currency,
    purchased_at: purchase.created_at,
    ...purchase.music
  }));
};

module.exports = {
  createPaymentIntent,
  handleWebhook,
  hasPurchasedMusic,
  getUserPurchases
};
