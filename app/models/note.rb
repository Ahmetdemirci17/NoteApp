class Note < ApplicationRecord
  belongs_to :user

  validates :client_id, presence: true
  validates :encrypted_payload, presence: true
  validates :iv, presence: true
  validates :updated_at_ms, presence: true, numericality: { only_integer: true }

  def as_sync_json
    {
      id: client_id,
      folder_id: folder_client_id,
      encrypted_payload: encrypted_payload,
      iv: iv,
      is_pinned: is_pinned,
      updated_at: updated_at_ms,
      deleted_at: deleted_at_ms
    }
  end
end
