# GitHub Workflow

Create or modify a GitHub Actions workflow following this project's layout conventions.

## File placement rules

- Workflow definitions → `.github/workflows/<name>.yaml` (always `.yaml`, never `.yml`)
- Supplemental scripts, helpers, and composite actions that support a workflow → `.github/actions/<workflow-name>/` (directory named after the workflow file, without the `.yaml` extension)

## When creating a new workflow

1. Write the workflow YAML to `.github/workflows/<name>.yaml`.
2. If the workflow calls any scripts or composite actions, place them under `.github/actions/<name>/` — one subdirectory per workflow.
3. Reference those scripts from the workflow using paths relative to the repo root (e.g., `run: node .github/actions/update-linkedin/some-script.mjs`).

## When adding scripts for an existing workflow

Identify the workflow file name (without `.yaml`), then place all supporting files in `.github/actions/<workflow-name>/`.

## Naming

- Workflow files: kebab-case, descriptive verb-noun (e.g., `update-linkedin.yaml`, `deploy-app.yaml`)
- Action subdirectories: match the workflow filename exactly (e.g., `update-linkedin/`)
- Scripts inside an action directory: kebab-case `.ts` preferred; use `.sh` only for shell-only tasks; avoid `.js` and `.mjs`

## Example structure

```
.github/
  workflows/
    update-linkedin.yaml
    deploy-app.yaml
  actions/
    update-linkedin/
      run-ingestion.ts
      report-results.ts
    deploy-app/
      preflight-check.sh
```

Now proceed with the user's GitHub workflow request using these conventions.