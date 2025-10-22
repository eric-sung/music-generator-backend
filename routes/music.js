const express = require('express');
const router = express.Router();
const { supabase } = require('../config/supabase');
const auth = require('../middleware/auth');

// Generate music (protected route)
router.post('/generate', auth, async (req, res) => {
  try {
    const { prompt, duration = 30 } = req.body;
    const userId = req.user.id;
    
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    // Call Suno API
    const response = await axios.post(
      `${process.env.SUNO_BASE_URL}/generate`,
      { prompt, duration },
      {
        headers: {
          'Authorization': `Bearer ${process.env.SUNO_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    // Save to Supabase with user_id
    const { data, error: dbError } = await supabase
      .from('generated_music')
      .insert([
        { 
          user_id: userId,
          prompt,
          duration,
          audio_url: response.data.audio_url,
          status: 'completed',
          is_public: false
        }
      ])
      .select();

    if (dbError) throw dbError;

    res.status(201).json({
      success: true,
      data: {
        id: data[0].id,
        audio_url: response.data.audio_url,
        prompt,
        duration
      }
    });
  } catch (error) {
    console.error('Error generating music:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate music',
      details: error.message
    });
  }
});

// Get user's generated music (protected route)
router.get('/my-music', auth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('generated_music')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error fetching user music:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user music',
      details: error.message
    });
  }
});

// Add to favorites (protected route)
router.post('/:musicId/favorite', auth, async (req, res) => {
  try {
    const { musicId } = req.params;
    const userId = req.user.id;

    // Check if music exists
    const { data: music, error: musicError } = await supabase
      .from('generated_music')
      .select('id')
      .eq('id', musicId)
      .single();

    if (musicError || !music) {
      return res.status(404).json({
        success: false,
        error: 'Music not found'
      });
    }

    // Check if already favorited
    const { data: existingFavorite, error: checkError } = await supabase
      .from('user_favorites')
      .select('id')
      .eq('user_id', userId)
      .eq('music_id', musicId);

    if (checkError) throw checkError;

    if (existingFavorite && existingFavorite.length > 0) {
      return res.status(200).json({
        success: true,
        message: 'Music already in favorites'
      });
    }

    // Add to favorites
    const { error: favoriteError } = await supabase
      .from('user_favorites')
      .insert([
        { 
          user_id: userId,
          music_id: musicId
        }
      ]);

    if (favoriteError) throw favoriteError;

    res.status(201).json({
      success: true,
      message: 'Added to favorites'
    });
  } catch (error) {
    console.error('Error adding to favorites:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add to favorites',
      details: error.message
    });
  }
});

// Get user's favorite music (protected route)
router.get('/favorites', auth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('user_favorites')
      .select(`
        id,
        created_at,
        music:generated_music (
          id,
          prompt,
          duration,
          audio_url,
          created_at
        )
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Flatten the response
    const favorites = data.map(item => ({
      id: item.id,
      ...item.music,
      favorited_at: item.created_at
    }));

    res.status(200).json({
      success: true,
      data: favorites
    });
  } catch (error) {
    console.error('Error fetching favorites:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch favorites',
      details: error.message
    });
  }
});

// Remove from favorites (protected route)
router.delete('/:musicId/favorite', auth, async (req, res) => {
  try {
    const { musicId } = req.params;
    const userId = req.user.id;

    const { error } = await supabase
      .from('user_favorites')
      .delete()
      .eq('user_id', userId)
      .eq('music_id', musicId);

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Removed from favorites'
    });
  } catch (error) {
    console.error('Error removing from favorites:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to remove from favorites',
      details: error.message
    });
  }
});

module.exports = router;
