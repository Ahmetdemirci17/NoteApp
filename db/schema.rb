# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_10_000003) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "folders", force: :cascade do |t|
    t.string "user_id", null: false
    t.string "client_id", null: false
    t.text "encrypted_payload", null: false
    t.string "iv", null: false
    t.bigint "updated_at_ms", null: false
    t.bigint "deleted_at_ms"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "client_id"], name: "index_folders_on_user_id_and_client_id", unique: true
    t.index ["user_id", "updated_at_ms"], name: "index_folders_on_user_id_and_updated_at_ms"
  end

  create_table "mcp_tokens", id: :string, force: :cascade do |t|
    t.string "user_id", null: false
    t.string "name", null: false
    t.string "token_digest", null: false
    t.string "token_prefix", null: false
    t.datetime "last_used_at"
    t.datetime "revoked_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token_digest"], name: "index_mcp_tokens_on_token_digest", unique: true
    t.index ["user_id", "revoked_at"], name: "index_mcp_tokens_on_user_id_and_revoked_at"
  end

  create_table "notes", force: :cascade do |t|
    t.string "user_id", null: false
    t.string "client_id", null: false
    t.string "folder_client_id"
    t.text "encrypted_payload", null: false
    t.string "iv", null: false
    t.boolean "is_pinned", default: false, null: false
    t.bigint "updated_at_ms", null: false
    t.bigint "deleted_at_ms"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["user_id", "client_id"], name: "index_notes_on_user_id_and_client_id", unique: true
    t.index ["user_id", "updated_at_ms"], name: "index_notes_on_user_id_and_updated_at_ms"
  end

  create_table "user_sessions", id: :string, force: :cascade do |t|
    t.string "user_id", null: false
    t.string "token_jti", null: false
    t.string "ip_address"
    t.string "user_agent"
    t.datetime "last_active_at", null: false
    t.datetime "expires_at", null: false
    t.datetime "revoked_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token_jti"], name: "index_user_sessions_on_token_jti", unique: true
    t.index ["user_id", "revoked_at"], name: "index_user_sessions_on_user_id_and_revoked_at"
  end

  create_table "users", id: :string, force: :cascade do |t|
    t.string "email", null: false
    t.string "password_digest"
    t.string "kdf_salt", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "name"
    t.string "avatar_url"
    t.string "provider", default: "email", null: false
    t.string "auth0_sub"
    t.integer "sign_in_count", default: 0, null: false
    t.datetime "last_sign_in_at"
    t.index ["auth0_sub"], name: "index_users_on_auth0_sub", unique: true, where: "(auth0_sub IS NOT NULL)"
    t.index ["email"], name: "index_users_on_email", unique: true
  end

  add_foreign_key "folders", "users", on_delete: :cascade
  add_foreign_key "mcp_tokens", "users", on_delete: :cascade
  add_foreign_key "notes", "users", on_delete: :cascade
  add_foreign_key "user_sessions", "users", on_delete: :cascade
end
