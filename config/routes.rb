Rails.application.routes.draw do
  root "pages#landing"
  get "app", to: "workspace#index", as: :app

  get "up" => "rails/health#show", as: :rails_health_check
  get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker

  # Auth0 Google OAuth routes
  get "auth/google", to: "auth0#google", as: :auth_google
  get "auth/auth0/callback", to: "auth0#callback", as: :auth0_callback
  get "auth/handoff", to: "auth0#handoff"

  # Model Context Protocol (MCP) Streamable HTTP endpoint for Antigravity, Claude & Codex
  post "mcp", to: "mcp#handle"

  namespace :api do
    get "health", to: "health#show"

    get "auth/providers", to: "auth#providers"
    post "auth/register", to: "auth#register"
    post "auth/login", to: "auth#login"
    post "auth/logout", to: "auth#logout"
    get "auth/me", to: "auth#me"
    get "auth/sessions", to: "auth#sessions"

    resources :mcp_tokens, only: [:index, :create, :destroy]

    get "sync", to: "sync#pull"
    post "sync/push", to: "sync#push"
    delete "notes/:id", to: "sync#destroy_note"
    delete "trash", to: "sync#empty_trash"
  end
end
