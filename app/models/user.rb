require "securerandom"

class User < ApplicationRecord
  has_secure_password validations: false

  has_many :user_sessions, dependent: :destroy
  has_many :mcp_tokens, dependent: :destroy
  has_many :folders, dependent: :destroy
  has_many :notes, dependent: :destroy

  before_validation :assign_defaults, on: :create
  before_validation :normalize_email

  validates :id, presence: true
  validates :email, presence: true, uniqueness: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :kdf_salt, presence: true
  validates :provider, presence: true
  validates :password, presence: true, length: { minimum: 8 }, if: :password_required?

  def record_sign_in!(request:)
    increment!(:sign_in_count)
    update!(last_sign_in_at: Time.current)

    jti = SecureRandom.uuid
    session_record = user_sessions.create!(
      id: SecureRandom.uuid,
      token_jti: jti,
      ip_address: request&.remote_ip,
      user_agent: request&.user_agent.to_s.truncate(250),
      last_active_at: Time.current,
      expires_at: JwtService::TTL.from_now
    )

    token = JwtService.encode(self, jti: jti)
    [token, session_record]
  end

  private

  def password_required?
    provider == "email" && (new_record? || password.present?)
  end

  def assign_defaults
    self.id ||= SecureRandom.uuid
    self.kdf_salt ||= SecureRandom.base64(16)
    self.provider = "email" if provider.blank?
    self.name = email.to_s.split("@").first if name.blank? && email.present?
  end

  def normalize_email
    self.email = email.to_s.strip.downcase
  end
end
