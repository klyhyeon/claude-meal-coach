output "project_id" {
  description = "Supabase project reference ID"
  value       = supabase_project.mealcoach.id
}

output "project_url" {
  description = "Supabase project API URL"
  value       = "https://${supabase_project.mealcoach.id}.supabase.co"
}

output "anon_key" {
  description = "Supabase anonymous key"
  value       = supabase_project.mealcoach.anon_key
  sensitive   = true
}

output "service_role_key" {
  description = "Supabase service role key"
  value       = supabase_project.mealcoach.service_role_key
  sensitive   = true
}
