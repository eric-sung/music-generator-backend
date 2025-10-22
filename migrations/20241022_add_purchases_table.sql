-- Create purchases table
CREATE TABLE IF NOT EXISTS purchases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  music_id UUID NOT NULL REFERENCES generated_music(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL, -- Amount in smallest currency unit (e.g., cents)
  currency VARCHAR(3) DEFAULT 'usd',
  payment_intent_id TEXT NOT NULL,
  status VARCHAR(50) NOT NULL, -- 'succeeded', 'processing', 'failed'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, music_id) -- A user can only purchase a music once
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS purchases_user_id_idx ON purchases(user_id);
CREATE INDEX IF NOT EXISTS purchases_music_id_idx ON purchases(music_id);
CREATE INDEX IF NOT EXISTS purchases_payment_intent_id_idx ON purchases(payment_intent_id);

-- Add a column to track if music is purchasable
ALTER TABLE generated_music 
ADD COLUMN IF NOT EXISTS is_purchasable BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS price INTEGER, -- Price in smallest currency unit (e.g., cents)
ADD COLUMN IF NOT EXISTS currency VARCHAR(3) DEFAULT 'usd';
