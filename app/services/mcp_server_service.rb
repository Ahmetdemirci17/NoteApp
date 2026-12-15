require "securerandom"
require "json"

class McpServerService
  PROTOCOL_VERSION = "2024-11-05"

  TOOLS = [
    {
      name: "list_notes",
      description: "List decrypted notes from the user's encrypted Vela Notes vault.",
      inputSchema: {
        type: "object",
        properties: {
          folder_id: { type: "string", description: "Optional folder ID filter" },
          tag: { type: "string", description: "Optional tag filter (without #)" },
          limit: { type: "integer", description: "Max notes to return (default 30)" }
        }
      }
    },
    {
      name: "read_note",
      description: "Read the full decrypted content (title, markdown body, tags, attachments list) of a specific note by ID.",
      inputSchema: {
        type: "object",
        properties: {
          note_id: { type: "string", description: "The note client_id UUID" }
        },
        required: ["note_id"]
      }
    },
    {
      name: "search_notes",
      description: "Full-text search across decrypted note titles, bodies, and tags.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search keyword or phrase" }
        },
        required: ["query"]
      }
    },
    {
      name: "create_note",
      description: "Create a new note and save it AES-256-GCM encrypted in the user's Vela Notes vault.",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string", description: "Note title" },
          body: { type: "string", description: "Markdown note body" },
          tags: { type: "array", items: { type: "string" }, description: "Optional list of tags" },
          folder_id: { type: "string", description: "Optional folder ID" },
          is_pinned: { type: "boolean", description: "Pin this note" }
        },
        required: ["title", "body"]
      }
    },
    {
      name: "update_note",
      description: "Update an existing note and re-encrypt it with a fresh AES-256-GCM IV.",
      inputSchema: {
        type: "object",
        properties: {
          note_id: { type: "string", description: "The note client_id UUID" },
          title: { type: "string", description: "Updated title" },
          body: { type: "string", description: "Updated Markdown body" },
          tags: { type: "array", items: { type: "string" }, description: "Updated tags" },
          folder_id: { type: "string", description: "Updated folder ID" },
          is_pinned: { type: "boolean", description: "Updated pin status" }
        },
        required: ["note_id"]
      }
    },
    {
      name: "list_folders",
      description: "List all decrypted folders in the user's Vela Notes vault.",
      inputSchema: {
        type: "object",
        properties: {}
      }
    }
  ].freeze

  def initialize(user:, key_bytes:)
    @user = user
    @key_bytes = key_bytes
  end

  def handle(request)
    id = request["id"]
    method_name = request["method"].to_s
    params = request["params"].is_a?(Hash) ? request["params"] : {}

    case method_name
    when "initialize"
      ok(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: "vela-notes-mcp", version: "1.0.0" }
      })
    when "notifications/initialized"
      nil
    when "ping"
      ok(id, {})
    when "tools/list"
      ok(id, { tools: TOOLS })
    when "tools/call"
      handle_tool_call(id, params)
    else
      err(id, -32601, "Method not found: #{method_name}")
    end
  end

  private

  def handle_tool_call(id, params)
    tool_name = params["name"].to_s
    args = params["arguments"].is_a?(Hash) ? params["arguments"] : {}

    unless @key_bytes
      return ok(id, {
        isError: true,
        content: [{ type: "text", text: "Vault encryption key missing. Provide X-Vault-Key or VELA_VAULT_KEY header/env." }]
      })
    end

    result = case tool_name
    when "list_notes" then tool_list_notes(args)
    when "read_note" then tool_read_note(args)
    when "search_notes" then tool_search_notes(args)
    when "create_note" then tool_create_note(args)
    when "update_note" then tool_update_note(args)
    when "list_folders" then tool_list_folders
    else
      return err(id, -32602, "Unknown tool: #{tool_name}")
    end

    ok(id, {
      content: [{ type: "text", text: JSON.pretty_generate(result) }]
    })
  rescue VaultCryptoService::DecryptionError => e
    ok(id, {
      isError: true,
      content: [{ type: "text", text: "Vault key could not decrypt notes: #{e.message}" }]
    })
  rescue StandardError => e
    ok(id, {
      isError: true,
      content: [{ type: "text", text: "Tool error: #{e.message}" }]
    })
  end

  def tool_list_notes(args)
    limit = (args["limit"] || 30).to_i.clamp(1, 100)
    tag_filter = args["tag"].to_s.strip.downcase
    folder_filter = args["folder_id"].to_s.strip

    rows = @user.notes.where(deleted_at_ms: nil).order(is_pinned: :desc, updated_at_ms: :desc)
    rows = rows.where(folder_client_id: folder_filter) if folder_filter.present?

    decrypted = rows.filter_map do |row|
      payload = decrypt_row(row)
      next unless payload

      tags = Array(payload["tags"]).map(&:to_s)
      next if tag_filter.present? && !tags.map(&:downcase).include?(tag_filter)

      {
        id: row.client_id,
        folder_id: row.folder_client_id,
        title: payload["title"].to_s,
        excerpt: payload["body"].to_s[0, 160],
        tags: tags,
        attachments_count: Array(payload["attachments"]).size,
        is_pinned: row.is_pinned,
        updated_at: row.updated_at_ms
      }
    end

    { count: decrypted.first(limit).size, notes: decrypted.first(limit) }
  end

  def tool_read_note(args)
    row = @user.notes.find_by(client_id: args["note_id"].to_s, deleted_at_ms: nil)
    raise "Note not found" unless row

    payload = VaultCryptoService.decrypt_json(@key_bytes, row.encrypted_payload, row.iv)
    {
      id: row.client_id,
      folder_id: row.folder_client_id,
      title: payload["title"].to_s,
      body: payload["body"].to_s,
      tags: Array(payload["tags"]),
      attachments: Array(payload["attachments"]).map { |a| { id: a["id"], name: a["name"], mime: a["mime"], size: a["size"] } },
      is_pinned: row.is_pinned,
      updated_at: row.updated_at_ms
    }
  end

  def tool_search_notes(args)
    q = args["query"].to_s.strip.downcase
    raise "Query is required" if q.blank?

    matches = @user.notes.where(deleted_at_ms: nil).order(updated_at_ms: :desc).filter_map do |row|
      payload = decrypt_row(row)
      next unless payload

      haystack = "#{payload['title']} #{payload['body']} #{Array(payload['tags']).join(' ')}".downcase
      next unless haystack.include?(q)

      {
        id: row.client_id,
        title: payload["title"].to_s,
        excerpt: payload["body"].to_s[0, 220],
        tags: Array(payload["tags"]),
        updated_at: row.updated_at_ms
      }
    end

    { query: q, count: matches.size, matches: matches.first(25) }
  end

  def tool_create_note(args)
    now_ms = (Time.current.to_f * 1000).to_i
    client_id = SecureRandom.uuid
    payload = {
      title: args["title"].to_s,
      body: args["body"].to_s,
      tags: Array(args["tags"]).map { |t| t.to_s.strip.delete_prefix("#").downcase }.reject(&:blank?).uniq,
      attachments: []
    }
    enc = VaultCryptoService.encrypt_json(@key_bytes, payload)

    folder_id = args["folder_id"].presence || ensure_general_folder_id

    note = @user.notes.create!(
      client_id: client_id,
      folder_client_id: folder_id,
      encrypted_payload: enc[:encrypted_payload],
      iv: enc[:iv],
      is_pinned: ActiveModel::Type::Boolean.new.cast(args["is_pinned"]) || false,
      updated_at_ms: now_ms
    )

    {
      status: "created",
      id: note.client_id,
      folder_id: note.folder_client_id,
      title: payload[:title],
      tags: payload[:tags],
      updated_at: note.updated_at_ms
    }
  end

  def tool_update_note(args)
    row = @user.notes.find_by(client_id: args["note_id"].to_s, deleted_at_ms: nil)
    raise "Note not found" unless row

    current = VaultCryptoService.decrypt_json(@key_bytes, row.encrypted_payload, row.iv)
    updated_payload = {
      title: args.key?("title") ? args["title"].to_s : current["title"].to_s,
      body: args.key?("body") ? args["body"].to_s : current["body"].to_s,
      tags: args.key?("tags") ? Array(args["tags"]).map { |t| t.to_s.strip.delete_prefix("#").downcase }.reject(&:blank?).uniq : Array(current["tags"]),
      attachments: Array(current["attachments"])
    }
    enc = VaultCryptoService.encrypt_json(@key_bytes, updated_payload)
    now_ms = (Time.current.to_f * 1000).to_i

    row.update!(
      folder_client_id: args.key?("folder_id") ? (args["folder_id"].presence || ensure_general_folder_id) : (row.folder_client_id.presence || ensure_general_folder_id),
      encrypted_payload: enc[:encrypted_payload],
      iv: enc[:iv],
      is_pinned: args.key?("is_pinned") ? ActiveModel::Type::Boolean.new.cast(args["is_pinned"]) : row.is_pinned,
      updated_at_ms: now_ms
    )

    {
      status: "updated",
      id: row.client_id,
      title: updated_payload[:title],
      tags: updated_payload[:tags],
      updated_at: row.updated_at_ms
    }
  end

  def tool_list_folders
    folders = @user.folders.where(deleted_at_ms: nil).order(updated_at_ms: :desc).filter_map do |row|
      payload = decrypt_row(row)
      next unless payload

      { id: row.client_id, name: payload["name"].to_s, color: payload["color"].to_s }
    end
    { count: folders.size, folders: folders }
  end

  def ensure_general_folder_id
    @user.folders.where(deleted_at_ms: nil).find_each do |row|
      payload = decrypt_row(row)
      return row.client_id if payload && payload["name"].to_s.strip.casecmp("genel").zero?
    end

    now_ms = (Time.current.to_f * 1000).to_i
    enc = VaultCryptoService.encrypt_json(@key_bytes, { name: "Genel", color: "#2563EB" })
    folder = @user.folders.create!(
      client_id: SecureRandom.uuid,
      encrypted_payload: enc[:encrypted_payload],
      iv: enc[:iv],
      updated_at_ms: now_ms
    )
    folder.client_id
  end

  def decrypt_row(row)
    VaultCryptoService.decrypt_json(@key_bytes, row.encrypted_payload, row.iv)
  rescue VaultCryptoService::DecryptionError
    nil
  end

  def ok(id, result)
    { jsonrpc: "2.0", id: id, result: result }
  end

  def err(id, code, message)
    { jsonrpc: "2.0", id: id, error: { code: code, message: message } }
  end
end
