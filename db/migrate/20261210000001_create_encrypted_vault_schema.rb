class CreateEncryptedVaultSchema < ActiveRecord::Migration[8.1]
  def change
    create_table :users, id: :string do |t|
      t.string :email, null: false
      t.string :password_digest, null: false
      t.string :kdf_salt, null: false
      t.timestamps
    end
    add_index :users, :email, unique: true

    create_table :folders do |t|
      t.string :user_id, null: false
      t.string :client_id, null: false
      t.text :encrypted_payload, null: false
      t.string :iv, null: false
      t.bigint :updated_at_ms, null: false
      t.bigint :deleted_at_ms
      t.timestamps
    end
    add_foreign_key :folders, :users, column: :user_id, on_delete: :cascade
    add_index :folders, [:user_id, :client_id], unique: true
    add_index :folders, [:user_id, :updated_at_ms]

    create_table :notes do |t|
      t.string :user_id, null: false
      t.string :client_id, null: false
      t.string :folder_client_id
      t.text :encrypted_payload, null: false
      t.string :iv, null: false
      t.boolean :is_pinned, null: false, default: false
      t.bigint :updated_at_ms, null: false
      t.bigint :deleted_at_ms
      t.timestamps
    end
    add_foreign_key :notes, :users, column: :user_id, on_delete: :cascade
    add_index :notes, [:user_id, :client_id], unique: true
    add_index :notes, [:user_id, :updated_at_ms]
  end
end
