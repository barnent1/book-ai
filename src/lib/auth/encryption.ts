import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto'
import { promisify } from 'util'

const scryptAsync = promisify(scrypt)

// Use environment variable for encryption key in production
const ENCRYPTION_PASSWORD = process.env.NEXTAUTH_SECRET || 'development-encryption-key'

/**
 * Encrypts an Anthropic API key for secure storage
 */
export async function encryptApiKey(apiKey: string): Promise<string> {
  if (!apiKey || apiKey.trim() === '') {
    throw new Error('API key cannot be empty')
  }

  try {
    // Generate a random salt
    const salt = randomBytes(16)
    
    // Derive key from password and salt
    const key = (await scryptAsync(ENCRYPTION_PASSWORD, salt, 32)) as Buffer
    
    // Generate random IV
    const iv = randomBytes(12)
    
    // Create cipher
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    
    // Encrypt the API key
    let encrypted = cipher.update(apiKey, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    
    // Get the authentication tag
    const tag = cipher.getAuthTag()
    
    // Combine salt, iv, tag, and encrypted data
    const result = salt.toString('hex') + ':' + iv.toString('hex') + ':' + tag.toString('hex') + ':' + encrypted
    
    return result
  } catch (error) {
    throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Decrypts an encrypted Anthropic API key
 */
export async function decryptApiKey(encryptedData: string): Promise<string> {
  if (!encryptedData || encryptedData.trim() === '') {
    throw new Error('Encrypted data cannot be empty')
  }

  try {
    // Split the encrypted data
    const parts = encryptedData.split(':')
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted data format')
    }

    const salt = Buffer.from(parts[0], 'hex')
    const iv = Buffer.from(parts[1], 'hex')
    const tag = Buffer.from(parts[2], 'hex')
    const encrypted = parts[3]

    // Derive the same key from password and salt
    const key = (await scryptAsync(ENCRYPTION_PASSWORD, salt, 32)) as Buffer

    // Create decipher
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)

    // Decrypt the data
    let decrypted = decipher.update(encrypted, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  } catch (error) {
    throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Validates Anthropic API key format
 */
export async function validateAnthropicApiKey(apiKey: string): Promise<boolean> {
  if (!apiKey || typeof apiKey !== 'string') {
    return false
  }

  // Anthropic API keys typically start with 'sk-ant-' followed by additional segments
  const anthropicKeyPattern = /^sk-ant-[a-zA-Z0-9_-]+$/
  return anthropicKeyPattern.test(apiKey)
}

/**
 * Validates Anthropic API key by making a test request
 * Note: In a real implementation, you might want to make a lightweight API call
 */
export async function validateAnthropicApiKeyActive(apiKey: string): Promise<boolean> {
  try {
    // For now, just validate the format
    // In production, you could make a test API call to Anthropic
    const isValidFormat = await validateAnthropicApiKey(apiKey)
    
    if (!isValidFormat) {
      return false
    }

    // TODO: Add actual Anthropic API validation call here
    // const response = await fetch('https://api.anthropic.com/v1/messages', {
    //   method: 'POST',
    //   headers: {
    //     'Authorization': `Bearer ${apiKey}`,
    //     'Content-Type': 'application/json'
    //   },
    //   body: JSON.stringify({
    //     model: 'claude-3-haiku-20240307',
    //     max_tokens: 1,
    //     messages: [{ role: 'user', content: 'test' }]
    //   })
    // })
    
    // return response.ok
    
    return true // For development, assume valid format means valid key
  } catch (error) {
    console.error('API key validation error:', error)
    return false
  }
}