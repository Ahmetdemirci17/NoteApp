require "openssl"
require "base64"
require "json"

# Byte-for-byte compatible with browser Web Crypto API:
# PBKDF2-SHA256 (310,000 iterations) -> AES-256-GCM (96-bit IV, 128-bit auth tag appended to ciphertext)
class VaultCryptoService
  PBKDF2_ITERATIONS = 310_000
  KEY_LENGTH = 32
  IV_LENGTH = 12
  TAG_LENGTH = 16

  class DecryptionError < StandardError; end

  class << self
    def derive_key_bytes(password, salt_base64)
      salt = Base64.strict_decode64(salt_base64)
      OpenSSL::KDF.pbkdf2_hmac(
        password,
        salt: salt,
        iterations: PBKDF2_ITERATIONS,
        length: KEY_LENGTH,
        hash: "sha256"
      )
    end

    def decode_key_base64(key_base64)
      raw = Base64.strict_decode64(key_base64.to_s.strip)
      raise DecryptionError, "Geçersiz kasa anahtarı uzunluğu" unless raw.bytesize == KEY_LENGTH

      raw
    rescue ArgumentError
      raise DecryptionError, "Geçersiz kasa anahtarı formatı"
    end

    def encrypt_json(key_bytes, data)
      cipher = OpenSSL::Cipher.new("aes-256-gcm")
      cipher.encrypt
      iv = OpenSSL::Random.random_bytes(IV_LENGTH)
      cipher.key = key_bytes
      cipher.iv = iv
      cipher.auth_data = ""

      plaintext = JSON.generate(data).encode("UTF-8")
      ciphertext = cipher.update(plaintext) + cipher.final
      tag = cipher.auth_tag(TAG_LENGTH)

      {
        encrypted_payload: Base64.strict_encode64(ciphertext + tag),
        iv: Base64.strict_encode64(iv)
      }
    end

    def decrypt_json(key_bytes, encrypted_payload_b64, iv_b64)
      raw = Base64.strict_decode64(encrypted_payload_b64)
      iv = Base64.strict_decode64(iv_b64)
      raise DecryptionError, "Şifreli veri bozuk" if raw.bytesize <= TAG_LENGTH || iv.bytesize != IV_LENGTH

      ciphertext = raw.byteslice(0, raw.bytesize - TAG_LENGTH)
      tag = raw.byteslice(raw.bytesize - TAG_LENGTH, TAG_LENGTH)

      decipher = OpenSSL::Cipher.new("aes-256-gcm")
      decipher.decrypt
      decipher.key = key_bytes
      decipher.iv = iv
      decipher.auth_tag = tag
      decipher.auth_data = ""

      plaintext = decipher.update(ciphertext) + decipher.final
      JSON.parse(plaintext.force_encoding("UTF-8"))
    rescue OpenSSL::Cipher::CipherError, ArgumentError, JSON::ParserError => e
      raise DecryptionError, "Şifre çözülemedi: #{e.message}"
    end
  end
end
