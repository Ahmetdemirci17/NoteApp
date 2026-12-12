require "securerandom"
require "digest"

class McpToken < ApplicationRecord
  belongs_to :user

  scope :active, -> { where(revoked_at: nil) }

  validates :name, presence: true
  validates :token_digest, presence: true, uniqueness: true

  def self.generate_for!(user, name: "AI Assistant")
    raw_token = "vela_mcp_#{SecureRandom.hex(24)}"
    record = user.mcp_tokens.create!(
      id: SecureRandom.uuid,
      name: name,
      token_digest: Digest::SHA256.hexdigest(raw_token),
      token_prefix: raw_token[0, 16]
    )
    [raw_token, record]
  end

  def self.authenticate(raw_token)
    return nil if raw_token.blank?

    digest = Digest::SHA256.hexdigest(raw_token.to_s.strip)
    token = active.includes(:user).find_by(token_digest: digest)
    token&.update_column(:last_used_at, Time.current)
    token
  end

  def revoke!
    update!(revoked_at: Time.current)
  end

  def as_api_json
    {
      id: id,
      name: name,
      prefix: token_prefix,
      last_used_at: last_used_at,
      created_at: created_at
    }
  end
end
