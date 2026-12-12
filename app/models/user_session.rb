class UserSession < ApplicationRecord
  belongs_to :user

  scope :active, -> { where(revoked_at: nil).where("expires_at > ?", Time.current) }

  def active?
    revoked_at.nil? && expires_at > Time.current
  end

  def revoke!
    update!(revoked_at: Time.current)
  end

  def as_api_json
    {
      id: id,
      ip_address: ip_address,
      user_agent: user_agent,
      last_active_at: last_active_at,
      expires_at: expires_at,
      created_at: created_at
    }
  end
end
