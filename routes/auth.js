const express = require('express');
const router = express.Router();
const { authenticateWithGoogle, getCurrentUser } = require('../services/authService');
const auth = require('../middleware/auth');

// Google OAuth login/signup
router.post('/google', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Google token is required',
      });
    }

    const result = await authenticateWithGoogle(token);
    res.json(result);
  } catch (error) {
    console.error('Google auth error:', error);
    res.status(401).json({
      success: false,
      error: 'Authentication failed',
      details: error.message,
    });
  }
});

// Get current user
router.get('/me', auth, async (req, res) => {
  try {
    const user = await getCurrentUser(req.user.userId);
    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user information',
    });
  }
});

module.exports = router;
