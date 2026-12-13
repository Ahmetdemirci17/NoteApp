require "test_helper"

class EncryptedVaultApiTest < ActionDispatch::IntegrationTest
  test "landing page is jargon-free and workspace + manifest render cleanly" do
    get "/"
    assert_response :success
    assert_includes response.body, "Düşüncelerin için sakin bir alan."
    assert_not_includes response.body, "VPS"
    assert_not_includes response.body, "PostgreSQL"
    assert_includes response.body, "/auth/google"

    get "/app"
    assert_response :success
    assert_includes response.body, "vela-root"

    get "/manifest.json"
    assert_response :success
    manifest = JSON.parse(response.body)
    assert_equal "Vela Notes", manifest["name"]
    assert_equal "/app", manifest["start_url"]
  end

  test "health endpoint confirms postgresql encrypted storage" do
    get "/api/health"
    assert_response :success
    body = JSON.parse(response.body)
    assert_equal "ok", body["status"]
    assert_equal "postgresql", body["database"]
    assert_equal true, body["encrypted_storage"]
  end

  test "auth0 google redirect handles unconfigured env gracefully and builds valid pkce url" do
    get "/auth/google"
    assert_redirected_to "/app?auth_error=auth0_not_configured"

    verifier, challenge = Auth0OauthService.generate_pkce
    assert verifier.present?
    assert challenge.present?
  end

  test "register enforces strong password rules and password_confirmation" do
    # Too short
    post "/api/auth/register",
      params: { name: "Test", email: "weak1@example.com", password: "Ab1", password_confirmation: "Ab1" },
      as: :json
    assert_response :unprocessable_entity

    # Missing uppercase
    post "/api/auth/register",
      params: { name: "Test", email: "weak2@example.com", password: "weakpassword1", password_confirmation: "weakpassword1" },
      as: :json
    assert_response :unprocessable_entity
    assert_includes JSON.parse(response.body)["error"], "büyük harf"

    # Missing digit
    post "/api/auth/register",
      params: { name: "Test", email: "weak3@example.com", password: "WeakPassword", password_confirmation: "WeakPassword" },
      as: :json
    assert_response :unprocessable_entity
    assert_includes JSON.parse(response.body)["error"], "rakam"

    # Mismatched confirmation
    post "/api/auth/register",
      params: { name: "Test", email: "weak4@example.com", password: "StrongPass1", password_confirmation: "Different1" },
      as: :json
    assert_response :unprocessable_entity
    assert_includes JSON.parse(response.body)["error"], "eşleşmiyor"
  end

  test "register, user_sessions tracking, encrypted sync, permanent trash delete, and logout revocation in PostgreSQL" do
    post "/api/auth/register",
      params: { name: "Ahmet Yılmaz", email: "ahmet@example.com", password: "SuperSecret123", password_confirmation: "SuperSecret123" },
      as: :json
    assert_response :created
    auth = JSON.parse(response.body)
    token = auth["token"]
    assert token.present?
    assert_equal "Ahmet Yılmaz", auth.dig("user", "name")
    assert_equal 1, auth.dig("user", "sign_in_count")

    user = User.find_by!(email: "ahmet@example.com")
    assert user.password_digest.present?
    assert_equal 1, user.user_sessions.active.count

    headers = { "Authorization" => "Bearer #{token}" }

    # Active sessions endpoint returns tracked PostgreSQL session
    get "/api/auth/sessions", headers: headers
    assert_response :success
    sessions_body = JSON.parse(response.body)
    assert_equal 1, sessions_body["sessions"].size

    # Push encrypted folder & notes (one active, two trashed)
    post "/api/sync/push",
      params: {
        folders: [
          {
            id: "folder-uuid-1",
            encrypted_payload: "aes-gcm-cipher-folder-v1",
            iv: "random-iv-folder-1",
            updated_at: 1000,
            deleted_at: nil
          }
        ],
        notes: [
          {
            id: "note-uuid-1",
            folder_id: "folder-uuid-1",
            encrypted_payload: "aes-gcm-cipher-note-v2",
            iv: "random-iv-note-2",
            is_pinned: true,
            updated_at: 2000,
            deleted_at: nil
          },
          {
            id: "note-trash-1",
            folder_id: nil,
            encrypted_payload: "aes-gcm-cipher-trash-1",
            iv: "random-iv-trash-1",
            is_pinned: false,
            updated_at: 2100,
            deleted_at: 2100
          },
          {
            id: "note-trash-2",
            folder_id: nil,
            encrypted_payload: "aes-gcm-cipher-trash-2",
            iv: "random-iv-trash-2",
            is_pinned: false,
            updated_at: 2200,
            deleted_at: 2200
          }
        ]
      },
      headers: headers,
      as: :json
    assert_response :success

    # Cannot permanently delete an active (non-trashed) note
    delete "/api/notes/note-uuid-1", headers: headers
    assert_response :unprocessable_entity
    assert user.notes.exists?(client_id: "note-uuid-1")

    # Permanently delete a single trashed note
    delete "/api/notes/note-trash-1", headers: headers
    assert_response :success
    assert_not user.notes.exists?(client_id: "note-trash-1")

    # Empty remaining trash while preserving active note
    delete "/api/trash", headers: headers
    assert_response :success
    assert_equal 1, JSON.parse(response.body)["deleted_count"]
    assert_not user.notes.exists?(client_id: "note-trash-2")
    assert user.notes.exists?(client_id: "note-uuid-1")

    # Pull changes
    get "/api/sync", params: { since: 0 }, headers: headers
    assert_response :success
    pulled = JSON.parse(response.body)
    assert_equal 1, pulled["notes"].size
    assert_equal "aes-gcm-cipher-note-v2", pulled["notes"].first["encrypted_payload"]

    # Logout revokes session in PostgreSQL
    post "/api/auth/logout", headers: headers
    assert_response :success
    assert_equal 0, user.user_sessions.active.count

    # Revoked token is rejected
    get "/api/auth/me", headers: headers
    assert_response :unauthorized
  end
end
