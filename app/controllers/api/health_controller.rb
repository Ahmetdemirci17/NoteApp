module Api
  class HealthController < BaseController
    def show
      ActiveRecord::Base.connection.execute("SELECT 1")
      render json: {
        status: "ok",
        service: "vela-notes-rails",
        database: "postgresql",
        encrypted_storage: true,
        server_time: now_ms
      }
    end
  end
end
