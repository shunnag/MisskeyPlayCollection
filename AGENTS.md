# Repository Guidelines

## Project Structure

MisskeyPlayCollection currently has no source tree, tests, or shared assets. When adding a Misskey Play, keep its script, usage notes, and any Play-specific assets together. For example, a poll picker could live in `plays/poll-picker/`. This is a suggested layout for the first contribution.

## Development and Testing

There is currently no build command, test runner, or coverage target. To check a Play manually, open its script in the Misskey Play editor, run it, and exercise its main interaction. For example, if a Play asks the user to choose an item, check what happens both with a selection and with the selection left empty. Record the Misskey version, steps, and expected result so another contributor can repeat the check.

## Style and Naming

Use descriptive names for Plays and their assets. When editing an existing script, follow its indentation and naming style. No repository-wide formatter or linter is configured.

## Commits and Pull Requests

This checkout has no Git history to establish a commit convention. Use a short, imperative subject such as `Add poll picker Play`. In a pull request, describe the user-visible change and how you tested it. Link a related issue when available and include a screenshot when it helps reviewers verify a visual change.

## Troubleshooting

After several unsuccessful fixes, look for matching reports in upstream documentation, source, issues, or changelogs before retrying. If blocked, consult an available higher-capability model with the reproduction steps, failed attempts, evidence, and constraints. Verify that a proposed fix applies to the affected version. State when online research or model consultation is unavailable.
