const { OAuth2Client } = require('google-auth-library');
const { supabase } = require('../config/supabase');
const jwt = require('jsonwebtoken');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const generateJWT = (user) => {
  return jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET || 'your_jwt_secret',
    { expiresIn: '7d' }
  );
};

const verifyGoogleToken = async (token) => {
  try {
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    return ticket.getPayload();
  } catch (error) {
    console.error('Error verifying Google token:', error);
    throw new Error('Invalid Google token');
  }
};

const findOrCreateUser = async (googleUser) => {
  // Check if user exists
  const { data: existingUser, error: findError } = await supabase
    .from('users')
    .select('*')
    .eq('email', googleUser.email)
    .single();

  if (findError && findError.code !== 'PGRST116') { // PGRST116 is "no rows returned"
    throw findError;
  }

  if (existingUser) {
    return existingUser;
  }

  // Create new user if not exists
  const { data: newUser, error: createError } = await supabase
    .from('users')
    .insert([
      {
        email: googleUser.email,
        name: googleUser.name,
        avatar_url: googleUser.picture,
      },
    ])
    .select()
    .single();

  if (createError) {
    throw createError;
  }

  return newUser;
};

const authenticateWithGoogle = async (token) => {
  try {
    // Verify Google token
    const googleUser = await verifyGoogleToken(token);
    
    // Find or create user in database
    const user = await findOrCreateUser(googleUser);
    
    // Generate JWT token
    const jwtToken = generateJWT(user);
    
    return {
      success: true,
      token: jwtToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
      },
    };
  } catch (error) {
    console.error('Authentication error:', error);
    throw new Error('Authentication failed');
  }
};

const getCurrentUser = async (userId) => {
  const { data: user, error } = await supabase
    .from('users')
    .select('id, email, name, avatar_url, created_at')
    .eq('id', userId)
    .single();

  if (error) {
    throw error;
  }

  return user;
};

module.exports = {
  authenticateWithGoogle,
  getCurrentUser,
};
