require "net/http"
require "uri"
require "json"
require "digest"
require "base64"
require "securerandom"

class Auth0OauthService
  class ConfigurationError < StandardError; end
  class OAuthError < StandardError; end

  BARE_HOSTNAME = /\A[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\z/

  class << self
    def domain
      ENV["AUTH0_DOMAIN"].to_s.strip
    end

    def client_id
      ENV["AUTH0_CLIENT_ID"].to_s.strip
    end

    def client_secret
      ENV["AUTH0_CLIENT_SECRET"].to_s.strip
    end

    def configured?
      domain.match?(BARE_HOSTNAME) && client_id.present? && client_secret.present?
    end

    def generate_pkce
      verifier = SecureRandom.urlsafe_base64(48)
      challenge = Base64.urlsafe_encode64(Digest::SHA256.digest(verifier), padding: false)
      [verifier, challenge]
    end

    def authorization_url(redirect_uri:, state:, code_challenge:, connection: "google-oauth2")
      raise ConfigurationError, "Auth0 yapılandırılmamış" unless configured?

      query = URI.encode_www_form(
        response_type: "code",
        client_id: client_id,
        redirect_uri: redirect_uri,
        scope: "openid profile email",
        connection: connection,
        state: state,
        code_challenge: code_challenge,
        code_challenge_method: "S256"
      )
      "https://#{domain}/authorize?#{query}"
    end

    def exchange_code_and_fetch_profile(code:, redirect_uri:, code_verifier:)
      raise ConfigurationError, "Auth0 yapılandırılmamış" unless configured?

      token_uri = URI("https://#{domain}/oauth/token")
      token_req = Net::HTTP::Post.new(token_uri)
      token_req["Content-Type"] = "application/json"
      token_req.body = JSON.generate(
        grant_type: "authorization_code",
        client_id: client_id,
        client_secret: client_secret,
        code: code,
        redirect_uri: redirect_uri,
        code_verifier: code_verifier
      )

      token_res = perform_request(token_uri, token_req)
      token_data = JSON.parse(token_res.body)
      unless token_res.is_a?(Net::HTTPSuccess) && token_data["access_token"].present?
        raise OAuthError, token_data["error_description"] || "Auth0 token alınamadı"
      end

      userinfo_uri = URI("https://#{domain}/userinfo")
      userinfo_req = Net::HTTP::Get.new(userinfo_uri)
      userinfo_req["Authorization"] = "Bearer #{token_data['access_token']}"

      userinfo_res = perform_request(userinfo_uri, userinfo_req)
      profile = JSON.parse(userinfo_res.body)
      unless userinfo_res.is_a?(Net::HTTPSuccess) && profile["sub"].present? && profile["email"].present?
        raise OAuthError, "Google profil bilgisi alınamadı"
      end

      {
        sub: profile["sub"],
        email: profile["email"].to_s.strip.downcase,
        name: profile["name"] || profile["nickname"] || profile["email"].split("@").first,
        avatar_url: profile["picture"]
      }
    end

    private

    def perform_request(uri, req)
      Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 5, read_timeout: 10) do |http|
        http.request(req)
      end
    end
  end
end
