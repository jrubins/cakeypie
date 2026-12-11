output "web_url" {
  value = local.web_url
}

output "api_url" {
  value = local.api_url
}

output "mcp_url" {
  description = "Add this to claude.ai as a custom connector, and as a Resource Indicator in WorkOS."
  value       = local.mcp_url
}

output "neon_project_id" {
  value = neon_project.this.id
}

# Used by the workflow's deploy job, which deploys both projects after apply and migrations.
output "vercel_team_id" {
  value = var.vercel_team_id == null ? "" : var.vercel_team_id
}

output "vercel_web_project" {
  value = { id = vercel_project.web.id, name = vercel_project.web.name }
}

output "vercel_api_project" {
  value = { id = vercel_project.api.id, name = vercel_project.api.name }
}
