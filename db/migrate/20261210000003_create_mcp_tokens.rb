class CreateMcpTokens < ActiveRecord::Migration[8.1]
  def change
    create_table :mcp_tokens, id: :string do |t|
      t.string :user_id, null: false
      t.string :name, null: false
      t.string :token_digest, null: false
      t.string :token_prefix, null: false
      t.datetime :last_used_at
      t.datetime :revoked_at
      t.timestamps
    end

    add_foreign_key :mcp_tokens, :users, column: :user_id, on_delete: :cascade
    add_index :mcp_tokens, :token_digest, unique: true
    add_index :mcp_tokens, [:user_id, :revoked_at]
  end
end
