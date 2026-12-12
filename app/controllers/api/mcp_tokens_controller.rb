module Api
  class McpTokensController < BaseController
    before_action :require_auth!

    def index
      tokens = current_user.mcp_tokens.active.order(created_at: :desc).map(&:as_api_json)
      render json: { tokens: tokens }, status: :ok
    end

    def create
      name = params[:name].to_s.strip.presence || "Antigravity / Claude / Codex"
      raw_token, record = McpToken.generate_for!(current_user, name: name)
      render json: {
        token: raw_token,
        record: record.as_api_json,
        mcp_url: "#{request.base_url}/mcp"
      }, status: :created
    end

    def destroy
      token = current_user.mcp_tokens.active.find_by(id: params[:id])
      return render json: { error: "Token bulunamadı" }, status: :not_found unless token

      token.revoke!
      render json: { status: "revoked" }, status: :ok
    end
  end
end
