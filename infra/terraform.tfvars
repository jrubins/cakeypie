# Non-secret settings for this deployment. Secrets are environment variables in CI.
# Replace every CHANGE-ME here and the state key in versions.tf (see infra/README.md).
project_name        = "cakeypie"                          # base name for Vercel, Neon and Sentry projects
github_owner        = "jrubins"                           # GitHub user or organization
github_repository   = "cakeypie"                          # this repository's name
sentry_organization = "jonbox"                            # Sentry organization slug
vercel_team_id      = "team_VmOKVE4X5FKT5sJdDW2iuEvL"     # Vercel: Team Settings > General > Team ID
neon_org_id         = "org-dawn-boat-78015684"            # Neon: Organization settings > General
workos_client_id    = "client_01M9JYTNPN04RY8JFZJHJ18AAH" # WorkOS: Developer > API Keys
authkit_domain      = "https://overjoyed-instrument-72.authkit.app"
# Empty: anyone can sign up and vote. (A list of WorkOS user IDs would lock sign-in to them.)
allowed_user_ids = []
