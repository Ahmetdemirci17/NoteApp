require "securerandom"

class JwtService
  ALGORITHM = "HS256"
  TTL = 30.days

  class << self
    def secret
      ENV["JWT_SECRET"].presence || Rails.application.secret_key_base
    end

    def encode(user, jti: SecureRandom.uuid)
      now = Time.current.to_i
      payload = {
        sub: user.id,
        email: user.email,
        jti: jti,
        iat: now,
        exp: now + TTL.to_i
      }
      JWT.encode(payload, secret, ALGORITHM)
    end

    def decode(token)
      decoded = JWT.decode(token, secret, true, { algorithm: ALGORITHM })
      decoded.first
    rescue JWT::DecodeError, JWT::ExpiredSignature
      nil
    end
  end
end
