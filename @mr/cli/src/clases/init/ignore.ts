/**
 * Editor: Bixus
 * Fecha: Fri, 27 Nov 2026 09:58:03 GMT
 * Hash: 17950f321bcc263ee1ba9400f796c2cb
 * Versión: 2026.11.27+4-bixus
 * Anterior: 2026.11.23+1-bixus
 * Proyecto: https://github.com/alpred/meteored-web-widget.git
 */

export default `
**/.claude/settings.local.json
**/.claude/scheduled_tasks.lock
.codex/
.DS_Store
.dev.vars
.idea/copilot/
.idea/dataSources.xml
.idea/dataSources.local.xml
.idea/dataSources/data_sources_history.xml
.idea/jetClient/state-backup-*.xml
.idea/watcherTasks.xml
.idea/php.xml
.idea/sonarlint/
.idea/workspace.xml
.next/
.pnp.*
.wrangler/
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/sdks
!.yarn/versions
**/files/*
**/output/*
!**/output/.foreverignore
config.workspaces.json
i18n/.credenciales
i18n/**/*.ts
node_modules/
services-*/files
services-*/output
tmp/
tsconfig.tsbuildinfo
vendor/
**/.dev*.local
**/.dev*.test
**/.env*.local
**/.env*.test
**/coverage/**
vscode.code-workspace
`.trimStart();
