module Api
  class AuthController < BaseController
    before_action :require_auth!, only: [:me, :logout, :sessions]

    def providers
      render json: {
        auth0_google_enabled: Auth0OauthService.configured?
      }, status: :ok
    end

    def register
      attrs = {
        email: params[:email],
        name: params[:name],
        password: params[:password],
        provider: "email"
      }
      attrs[:password_confirmation] = params[:password_confirmation] if params.key?(:password_confirmation)

      user = User.new(attrs)

      if user.save
        token, _session = user.record_sign_in!(request: request)
        render json: {
          token: token,
          user: user_payload(user)
        }, status: :created
      else
        status = user.errors.of_kind?(:email, :taken) ? :conflict : :unprocessable_entity
        render json: { error: user.errors.full_messages.first }, status: status
      end
    end

    def login
      email = params[:email].to_s.strip.downcase
      user = User.find_by(email: email)

      if user&.password_digest.present? && user.authenticate(params[:password].to_s)
        token, _session = user.record_sign_in!(request: request)
        render json: {
          token: token,
          user: user_payload(user)
        }, status: :ok
      else
        render json: { error: "E-posta veya parola hatalı" }, status: :unauthorized
      end
    end

    def me
      render json: { user: user_payload(current_user) }, status: :ok
    end

    def sessions
      active = current_user.user_sessions.active.order(last_active_at: :desc).map(&:as_api_json)
      render json: { sessions: active }, status: :ok
    end

    def logout
      current_user_session&.revoke!
      render json: { status: "logged_out" }, status: :ok
    end

    private

    def user_payload(user)
      {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
        provider: user.provider,
        kdf_salt: user.kdf_salt,
        sign_in_count: user.sign_in_count,
        last_sign_in_at: user.last_sign_in_at
      }
    end
  end
end
