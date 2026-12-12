class EnhanceUsersAndCreateUserSessions < ActiveRecord::Migration[8.1]
  def change
    change_column_null :users, :password_digest, true

    add_column :users, :name, :string
    add_column :users, :avatar_url, :string
    add_column :users, :provider, :string, null: false, default: "email"
    add_column :users, :auth0_sub, :string
    add_column :users, :sign_in_count, :integer, null: false, default: 0
    add_column :users, :last_sign_in_at, :datetime
    add_index :users, :auth0_sub, unique: true, where: "auth0_sub IS NOT NULL"

    create_table :user_sessions, id: :string do |t|
      t.string :user_id, null: false
      t.string :token_jti, null: false
      t.string :ip_address
      t.string :user_agent
      t.datetime :last_active_at, null: false
      t.datetime :expires_at, null: false
      t.datetime :revoked_at
      t.timestamps
    end

    add_foreign_key :user_sessions, :users, column: :user_id, on_delete: :cascade
    add_index :user_sessions, :token_jti, unique: true
    add_index :user_sessions, [:user_id, :revoked_at]
  end
end
