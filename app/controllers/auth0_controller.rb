require "securerandom"

class Auth0Controller < ApplicationController
  def google
    unless Auth0OauthService.configured?
      return redirect_to app_path(auth_error: "auth0_not_configured"), allow_other_host: false
    end

    state = SecureRandom.hex(24)
    verifier, challenge = Auth0OauthService.generate_pkce

    session[:auth0_state] = state
    session[:auth0_pkce_verifier] = verifier

    url = Auth0OauthService.authorization_url(
      redirect_uri: callback_url,
      state: state,
      code_challenge: challenge,
      connection: "google-oauth2"
    )
    redirect_to url, allow_other_host: true
  end

  def callback
    expected_state = session.delete(:auth0_state)
    verifier = session.delete(:auth0_pkce_verifier)

    if params[:error].present? || expected_state.blank? || params[:state] != expected_state || params[:code].blank?
      return redirect_to app_path(auth_error: "google_auth_failed")
    end

    profile = Auth0OauthService.exchange_code_and_fetch_profile(
      code: params[:code],
      redirect_uri: callback_url,
      code_verifier: verifier
    )

    user = User.find_by(auth0_sub: profile[:sub]) || User.find_by(email: profile[:email])
    if user
      user.update!(
        auth0_sub: profile[:sub],
        name: user.name.presence || profile[:name],
        avatar_url: profile[:avatar_url]
      )
    else
      user = User.create!(
        email: profile[:email],
        name: profile[:name],
        avatar_url: profile[:avatar_url],
        auth0_sub: profile[:sub],
        provider: "auth0_google"
      )
    end

    token, _session = user.record_sign_in!(request: request)
    session[:pending_oauth_handoff] = {
      token: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar_url: user.avatar_url,
        provider: user.provider,
        kdf_salt: user.kdf_salt
      }
    }

    redirect_to app_path(oauth: "google")
  rescue Auth0OauthService::OAuthError, Auth0OauthService::ConfigurationError
    redirect_to app_path(auth_error: "google_auth_failed")
  end

  def handoff
    payload = session.delete(:pending_oauth_handoff)
    if payload.present?
      render json: payload, status: :ok
    else
      render json: { error: "Bekleyen OAuth oturumu yok" }, status: :not_found
    end
  end

  private

  def callback_url
    ENV["AUTH0_CALLBACK_URL"].presence || auth0_callback_url
  end
end
