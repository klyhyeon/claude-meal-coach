terraform {
  required_version = ">= 1.5.0"

  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.0"
    }
  }

  backend "s3" {
    # Configure per environment:
    #   terraform init -backend-config=environments/dev.backend.hcl
    # Or use Terraform Cloud / Supabase-compatible remote backend
  }
}

provider "supabase" {
  access_token = var.supabase_access_token
}

# ─── Supabase Project ──────────────────────────────────────────────

resource "supabase_project" "mealcoach" {
  organization_id   = var.supabase_organization_id
  name              = "MealCoach-${var.environment}"
  database_password  = var.database_password
  region            = var.supabase_region
}

# ─── Edge Function Secrets ──────────────────────────────────────────

resource "supabase_settings" "api" {
  project_ref = supabase_project.mealcoach.id

  api = jsonencode({
    db_schema            = "public,storage,graphql_public"
    db_extra_search_path = "public,extensions"
    max_rows             = 1000
  })
}
