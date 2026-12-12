class McpController < ActionController::API
  def handle
    raw_token = request.headers["Authorization"].to_s.sub(/\ABearer\s+/i, "").strip
    mcp_token = McpToken.authenticate(raw_token)
    unless mcp_token
      return render json: {
        jsonrpc: "2.0",
        id: nil,
        error: { code: -32001, message: "Unauthorized MCP token" }
      }, status: :unauthorized
    end

    payload = JSON.parse(request.raw_post)
    key_bytes = resolve_vault_key(mcp_token.user)
    service = McpServerService.new(user: mcp_token.user, key_bytes: key_bytes)

    if payload.is_a?(Array)
      responses = payload.filter_map { |req| service.handle(req) }
      render json: responses, status: :ok
    else
      response = service.handle(payload)
      if response.nil?
        head :accepted
      else
        render json: response, status: :ok
      end
    end
  rescue JSON::ParserError
    render json: {
      jsonrpc: "2.0",
      id: nil,
      error: { code: -32700, message: "Parse error" }
    }, status: :bad_request
  end

  private

  def resolve_vault_key(user)
    if request.headers["X-Vault-Key"].present?
      VaultCryptoService.decode_key_base64(request.headers["X-Vault-Key"])
    elsif request.headers["X-Vault-Password"].present?
      VaultCryptoService.derive_key_bytes(request.headers["X-Vault-Password"], user.kdf_salt)
    end
  rescue VaultCryptoService::DecryptionError
    nil
  end
end
