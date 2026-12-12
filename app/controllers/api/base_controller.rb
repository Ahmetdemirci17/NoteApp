module Api
  class BaseController < ActionController::API
    private

    def now_ms
      (Time.current.to_f * 1000).to_i
    end

    def current_user_session
      return @current_user_session if defined?(@current_user_session)

      header = request.headers["Authorization"].to_s
      token = header.sub(/\ABearer\s+/i, "").strip
      return @current_user_session = nil if token.blank?

      claims = JwtService.decode(token)
      return @current_user_session = nil unless claims && claims["jti"].present?

      session_rec = UserSession.includes(:user).find_by(token_jti: claims["jti"], user_id: claims["sub"])
      if session_rec&.active?
        session_rec.update_column(:last_active_at, Time.current) if session_rec.last_active_at < 1.minute.ago
        @current_user_session = session_rec
      else
        @current_user_session = nil
      end
    end

    def current_user
      current_user_session&.user
    end

    def require_auth!
      return if current_user

      render json: { error: "Kimlik doğrulama gerekli" }, status: :unauthorized
    end
  end
end
