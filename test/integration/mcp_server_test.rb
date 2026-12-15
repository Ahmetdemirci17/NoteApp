require "test_helper"

class McpServerTest < ActionDispatch::IntegrationTest
  setup do
    @user = User.create!(email: "mcp@example.com", password: "SuperSecret123", name: "MCP Tester")
    @password = "SuperSecret123"
    @key = VaultCryptoService.derive_key_bytes(@password, @user.kdf_salt)
    @raw_token, = McpToken.generate_for!(@user, name: "Test")

    enc = VaultCryptoService.encrypt_json(@key, { title: "Gizli Plan", body: "Pazartesi sunumu", tags: ["plan"], attachments: [] })
    @user.notes.create!(client_id: "note-1", encrypted_payload: enc[:encrypted_payload], iv: enc[:iv], updated_at_ms: 1000)
  end

  def mcp(payload, vault_key: Base64.strict_encode64(@key), token: @raw_token)
    headers = { "Authorization" => "Bearer #{token}", "Content-Type" => "application/json" }
    headers["X-Vault-Key"] = vault_key if vault_key
    post "/mcp", params: payload.to_json, headers: headers
    JSON.parse(response.body) if response.body.present?
  end

  test "rejects unknown MCP token" do
    res = mcp({ jsonrpc: "2.0", id: 1, method: "initialize" }, token: "bad")
    assert_response :unauthorized
    assert_equal(-32001, res.dig("error", "code"))
  end

  test "initialize and tools/list expose note tools" do
    res = mcp({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })
    assert_equal "vela-notes-mcp", res.dig("result", "serverInfo", "name")

    res = mcp({ jsonrpc: "2.0", id: 2, method: "tools/list" })
    names = res.dig("result", "tools").map { |t| t["name"] }
    assert_equal %w[list_notes read_note search_notes create_note update_note list_folders].sort, names.sort
  end

  test "reads, searches, creates and updates encrypted notes" do
    res = mcp({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "read_note", arguments: { note_id: "note-1" } } })
    body = JSON.parse(res.dig("result", "content", 0, "text"))
    assert_equal "Gizli Plan", body["title"]

    res = mcp({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "search_notes", arguments: { query: "sunum" } } })
    assert_equal 1, JSON.parse(res.dig("result", "content", 0, "text"))["count"]

    res = mcp({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "create_note", arguments: { title: "AI Notu", body: "Claude yazdı", tags: ["#ai"] } } })
    created = JSON.parse(res.dig("result", "content", 0, "text"))
    assert_equal "created", created["status"]

    stored = @user.notes.find_by!(client_id: created["id"])
    assert_not_includes stored.encrypted_payload, "Claude"
    assert_equal "Claude yazdı", VaultCryptoService.decrypt_json(@key, stored.encrypted_payload, stored.iv)["body"]
    assert stored.folder_client_id.present?, "Note created without folder_id should default to Genel"
    genel_folder = @user.folders.find_by!(client_id: stored.folder_client_id)
    assert_equal "Genel", VaultCryptoService.decrypt_json(@key, genel_folder.encrypted_payload, genel_folder.iv)["name"]

    res = mcp({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "update_note", arguments: { note_id: created["id"], body: "Güncellendi" } } })
    assert_equal "updated", JSON.parse(res.dig("result", "content", 0, "text"))["status"]
    stored.reload
    assert_equal "Güncellendi", VaultCryptoService.decrypt_json(@key, stored.encrypted_payload, stored.iv)["body"]
  end

  test "tool call without vault key returns tool error, not data" do
    res = mcp({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "list_notes", arguments: {} } }, vault_key: nil)
    assert_equal true, res.dig("result", "isError")
  end

  test "mcp token management api requires session and can revoke" do
    token, = @user.record_sign_in!(request: nil)
    headers = { "Authorization" => "Bearer #{token}" }

    post "/api/mcp_tokens", params: { name: "Claude" }, headers: headers, as: :json
    assert_response :created
    created = JSON.parse(response.body)
    assert created["token"].start_with?("vela_mcp_")

    delete "/api/mcp_tokens/#{created.dig('record', 'id')}", headers: headers
    assert_response :success
    assert_nil McpToken.authenticate(created["token"])
  end
end
