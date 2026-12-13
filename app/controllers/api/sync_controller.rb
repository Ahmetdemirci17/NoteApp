module Api
  class SyncController < BaseController
    before_action :require_auth!

    def pull
      since = params[:since].to_i

      folders = current_user.folders
        .where("updated_at_ms > ?", since)
        .order(updated_at_ms: :asc)
        .map(&:as_sync_json)

      notes = current_user.notes
        .where("updated_at_ms > ?", since)
        .order(updated_at_ms: :asc)
        .map(&:as_sync_json)

      render json: {
        folders: folders,
        notes: notes,
        server_time: now_ms
      }, status: :ok
    end

    def push
      folders_param = params[:folders].is_a?(Array) ? params[:folders] : []
      notes_param = params[:notes].is_a?(Array) ? params[:notes] : []

      accepted_folders = 0
      accepted_notes = 0

      ActiveRecord::Base.transaction do
        folders_param.each do |item|
          unless valid_cipher_item?(item)
            render json: { error: "Geçersiz şifreli klasör verisi" }, status: :unprocessable_entity
            raise ActiveRecord::Rollback
          end

          folder = current_user.folders.find_or_initialize_by(client_id: item[:id])
          if folder.new_record? || item[:updated_at].to_i >= folder.updated_at_ms
            folder.assign_attributes(
              encrypted_payload: item[:encrypted_payload],
              iv: item[:iv],
              updated_at_ms: item[:updated_at].to_i,
              deleted_at_ms: item[:deleted_at].present? ? item[:deleted_at].to_i : nil
            )
            folder.save!
          end
          accepted_folders += 1
        end

        notes_param.each do |item|
          unless valid_cipher_item?(item)
            render json: { error: "Geçersiz şifreli not verisi" }, status: :unprocessable_entity
            raise ActiveRecord::Rollback
          end

          note = current_user.notes.find_or_initialize_by(client_id: item[:id])
          if note.new_record? || item[:updated_at].to_i >= note.updated_at_ms
            note.assign_attributes(
              folder_client_id: item[:folder_id].presence,
              encrypted_payload: item[:encrypted_payload],
              iv: item[:iv],
              is_pinned: ActiveModel::Type::Boolean.new.cast(item[:is_pinned]) || false,
              updated_at_ms: item[:updated_at].to_i,
              deleted_at_ms: item[:deleted_at].present? ? item[:deleted_at].to_i : nil
            )
            note.save!
          end
          accepted_notes += 1
        end
      end

      return if performed?

      render json: {
        synced_at: now_ms,
        accepted_folders: accepted_folders,
        accepted_notes: accepted_notes
      }, status: :ok
    end

    def destroy_note
      note = current_user.notes.find_by(client_id: params[:id].to_s)
      return render json: { error: "Not bulunamadı" }, status: :not_found unless note

      if note.deleted_at_ms.nil?
        return render json: { error: "Kalıcı silme için not önce çöp kutusunda olmalıdır" }, status: :unprocessable_entity
      end

      note.destroy!
      render json: { status: "permanently_deleted", id: params[:id].to_s }, status: :ok
    end

    def empty_trash
      deleted_count = current_user.notes.where.not(deleted_at_ms: nil).delete_all
      render json: { status: "trash_emptied", deleted_count: deleted_count }, status: :ok
    end

    private

    def valid_cipher_item?(item)
      item.respond_to?(:[]) &&
        item[:id].is_a?(String) && item[:id].present? &&
        item[:encrypted_payload].is_a?(String) && item[:encrypted_payload].present? &&
        item[:iv].is_a?(String) && item[:iv].present? &&
        item[:updated_at].present?
    end
  end
end
